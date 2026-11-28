import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { z } from "zod";
import {
  roomSchema,
  tracksFileSchema,
  type RoomContent,
  type TrackContent,
} from "@/content/schema";

export type ContentBundle = { tracks: TrackContent[]; rooms: RoomContent[] };

export class ContentError extends Error {}

/** Lê e valida todo o conteúdo da pasta. Erro aponta o arquivo e o campo. */
export async function loadContent(dir: string): Promise<ContentBundle> {
  const trackFile = path.join(dir, "tracks.json");
  const tracks = parseWith(
    tracksFileSchema,
    await readJson(trackFile),
    trackFile,
  );

  const rooms: RoomContent[] = [];
  const roomsDir = path.join(dir, "rooms");
  const trackFolders = (await readdir(roomsDir, { withFileTypes: true })).filter(
    (entry) => entry.isDirectory(),
  );

  for (const folder of trackFolders) {
    const folderPath = path.join(roomsDir, folder.name);
    const files = (await readdir(folderPath))
      .filter((file) => file.endsWith(".json"))
      .sort();

    for (const file of files) {
      const filePath = path.join(folderPath, file);
      const room = parseWith(roomSchema, await readJson(filePath), filePath);
      if (room.track !== folder.name) {
        throw new ContentError(
          `${filePath}: a sala está na pasta "${folder.name}", mas declara a trilha "${room.track}"`,
        );
      }
      rooms.push(room);
    }
  }

  const bundle = { tracks, rooms };
  validateBundle(bundle);
  return bundle;
}

/** Checagens entre arquivos: slugs e chaves únicos, trilhas existentes, posições sem repetição. */
export function validateBundle(bundle: ContentBundle): void {
  const problems: string[] = [];

  const trackSlugs = new Set<string>();
  for (const track of bundle.tracks) {
    if (trackSlugs.has(track.slug)) problems.push(`trilha repetida: ${track.slug}`);
    trackSlugs.add(track.slug);
  }

  const roomSlugs = new Set<string>();
  const exerciseKeys = new Set<string>();
  const positionsByTrack = new Map<string, Set<number>>();

  for (const room of bundle.rooms) {
    if (roomSlugs.has(room.slug)) problems.push(`sala repetida: ${room.slug}`);
    roomSlugs.add(room.slug);

    if (!trackSlugs.has(room.track)) {
      problems.push(`sala ${room.slug}: trilha "${room.track}" não existe`);
    }

    const positions = positionsByTrack.get(room.track) ?? new Set<number>();
    if (positions.has(room.position)) {
      problems.push(
        `sala ${room.slug}: posição ${room.position} repetida na trilha ${room.track}`,
      );
    }
    positions.add(room.position);
    positionsByTrack.set(room.track, positions);

    for (const exercise of room.exercises) {
      if (exerciseKeys.has(exercise.key)) {
        problems.push(`chave de pergunta repetida no conteúdo: ${exercise.key}`);
      }
      exerciseKeys.add(exercise.key);
    }
  }

  if (problems.length > 0) {
    throw new ContentError(`Conteúdo inválido:\n  ${problems.join("\n  ")}`);
  }
}

async function readJson(file: string): Promise<unknown> {
  const raw = await readFile(file, "utf8");
  try {
    return JSON.parse(raw);
  } catch {
    throw new ContentError(`${file}: JSON inválido`);
  }
}

function parseWith<T extends z.ZodType>(
  schema: T,
  data: unknown,
  file: string,
): z.output<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  ${issue.path.map(String).join(".") || "(raiz)"}: ${issue.message}`)
      .join("\n");
    throw new ContentError(`${file}\n${details}`);
  }
  return result.data;
}
