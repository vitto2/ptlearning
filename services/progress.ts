import { and, count, eq, isNotNull, ne, sql } from "drizzle-orm";
import { XP } from "@/config/xp";
import {
  attempts,
  exercises,
  reviewQueue,
  roomProgress,
  rooms,
  studyDays,
} from "@/db/schema";
import type { Db } from "@/db/types";
import { isCorrect } from "@/lib/answer-check";
import { describeCorrectAnswer } from "@/lib/feedback";
import { nextReviewEntry } from "@/lib/review";
import { roomStatuses, scorePercent, type RoomStatus } from "@/lib/rooms";

export type SessionKind = "lesson" | "review" | "flag";

/** Erro de regra de negócio, com mensagem para mostrar à pessoa. */
export class AnswerError extends Error {}

export type SubmitAnswerInput = {
  exerciseId: number;
  sessionKind: SessionKind;
  answer: string;
  timeMs: number | null;
  /** Dia civil no fuso do app (AAAA-MM-DD). */
  today: string;
  now: Date;
};

export type SubmitAnswerResult = {
  correct: boolean;
  explanation: string;
  correctAnswer: string;
  xpGained: number;
  lessonCompleted: boolean;
  roomCompleted: boolean;
  roomSlug: string;
};

const MAX_ANSWER_LENGTH = 500;
const MAX_TIME_MS = 10 * 60 * 1000;

/**
 * Registra uma resposta e aplica tudo que ela causa, numa única transação:
 * tentativa, fila de revisão, XP, dia de estudo, lição e bandeira.
 */
export async function submitAnswer(
  db: Db,
  input: SubmitAnswerInput,
): Promise<SubmitAnswerResult> {
  const answer = input.answer.trim();
  if (answer.length === 0 || answer.length > MAX_ANSWER_LENGTH) {
    throw new AnswerError("Escreva uma resposta antes de verificar.");
  }
  const timeMs =
    input.timeMs !== null && input.timeMs >= 0 && input.timeMs <= MAX_TIME_MS
      ? Math.round(input.timeMs)
      : null;

  return db.transaction(async (tx) => {
    const [found] = await tx
      .select({ exercise: exercises, room: rooms })
      .from(exercises)
      .innerJoin(rooms, eq(exercises.roomId, rooms.id))
      .where(and(eq(exercises.id, input.exerciseId), eq(exercises.active, true)))
      .limit(1);
    if (!found) throw new AnswerError("Pergunta não encontrada.");

    const { exercise, room } = found;
    const isFlag = exercise.type === "flag";

    if (input.sessionKind === "flag" && !isFlag) {
      throw new AnswerError("Esta pergunta não é a bandeira da sala.");
    }
    if (input.sessionKind !== "flag" && isFlag) {
      throw new AnswerError("A bandeira só é respondida na bandeira da sala.");
    }

    const [progress] = await tx
      .select()
      .from(roomProgress)
      .where(eq(roomProgress.roomId, room.id))
      .limit(1);
    const status = await statusOfRoom(tx, room.trackId, room.id);

    if (input.sessionKind === "lesson") {
      if (status === "locked") {
        throw new AnswerError("Conclua a sala anterior para liberar esta.");
      }
      if (status === "completed") {
        throw new AnswerError("Esta sala já foi concluída.");
      }
      const [answered] = await tx
        .select({ id: attempts.id })
        .from(attempts)
        .where(
          and(
            eq(attempts.exerciseId, exercise.id),
            eq(attempts.sessionKind, "lesson"),
          ),
        )
        .limit(1);
      if (answered) throw new AnswerError("Esta pergunta já foi respondida.");
    }

    if (input.sessionKind === "flag") {
      if (status === "locked") {
        throw new AnswerError("Conclua a sala anterior para liberar esta.");
      }
      if (status === "completed" || progress?.flagCapturedAt) {
        throw new AnswerError("Esta bandeira já foi capturada.");
      }
      if (!progress?.lessonCompletedAt) {
        throw new AnswerError("A bandeira abre quando a lição estiver concluída.");
      }
    }

    let queued: { box: number } | undefined;
    if (!isFlag) {
      const [row] = await tx
        .select({ box: reviewQueue.box })
        .from(reviewQueue)
        .where(eq(reviewQueue.exerciseId, exercise.id))
        .limit(1);
      queued = row;
    }
    if (input.sessionKind === "review" && !queued) {
      throw new AnswerError("Esta pergunta não está na fila de revisão.");
    }

    const correct = isCorrect(exercise.type, answer, exercise.acceptedAnswers);

    await tx.insert(attempts).values({
      exerciseId: exercise.id,
      roomId: room.id,
      sessionKind: input.sessionKind,
      answer,
      correct,
      timeMs,
      createdAt: input.now,
    });

    // Erro entra na fila (ou volta para a caixa 0). A bandeira fica fora da revisão.
    if (!isFlag) {
      const next = nextReviewEntry(queued ?? null, correct, input.today);
      if (next) {
        await tx
          .insert(reviewQueue)
          .values({
            exerciseId: exercise.id,
            box: next.box,
            dueOn: next.dueOn,
            updatedAt: input.now,
          })
          .onConflictDoUpdate({
            target: reviewQueue.exerciseId,
            set: { box: next.box, dueOn: next.dueOn, updatedAt: input.now },
          });
      }
    }

    let xp = correct ? XP.correctAnswer : 0;
    let lessonCompleted = false;
    let roomCompleted = false;

    await tx.insert(roomProgress).values({ roomId: room.id }).onConflictDoNothing();

    if (input.sessionKind === "lesson") {
      const [tally] = await tx
        .select({
          answered: count(),
          correct: sql<number>`coalesce(sum(case when ${attempts.correct} then 1 else 0 end), 0)::int`,
        })
        .from(attempts)
        .where(
          and(eq(attempts.roomId, room.id), eq(attempts.sessionKind, "lesson")),
        );
      const [{ total }] = await tx
        .select({ total: count() })
        .from(exercises)
        .where(
          and(
            eq(exercises.roomId, room.id),
            eq(exercises.active, true),
            ne(exercises.type, "flag"),
          ),
        );

      if (tally.answered >= total && !progress?.lessonCompletedAt) {
        lessonCompleted = true;
        xp += XP.lessonCompleted;
        await tx
          .update(roomProgress)
          .set({
            lessonCompletedAt: input.now,
            score: scorePercent(tally.correct, total),
          })
          .where(eq(roomProgress.roomId, room.id));
      }
    }

    if (input.sessionKind === "flag" && correct) {
      // A lição já estava concluída (checado acima), então capturar a bandeira conclui a sala.
      roomCompleted = true;
      xp += XP.roomCompleted;
      await tx
        .update(roomProgress)
        .set({ flagCapturedAt: input.now, completedAt: input.now })
        .where(eq(roomProgress.roomId, room.id));
    }

    await tx
      .insert(studyDays)
      .values({ day: input.today, xp, exercisesDone: 1 })
      .onConflictDoUpdate({
        target: studyDays.day,
        set: {
          xp: sql`${studyDays.xp} + ${xp}`,
          exercisesDone: sql`${studyDays.exercisesDone} + 1`,
        },
      });

    return {
      correct,
      explanation: exercise.explanation,
      correctAnswer: describeCorrectAnswer(exercise),
      xpGained: xp,
      lessonCompleted,
      roomCompleted,
      roomSlug: room.slug,
    };
  });
}

/** Estado de uma sala, considerando a sequência da trilha. */
export async function statusOfRoom(
  db: Db,
  trackId: number,
  roomId: number,
): Promise<RoomStatus> {
  const trackRooms = await db
    .select({ id: rooms.id, position: rooms.position })
    .from(rooms)
    .where(and(eq(rooms.trackId, trackId), eq(rooms.active, true)));
  const done = await db
    .select({ roomId: roomProgress.roomId })
    .from(roomProgress)
    .where(isNotNull(roomProgress.completedAt));

  const statuses = roomStatuses(trackRooms, new Set(done.map((d) => d.roomId)));
  return statuses.get(roomId) ?? "locked";
}
