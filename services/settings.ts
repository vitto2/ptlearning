import { eq, ne } from "drizzle-orm";
import { DAILY_GOAL_OPTIONS_XP, DEFAULT_DAILY_GOAL_XP } from "@/config/xp";
import {
  attempts,
  reviewQueue,
  roomProgress,
  settings,
  studyDays,
  exercises,
  rooms,
  tracks,
} from "@/db/schema";
import type { Db } from "@/db/types";
import { NO_LOCK, type LockState } from "@/lib/access-lock";

export const ACCESS_LOCK_KEY = "access_lock";
const DAILY_GOAL_KEY = "daily_goal_xp";

export async function readAccessLock(db: Db): Promise<LockState> {
  const [row] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, ACCESS_LOCK_KEY))
    .limit(1);
  return row ? (row.value as LockState) : NO_LOCK;
}

export async function writeAccessLock(db: Db, state: LockState): Promise<void> {
  await db
    .insert(settings)
    .values({ key: ACCESS_LOCK_KEY, value: state })
    .onConflictDoUpdate({ target: settings.key, set: { value: state } });
}

export async function getDailyGoal(db: Db): Promise<number> {
  const [row] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, DAILY_GOAL_KEY))
    .limit(1);
  return typeof row?.value === "number" ? row.value : DEFAULT_DAILY_GOAL_XP;
}

export async function setDailyGoal(db: Db, goal: number): Promise<void> {
  if (!(DAILY_GOAL_OPTIONS_XP as readonly number[]).includes(goal)) {
    throw new Error("Meta diária inválida.");
  }
  await db
    .insert(settings)
    .values({ key: DAILY_GOAL_KEY, value: goal })
    .onConflictDoUpdate({ target: settings.key, set: { value: goal } });
}

/** Exporta todo o progresso em JSON. A chave de acesso fica de fora. */
export async function exportProgress(db: Db, now: Date) {
  const attemptRows = await db.select().from(attempts);
  const queueRows = await db.select().from(reviewQueue);
  const progressRows = await db.select().from(roomProgress);
  const dayRows = await db.select().from(studyDays);
  const settingRows = await db
    .select()
    .from(settings)
    .where(ne(settings.key, ACCESS_LOCK_KEY));
  const exerciseRows = await db
    .select({ id: exercises.id, key: exercises.key })
    .from(exercises);
  const roomRows = await db.select({ id: rooms.id, slug: rooms.slug }).from(rooms);
  const trackRows = await db.select({ id: tracks.id, slug: tracks.slug }).from(tracks);

  return {
    app: "ptlearning",
    version: 1,
    exportedAt: now.toISOString(),
    content: { tracks: trackRows, rooms: roomRows, exercises: exerciseRows },
    attempts: attemptRows,
    reviewQueue: queueRows,
    roomProgress: progressRows,
    studyDays: dayRows,
    settings: settingRows,
  };
}

/** Apaga o progresso (tentativas, revisão, salas e dias). Mantém o conteúdo e as configurações. */
export async function resetProgress(db: Db): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(attempts);
    await tx.delete(reviewQueue);
    await tx.delete(roomProgress);
    await tx.delete(studyDays);
  });
}
