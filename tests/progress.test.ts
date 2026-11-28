import path from "node:path";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { loadContent, type ContentBundle } from "@/content/load";
import {
  attempts,
  exercises,
  reviewQueue,
  roomProgress,
  rooms,
  studyDays,
} from "@/db/schema";
import type { Db } from "@/db/types";
import { getReviewItems, getRoomState, getTrackOverview, getHomeSummary, getNotebookEntries } from "@/services/queries";
import { AnswerError, submitAnswer, type SessionKind } from "@/services/progress";
import { exportProgress, resetProgress } from "@/services/settings";
import { syncContent } from "@/services/content";
import { createTestDb } from "./helpers/db";

const DAY1 = "2026-11-28";
const DAY2 = "2026-11-29";
const at = (day: string) => new Date(`${day}T12:00:00-03:00`);

let db: Db;
let bundle: ContentBundle;

async function idOf(key: string): Promise<number> {
  const [row] = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(eq(exercises.key, key))
    .limit(1);
  if (!row) throw new Error(`pergunta não encontrada: ${key}`);
  return row.id;
}

function answer(
  exerciseId: number,
  sessionKind: SessionKind,
  text: string,
  day: string,
  timeMs: number | null = null,
) {
  return submitAnswer(db, {
    exerciseId,
    sessionKind,
    answer: text,
    timeMs,
    today: day,
    now: at(day),
  });
}

beforeAll(async () => {
  db = await createTestDb();
  bundle = await loadContent(path.resolve("content"));
});

describe("fluxo completo de uma sala", () => {
  it("sincroniza o conteúdo e não duplica ao rodar de novo", async () => {
    const first = await syncContent(db, bundle);
    const second = await syncContent(db, bundle);
    expect(first).toEqual({ tracks: 3, rooms: 3, exercises: 18 });
    expect(second).toEqual(first);
    const rows = await db.select({ id: exercises.id }).from(exercises);
    expect(rows).toHaveLength(18);
  });

  it("sala seguinte fica bloqueada enquanto a anterior não é concluída", async () => {
    const base = bundle.rooms.find((r) => r.slug === "acentuacao-tonicas");
    if (!base) throw new Error("sala base ausente");
    const extra = {
      ...base,
      slug: "acentuacao-extra",
      position: 2,
      title: "Acentuação, segunda sala",
      exercises: base.exercises.map((e) => ({
        ...e,
        key: e.key.replace(/^lingua\./, "teste."),
      })),
    };
    await syncContent(db, { ...bundle, rooms: [...bundle.rooms, extra] });

    const overview = await getTrackOverview(db);
    const lingua = overview.find((t) => t.slug === "lingua");
    expect(lingua?.rooms.map((r) => r.status)).toEqual(["open", "locked"]);

    const blocked = await idOf("teste.acentuacao.01");
    await expect(answer(blocked, "lesson", "b", DAY1)).rejects.toThrow(
      "Conclua a sala anterior",
    );
  });

  it("bandeira não abre antes da lição ser concluída", async () => {
    const flag = await idOf("gramatica.crase.06");
    await expect(
      answer(flag, "flag", "Crase é a fusão da preposição a com o artigo feminino a", DAY1),
    ).rejects.toThrow("A bandeira abre quando a lição estiver concluída");
  });

  it("cada resposta vira tentativa; erro entra na revisão no dia seguinte", async () => {
    const ids = [
      await idOf("lingua.acentuacao.01"),
      await idOf("lingua.acentuacao.02"),
      await idOf("lingua.acentuacao.03"),
      await idOf("lingua.acentuacao.04"),
      await idOf("lingua.acentuacao.05"),
    ];
    const replies = [
      "b",
      "false",
      "4",
      "b",
      "Ela mora perto da estação do metrô.",
    ];

    const results = [];
    for (let i = 0; i < ids.length; i += 1) {
      results.push(await answer(ids[i], "lesson", replies[i], DAY1, i === 0 ? 4200 : null));
    }

    expect(results.map((r) => r.correct)).toEqual([true, false, true, true, true]);
    expect(results[1].correctAnswer).toBe("Verdadeiro");
    expect(results[4].lessonCompleted).toBe(true);
    expect(results[4].xpGained).toBe(30);
    expect(results[4].roomCompleted).toBe(false);

    const [room] = await db
      .select({ id: rooms.id })
      .from(rooms)
      .where(eq(rooms.slug, "acentuacao-tonicas"));
    const [progress] = await db
      .select()
      .from(roomProgress)
      .where(eq(roomProgress.roomId, room.id));
    expect(progress.lessonCompletedAt).not.toBeNull();
    expect(progress.flagCapturedAt).toBeNull();
    expect(progress.score).toBe(80);

    const [attemptRow] = await db
      .select()
      .from(attempts)
      .where(eq(attempts.exerciseId, ids[0]));
    expect(attemptRow.timeMs).toBe(4200);
    expect(attemptRow.sessionKind).toBe("lesson");

    const queue = await db
      .select()
      .from(reviewQueue)
      .where(eq(reviewQueue.exerciseId, ids[1]));
    expect(queue).toEqual([
      expect.objectContaining({ box: 0, dueOn: DAY2 }),
    ]);

    const correctQueued = await db
      .select()
      .from(reviewQueue)
      .where(eq(reviewQueue.exerciseId, ids[0]));
    expect(correctQueued).toHaveLength(0);

    const [day] = await db.select().from(studyDays).where(eq(studyDays.day, DAY1));
    expect(day).toEqual(expect.objectContaining({ xp: 60, exercisesDone: 5 }));
  });

  it("pergunta da lição não pode ser respondida duas vezes", async () => {
    const id = await idOf("lingua.acentuacao.01");
    await expect(answer(id, "lesson", "b", DAY1)).rejects.toThrow(
      "Esta pergunta já foi respondida",
    );
    expect(await getReviewItems(db, DAY1)).toHaveLength(0);
  });

  it("o erro aparece na revisão exatamente no dia seguinte", async () => {
    expect(await getReviewItems(db, DAY1)).toHaveLength(0);
    const due = await getReviewItems(db, DAY2);
    expect(due.map((item) => item.exercise.prompt)).toEqual([
      "Toda palavra proparoxítona é acentuada.",
    ]);
  });

  it("acerto na revisão avança a caixa e recalcula o vencimento", async () => {
    const id = await idOf("lingua.acentuacao.02");
    const result = await answer(id, "review", "true", DAY2);
    expect(result.correct).toBe(true);
    expect(result.xpGained).toBe(10);

    const [entry] = await db
      .select()
      .from(reviewQueue)
      .where(eq(reviewQueue.exerciseId, id));
    expect(entry).toEqual(expect.objectContaining({ box: 1, dueOn: "2026-12-02" }));
    expect(await getReviewItems(db, DAY2)).toHaveLength(0);
  });

  it("revisão só aceita perguntas que estão na fila", async () => {
    const id = await idOf("lingua.acentuacao.01");
    await expect(answer(id, "review", "b", DAY2)).rejects.toThrow(
      "não está na fila de revisão",
    );
  });

  it("bandeira errada não entra na revisão; a certa captura e conclui a sala", async () => {
    const flag = await idOf("lingua.acentuacao.06");

    const wrong = await answer(flag, "flag", "Proparoxítonas são acentuadas", DAY1);
    expect(wrong.correct).toBe(false);
    expect(wrong.xpGained).toBe(0);
    const queuedFlag = await db
      .select()
      .from(reviewQueue)
      .where(eq(reviewQueue.exerciseId, flag));
    expect(queuedFlag).toHaveLength(0);

    const right = await answer(flag, "flag", "proparoxítonas são sempre acentuadas", DAY1);
    expect(right.correct).toBe(true);
    expect(right.roomCompleted).toBe(true);
    expect(right.xpGained).toBe(60);

    const state = await getRoomState(db, "acentuacao-tonicas");
    expect(state?.status).toBe("completed");
    expect(state?.flagCaptured).toBe(true);
    expect(state?.score).toBe(80);

    await expect(
      answer(flag, "flag", "Proparoxítonas são sempre acentuadas", DAY1),
    ).rejects.toThrow("Esta bandeira já foi capturada");
  });

  it("concluir a sala libera a seguinte e o início aponta para ela", async () => {
    const overview = await getTrackOverview(db);
    const lingua = overview.find((t) => t.slug === "lingua");
    expect(lingua?.rooms.map((r) => r.status)).toEqual(["completed", "open"]);

    const home = await getHomeSummary(db, DAY2, 50);
    expect(home.next?.slug).toBe("acentuacao-extra");
    expect(home.streak).toBe(2);
    expect(home.xpToday).toBe(10);
    expect(home.reviewsDue).toBe(0);

    const firstOfNext = await idOf("teste.acentuacao.01");
    const result = await answer(firstOfNext, "lesson", "b", DAY1);
    expect(result.correct).toBe(true);
  });

  it("caderno lista os erros com a explicação", async () => {
    const entries = await getNotebookEntries(db);
    expect(entries.map((e) => e.exercise.prompt)).toContain(
      "Toda palavra proparoxítona é acentuada.",
    );
    const entry = entries[0];
    expect(entry.explanation.length).toBeGreaterThan(0);
  });

  it("exporta o progresso e reseta sem apagar o conteúdo", async () => {
    const exported = await exportProgress(db, at(DAY2));
    expect(exported.attempts.length).toBeGreaterThan(0);
    expect(exported.reviewQueue.length).toBeGreaterThan(0);
    expect(exported.settings.find((s) => s.key === "access_lock")).toBeUndefined();

    const exerciseCountBefore = (await db.select({ id: exercises.id }).from(exercises)).length;
    await resetProgress(db);

    expect(await db.select().from(attempts)).toHaveLength(0);
    expect(await db.select().from(reviewQueue)).toHaveLength(0);
    expect(await db.select().from(roomProgress)).toHaveLength(0);
    expect(await db.select().from(studyDays)).toHaveLength(0);
    expect((await db.select({ id: exercises.id }).from(exercises))).toHaveLength(exerciseCountBefore);

    const overview = await getTrackOverview(db);
    expect(overview.find((t) => t.slug === "lingua")?.rooms[0].status).toBe("open");
  });

  it("erros de regra são AnswerError, com mensagem para a pessoa", async () => {
    const id = await idOf("lingua.acentuacao.01");
    await expect(answer(id, "lesson", "   ", DAY1)).rejects.toBeInstanceOf(AnswerError);
  });
});
