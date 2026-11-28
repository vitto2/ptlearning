"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DAILY_GOAL_OPTIONS_XP } from "@/config/xp";
import { getDb } from "@/db/client";
import { requireAccess } from "@/lib/access-server";
import {
  ACCESS_COOKIE,
  accessCookieValue,
  isAccessKeyValid,
} from "@/lib/access";
import { afterFailure, minutesLocked, NO_LOCK } from "@/lib/access-lock";
import { getAccessToken } from "@/lib/env";
import { dayOf } from "@/lib/dates";
import { safeNext } from "@/lib/safe-redirect";
import {
  AnswerError,
  submitAnswer,
  type SubmitAnswerResult,
} from "@/services/progress";
import {
  readAccessLock,
  resetProgress,
  setDailyGoal,
  writeAccessLock,
} from "@/services/settings";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};

export type UnlockState = { error: string } | null;

/** Entrar: compara a chave com APP_TOKEN e grava o cookie se estiver certa. */
export async function unlockAction(
  _previous: UnlockState,
  formData: FormData,
): Promise<UnlockState> {
  const key = String(formData.get("key") ?? "");
  const next = safeNext(String(formData.get("next") ?? "/"));
  const db = getDb();
  const now = new Date();

  const lock = await readAccessLock(db);
  const wait = minutesLocked(lock, now);
  if (wait > 0) {
    return { error: `Muitas tentativas. Tente de novo em ${wait} min.` };
  }

  const token = getAccessToken();
  if (!isAccessKeyValid(key, token)) {
    await writeAccessLock(db, afterFailure(lock, now));
    return { error: "Chave incorreta." };
  }

  if (lock.failures > 0 || lock.lockedUntil) {
    await writeAccessLock(db, NO_LOCK);
  }
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, accessCookieValue(token), COOKIE_OPTIONS);
  redirect(next);
}

/** Sair: apaga o cookie de acesso. */
export async function logoutAction(): Promise<void> {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  redirect("/entrar");
}

const answerInput = z.object({
  exerciseId: z.number().int().positive(),
  sessionKind: z.enum(["lesson", "review", "flag"]),
  answer: z.string().max(500),
  timeMs: z.number().nullable(),
});

export type AnswerOutcome =
  | ({ ok: true } & SubmitAnswerResult)
  | { ok: false; error: string };

/** Registra uma resposta. Toda regra fica no serviço; aqui só há acesso e validação. */
export async function submitAnswerAction(
  input: z.input<typeof answerInput>,
): Promise<AnswerOutcome> {
  await requireAccess();
  const parsed = answerInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Resposta inválida." };
  }
  try {
    const result = await submitAnswer(getDb(), {
      ...parsed.data,
      today: dayOf(new Date()),
      now: new Date(),
    });
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof AnswerError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }
}

export type SimpleOutcome = { ok: true } | { ok: false; error: string };

export async function setDailyGoalAction(goal: number): Promise<SimpleOutcome> {
  await requireAccess();
  if (!(DAILY_GOAL_OPTIONS_XP as readonly number[]).includes(goal)) {
    return { ok: false, error: "Meta inválida." };
  }
  await setDailyGoal(getDb(), goal);
  return { ok: true };
}

/** Reset: só executa com a palavra APAGAR digitada (a segunda confirmação). */
export async function resetProgressAction(
  confirmation: string,
): Promise<SimpleOutcome> {
  await requireAccess();
  if (confirmation !== "APAGAR") {
    return { ok: false, error: "Digite APAGAR exatamente para confirmar." };
  }
  await resetProgress(getDb());
  return { ok: true };
}
