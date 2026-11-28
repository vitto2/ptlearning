import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  isNotNull,
  lte,
  ne,
  sql,
} from "drizzle-orm";
import {
  attempts,
  exercises,
  reviewQueue,
  roomProgress,
  rooms,
  studyDays,
  tracks,
  type ExerciseOption,
} from "@/db/schema";
import type { Db } from "@/db/types";
import type { ExerciseType } from "@/lib/answer-check";
import { addDays } from "@/lib/dates";
import { currentStreak } from "@/lib/streak";
import { roomStatuses, scorePercent, type RoomStatus } from "@/lib/rooms";

/** Pergunta sem a resposta certa. É isso que vai para o navegador. */
export type PublicExercise = {
  id: number;
  type: ExerciseType;
  prompt: string;
  passage: string | null;
  options: ExerciseOption[] | null;
  hint: string | null;
  difficulty: number;
  position: number;
};

type ExerciseRow = typeof exercises.$inferSelect;

export function toPublic(row: ExerciseRow): PublicExercise {
  return {
    id: row.id,
    type: row.type,
    prompt: row.prompt,
    passage: row.passage,
    options: row.options,
    hint: row.hint,
    difficulty: row.difficulty,
    position: row.position,
  };
}

export type RoomCard = {
  id: number;
  slug: string;
  title: string;
  position: number;
  status: RoomStatus;
  lessonTotal: number;
  lessonAnswered: number;
  lessonCorrect: number;
  flagCaptured: boolean;
  score: number | null;
};

export type TrackCard = {
  slug: string;
  name: string;
  position: number;
  rooms: RoomCard[];
};

export async function getTrackOverview(db: Db): Promise<TrackCard[]> {
  const trackRows = await db
    .select()
    .from(tracks)
    .where(eq(tracks.active, true))
    .orderBy(asc(tracks.position));
  const roomRows = await db
    .select()
    .from(rooms)
    .where(eq(rooms.active, true))
    .orderBy(asc(rooms.position));
  const progressRows = await db.select().from(roomProgress);
  const totals = await db
    .select({ roomId: exercises.roomId, total: count() })
    .from(exercises)
    .where(and(eq(exercises.active, true), ne(exercises.type, "flag")))
    .groupBy(exercises.roomId);
  const answers = await db
    .select({
      roomId: attempts.roomId,
      answered: count(),
      correct: sql<number>`coalesce(sum(case when ${attempts.correct} then 1 else 0 end), 0)::int`,
    })
    .from(attempts)
    .where(eq(attempts.sessionKind, "lesson"))
    .groupBy(attempts.roomId);

  const progressBy = new Map(progressRows.map((p) => [p.roomId, p] as const));
  const totalBy = new Map(totals.map((t) => [t.roomId, t.total] as const));
  const answersBy = new Map(answers.map((a) => [a.roomId, a] as const));

  return trackRows.map((track) => {
    const trackRooms = roomRows.filter((r) => r.trackId === track.id);
    const completed = new Set(
      trackRooms
        .filter((r) => progressBy.get(r.id)?.completedAt)
        .map((r) => r.id),
    );
    const statuses = roomStatuses(trackRooms, completed);

    return {
      slug: track.slug,
      name: track.name,
      position: track.position,
      rooms: trackRooms.map((room) => {
        const progress = progressBy.get(room.id);
        const answered = answersBy.get(room.id);
        return {
          id: room.id,
          slug: room.slug,
          title: room.title,
          position: room.position,
          status: statuses.get(room.id) ?? "locked",
          lessonTotal: totalBy.get(room.id) ?? 0,
          lessonAnswered: answered?.answered ?? 0,
          lessonCorrect: answered?.correct ?? 0,
          flagCaptured: Boolean(progress?.flagCapturedAt),
          score: progress?.score ?? null,
        };
      }),
    };
  });
}

/** Primeira sala aberta, seguindo a ordem das trilhas. */
export function findNextRoom(
  overview: TrackCard[],
): { slug: string; title: string; trackName: string } | null {
  for (const track of overview) {
    const open = track.rooms.find((room) => room.status === "open");
    if (open) return { slug: open.slug, title: open.title, trackName: track.name };
  }
  return null;
}

export async function getHomeSummary(db: Db, today: string, goal: number) {
  const [day] = await db
    .select()
    .from(studyDays)
    .where(eq(studyDays.day, today))
    .limit(1);
  const studied = await db
    .select({ day: studyDays.day })
    .from(studyDays)
    .where(gt(studyDays.exercisesDone, 0));
  const [due] = await db
    .select({ total: count() })
    .from(reviewQueue)
    .where(lte(reviewQueue.dueOn, today));
  const overview = await getTrackOverview(db);

  return {
    xpToday: day?.xp ?? 0,
    exercisesToday: day?.exercisesDone ?? 0,
    goal,
    streak: currentStreak(new Set(studied.map((d) => d.day)), today),
    reviewsDue: due?.total ?? 0,
    next: findNextRoom(overview),
  };
}

export type RoomState = {
  room: { id: number; slug: string; title: string; ruleSummary: string; flagConcept: string };
  track: { slug: string; name: string };
  status: RoomStatus;
  lessonTotal: number;
  lessonAnswered: number;
  lessonCorrect: number;
  next: PublicExercise | null;
  flag: PublicExercise | null;
  flagCaptured: boolean;
  score: number | null;
};

export async function getRoomState(db: Db, slug: string): Promise<RoomState | null> {
  const [found] = await db
    .select({ room: rooms, track: tracks })
    .from(rooms)
    .innerJoin(tracks, eq(rooms.trackId, tracks.id))
    .where(and(eq(rooms.slug, slug), eq(rooms.active, true)))
    .limit(1);
  if (!found) return null;

  const { room, track } = found;
  const trackRooms = await db
    .select({ id: rooms.id, position: rooms.position })
    .from(rooms)
    .where(and(eq(rooms.trackId, track.id), eq(rooms.active, true)));
  const done = await db
    .select({ roomId: roomProgress.roomId })
    .from(roomProgress)
    .where(isNotNull(roomProgress.completedAt));
  const status =
    roomStatuses(trackRooms, new Set(done.map((d) => d.roomId))).get(room.id) ??
    "locked";

  const [progress] = await db
    .select()
    .from(roomProgress)
    .where(eq(roomProgress.roomId, room.id))
    .limit(1);
  const items = await db
    .select()
    .from(exercises)
    .where(and(eq(exercises.roomId, room.id), eq(exercises.active, true)))
    .orderBy(asc(exercises.position));
  const answered = await db
    .select({ exerciseId: attempts.exerciseId, correct: attempts.correct })
    .from(attempts)
    .where(and(eq(attempts.roomId, room.id), eq(attempts.sessionKind, "lesson")));

  const answeredIds = new Set(answered.map((a) => a.exerciseId));
  const lessonItems = items.filter((i) => i.type !== "flag");
  const flagItem = items.find((i) => i.type === "flag");

  return {
    room: {
      id: room.id,
      slug: room.slug,
      title: room.title,
      ruleSummary: room.ruleSummary,
      flagConcept: room.flagConcept,
    },
    track: { slug: track.slug, name: track.name },
    status,
    lessonTotal: lessonItems.length,
    lessonAnswered: answeredIds.size,
    lessonCorrect: answered.filter((a) => a.correct).length,
    next: toPublicOrNull(lessonItems.find((i) => !answeredIds.has(i.id))),
    flag: toPublicOrNull(flagItem),
    flagCaptured: Boolean(progress?.flagCapturedAt),
    score: progress?.score ?? null,
  };
}

function toPublicOrNull(row: ExerciseRow | undefined): PublicExercise | null {
  return row ? toPublic(row) : null;
}

export type ReviewItem = {
  exercise: PublicExercise;
  roomTitle: string;
  box: number;
  dueOn: string;
};

/** Fila do dia: vencidos, do mais atrasado para o mais recente. */
export async function getReviewItems(db: Db, today: string): Promise<ReviewItem[]> {
  const rows = await db
    .select({
      box: reviewQueue.box,
      dueOn: reviewQueue.dueOn,
      exercise: exercises,
      roomTitle: rooms.title,
    })
    .from(reviewQueue)
    .innerJoin(exercises, eq(reviewQueue.exerciseId, exercises.id))
    .innerJoin(rooms, eq(exercises.roomId, rooms.id))
    .where(and(lte(reviewQueue.dueOn, today), eq(exercises.active, true)))
    .orderBy(asc(reviewQueue.dueOn), asc(reviewQueue.box), asc(reviewQueue.exerciseId));

  return rows.map((row) => ({
    exercise: toPublic(row.exercise),
    roomTitle: row.roomTitle,
    box: row.box,
    dueOn: row.dueOn,
  }));
}

export type NotebookEntry = {
  exercise: PublicExercise;
  explanation: string;
  roomTitle: string;
  box: number;
  dueOn: string;
};

/** Caderno de erros: tudo que já entrou na fila, o erro mais recente primeiro. */
export async function getNotebookEntries(db: Db): Promise<NotebookEntry[]> {
  const rows = await db
    .select({
      box: reviewQueue.box,
      dueOn: reviewQueue.dueOn,
      exercise: exercises,
      roomTitle: rooms.title,
    })
    .from(reviewQueue)
    .innerJoin(exercises, eq(reviewQueue.exerciseId, exercises.id))
    .innerJoin(rooms, eq(exercises.roomId, rooms.id))
    .where(eq(exercises.active, true))
    .orderBy(desc(reviewQueue.updatedAt));

  return rows.map((row) => ({
    exercise: toPublic(row.exercise),
    explanation: row.exercise.explanation,
    roomTitle: row.roomTitle,
    box: row.box,
    dueOn: row.dueOn,
  }));
}

/** Um item do caderno, para o "Refazer". Retorna null se não estiver na fila. */
export async function getNotebookItem(
  db: Db,
  exerciseId: number,
): Promise<NotebookEntry | null> {
  const [row] = await db
    .select({
      box: reviewQueue.box,
      dueOn: reviewQueue.dueOn,
      exercise: exercises,
      roomTitle: rooms.title,
    })
    .from(reviewQueue)
    .innerJoin(exercises, eq(reviewQueue.exerciseId, exercises.id))
    .innerJoin(rooms, eq(exercises.roomId, rooms.id))
    .where(and(eq(reviewQueue.exerciseId, exerciseId), eq(exercises.active, true)))
    .limit(1);
  if (!row) return null;

  return {
    exercise: toPublic(row.exercise),
    explanation: row.exercise.explanation,
    roomTitle: row.roomTitle,
    box: row.box,
    dueOn: row.dueOn,
  };
}

export async function getProgressSummary(db: Db, today: string) {
  const overview = await getTrackOverview(db);
  const byRoom = await db
    .select({
      roomId: attempts.roomId,
      total: count(),
      correct: sql<number>`coalesce(sum(case when ${attempts.correct} then 1 else 0 end), 0)::int`,
    })
    .from(attempts)
    .groupBy(attempts.roomId);
  const accuracy = new Map(byRoom.map((r) => [r.roomId, r] as const));

  const [xpRow] = await db
    .select({ total: sql<number>`coalesce(sum(${studyDays.xp}), 0)::int` })
    .from(studyDays);
  const studied = await db
    .select({ day: studyDays.day })
    .from(studyDays)
    .where(gt(studyDays.exercisesDone, 0));
  const studiedDays = new Set(studied.map((d) => d.day));

  const calendarStart = addDays(today, -34);
  const calendar = Array.from({ length: 35 }, (_, index) => {
    const day = addDays(calendarStart, index);
    return { day, done: studiedDays.has(day) };
  });

  return {
    totalXp: xpRow?.total ?? 0,
    daysStudied: studiedDays.size,
    streak: currentStreak(studiedDays, today),
    completedRooms: overview
      .flatMap((track) => track.rooms)
      .filter((room) => room.status === "completed").length,
    tracks: overview.map((track) => {
      const rows = track.rooms.map((room) => {
        const stats = accuracy.get(room.id);
        const answers = stats?.total ?? 0;
        const correct = stats?.correct ?? 0;
        return {
          title: room.title,
          status: room.status,
          answers,
          correct,
          accuracy: scorePercent(correct, answers),
        };
      });
      const answers = rows.reduce((sum, r) => sum + r.answers, 0);
      const correct = rows.reduce((sum, r) => sum + r.correct, 0);
      return {
        name: track.name,
        slug: track.slug,
        answers,
        accuracy: scorePercent(correct, answers),
        rooms: rows,
      };
    }),
    calendar,
  };
}
