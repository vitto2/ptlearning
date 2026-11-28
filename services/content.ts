import { eq, notInArray, sql } from "drizzle-orm";
import {
  exercises,
  rooms,
  tracks,
} from "@/db/schema";
import type { Db } from "@/db/types";
import type { ContentBundle } from "@/content/load";

export type SyncSummary = { tracks: number; rooms: number; exercises: number };

/**
 * Carrega o conteúdo no banco. É idempotente: rodar de novo atualiza sem duplicar.
 * Itens que saíram do conteúdo viram inativos, nunca são apagados,
 * para que as tentativas antigas continuem apontando para algo.
 */
export async function syncContent(
  db: Db,
  bundle: ContentBundle,
): Promise<SyncSummary> {
  return db.transaction(async (tx) => {
    // Trilhas
    const trackIds = new Map<string, number>();
    for (const track of bundle.tracks) {
      const [row] = await tx
        .insert(tracks)
        .values({ slug: track.slug, name: track.name, position: track.position, active: true })
        .onConflictDoUpdate({
          target: tracks.slug,
          set: { name: track.name, position: track.position, active: true },
        })
        .returning({ id: tracks.id });
      trackIds.set(track.slug, row.id);
    }
    await tx
      .update(tracks)
      .set({ active: false })
      .where(notInArray(tracks.slug, bundle.tracks.map((t) => t.slug)));

    // Salas: libera as posições de cada trilha antes de regravar,
    // para não bater na unicidade (track_id, position).
    for (const trackId of new Set(trackIds.values())) {
      await tx
        .update(rooms)
        .set({ position: sql`${rooms.position} + 1000` })
        .where(eq(rooms.trackId, trackId));
    }
    const roomIds = new Map<string, number>();
    for (const room of bundle.rooms) {
      const [row] = await tx
        .insert(rooms)
        .values({
          slug: room.slug,
          trackId: trackIds.get(room.track) ?? 0,
          position: room.position,
          title: room.title,
          ruleSummary: room.ruleSummary,
          flagConcept: room.flagConcept,
          active: true,
        })
        .onConflictDoUpdate({
          target: rooms.slug,
          set: {
            trackId: trackIds.get(room.track) ?? 0,
            position: room.position,
            title: room.title,
            ruleSummary: room.ruleSummary,
            flagConcept: room.flagConcept,
            active: true,
          },
        })
        .returning({ id: rooms.id });
      roomIds.set(room.slug, row.id);
    }
    await tx
      .update(rooms)
      .set({ active: false })
      .where(notInArray(rooms.slug, bundle.rooms.map((r) => r.slug)));

    // Perguntas: mesma técnica, por sala.
    let exerciseCount = 0;
    for (const roomId of new Set(roomIds.values())) {
      await tx
        .update(exercises)
        .set({ position: sql`${exercises.position} + 1000` })
        .where(eq(exercises.roomId, roomId));
    }
    for (const room of bundle.rooms) {
      const roomId = roomIds.get(room.slug) ?? 0;
      for (const [index, exercise] of room.exercises.entries()) {
        const passage = "passage" in exercise ? exercise.passage : null;
        const options = "options" in exercise ? exercise.options : null;
        const values = {
          key: exercise.key,
          roomId,
          position: index + 1,
          type: exercise.type,
          prompt: exercise.prompt,
          passage,
          options,
          acceptedAnswers: exercise.acceptedAnswers,
          explanation: exercise.explanation,
          hint: exercise.hint ?? null,
          difficulty: exercise.difficulty,
          active: true,
        };
        await tx
          .insert(exercises)
          .values(values)
          .onConflictDoUpdate({ target: exercises.key, set: values });
        exerciseCount += 1;
      }
    }
    await tx
      .update(exercises)
      .set({ active: false })
      .where(
        notInArray(
          exercises.key,
          bundle.rooms.flatMap((r) => r.exercises.map((e) => e.key)),
        ),
      );

    return {
      tracks: bundle.tracks.length,
      rooms: bundle.rooms.length,
      exercises: exerciseCount,
    };
  });
}
