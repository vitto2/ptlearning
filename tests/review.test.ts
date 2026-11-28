import { describe, expect, it } from "vitest";
import { daysBetween } from "@/lib/dates";
import { isDue, nextReviewEntry } from "@/lib/review";

const TODAY = "2026-11-28";

describe("revisão espaçada", () => {
  it("erro novo entra na caixa 0 e vence em 1 dia", () => {
    expect(nextReviewEntry(null, false, TODAY)).toEqual({
      box: 0,
      dueOn: "2026-11-29",
    });
  });

  it("acerto de item que não está na fila não cria item", () => {
    expect(nextReviewEntry(null, true, TODAY)).toBeNull();
  });

  it("acerto avança uma caixa e vence no intervalo da nova caixa", () => {
    expect(nextReviewEntry({ box: 0 }, true, TODAY)).toEqual({
      box: 1,
      dueOn: "2026-12-01",
    });
    expect(nextReviewEntry({ box: 1 }, true, TODAY)).toEqual({
      box: 2,
      dueOn: "2026-12-05",
    });
    expect(nextReviewEntry({ box: 2 }, true, TODAY)).toEqual({
      box: 3,
      dueOn: "2026-12-12",
    });
    expect(nextReviewEntry({ box: 3 }, true, TODAY)).toEqual({
      box: 4,
      dueOn: "2026-12-28",
    });
  });

  it("erro em qualquer caixa volta para a caixa 0 e vence em 1 dia", () => {
    expect(nextReviewEntry({ box: 3 }, false, TODAY)).toEqual({
      box: 0,
      dueOn: "2026-11-29",
    });
  });

  it("acerto na última caixa mantém a caixa e vence em 30 dias", () => {
    expect(nextReviewEntry({ box: 4 }, true, TODAY)).toEqual({
      box: 4,
      dueOn: "2026-12-28",
    });
  });

  it("acertos seguidos a partir de um erro dão intervalos de 3, 7, 14, 30 e 30 dias", () => {
    let entry = nextReviewEntry(null, false, TODAY);
    if (entry === null) throw new Error("erro deveria entrar na fila");
    const gaps: number[] = [];
    const boxes: number[] = [];

    for (let step = 0; step < 5; step += 1) {
      const reviewDay = entry.dueOn;
      const next = nextReviewEntry(entry, true, reviewDay);
      if (next === null) throw new Error("acerto de item na fila deveria existir");
      gaps.push(daysBetween(reviewDay, next.dueOn));
      boxes.push(next.box);
      entry = next;
    }

    expect(gaps).toEqual([3, 7, 14, 30, 30]);
    expect(boxes).toEqual([1, 2, 3, 4, 4]);
  });

  it("item vence quando a data chega ou já passou", () => {
    expect(isDue({ dueOn: "2026-11-28" }, TODAY)).toBe(true);
    expect(isDue({ dueOn: "2026-11-27" }, TODAY)).toBe(true);
    expect(isDue({ dueOn: "2026-11-29" }, TODAY)).toBe(false);
  });
});
