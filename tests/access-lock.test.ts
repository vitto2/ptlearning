import { describe, expect, it } from "vitest";
import { NO_LOCK, afterFailure, minutesLocked } from "@/lib/access-lock";
import { describeCorrectAnswer } from "@/lib/feedback";

const NOW = new Date("2026-11-28T15:00:00Z");

describe("limite de tentativas da chave", () => {
  it("quatro erros não bloqueiam; o quinto bloqueia por 15 minutos", () => {
    let state = NO_LOCK;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      state = afterFailure(state, NOW);
    }
    expect(state.lockedUntil).toBeNull();
    expect(state.failures).toBe(4);

    state = afterFailure(state, NOW);
    expect(minutesLocked(state, NOW)).toBe(15);
  });

  it("o bloqueio expira com o tempo", () => {
    let state = NO_LOCK;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      state = afterFailure(state, NOW);
    }
    const later = new Date(NOW.getTime() + 16 * 60_000);
    expect(minutesLocked(state, later)).toBe(0);
  });
});

describe("resposta certa no feedback", () => {
  it("mostra o texto da opção certa", () => {
    expect(
      describeCorrectAnswer({
        type: "multiple_choice",
        options: [
          { id: "a", text: "medico" },
          { id: "b", text: "médico" },
        ],
        passage: null,
        acceptedAnswers: ["b"],
      }),
    ).toBe("médico");
  });

  it("traduz verdadeiro ou falso", () => {
    expect(
      describeCorrectAnswer({
        type: "true_false",
        options: null,
        passage: null,
        acceptedAnswers: ["false"],
      }),
    ).toBe("Falso");
  });

  it("mostra a palavra certa do toque no erro", () => {
    expect(
      describeCorrectAnswer({
        type: "identify_error",
        options: null,
        passage: "O médico chegou à clinica cedo.",
        acceptedAnswers: ["4"],
      }),
    ).toBe("clinica");
  });
});
