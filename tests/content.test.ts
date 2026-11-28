import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent, validateBundle, type ContentBundle } from "@/content/load";
import { roomSchema } from "@/content/schema";

const CONTENT_DIR = path.resolve("content");

/** Sala mínima válida, usada como base para os casos de erro. */
function validRoom(overrides: Record<string, unknown> = {}) {
  return {
    slug: "sala-teste",
    track: "lingua",
    position: 1,
    title: "Sala de teste",
    ruleSummary: "Regra curta.",
    flagConcept: "Conceito",
    exercises: [
      {
        key: "teste.01",
        type: "multiple_choice",
        difficulty: 1,
        prompt: "Escolha",
        options: [
          { id: "a", text: "x" },
          { id: "b", text: "y" },
        ],
        acceptedAnswers: ["a"],
        explanation: "Porque sim.",
      },
      {
        key: "teste.02",
        type: "true_false",
        difficulty: 1,
        prompt: "Verdade?",
        acceptedAnswers: ["true"],
        explanation: "Sim.",
      },
      {
        key: "teste.03",
        type: "identify_error",
        difficulty: 2,
        prompt: "Toque",
        passage: "Uma frase curta.",
        acceptedAnswers: ["1"],
        explanation: "Palavra 1.",
      },
      {
        key: "teste.04",
        type: "fill_blank",
        difficulty: 2,
        prompt: "Complete ____",
        options: [
          { id: "a", text: "um" },
          { id: "b", text: "dois" },
        ],
        acceptedAnswers: ["b"],
        explanation: "Dois.",
      },
      {
        key: "teste.05",
        type: "rewrite",
        difficulty: 3,
        prompt: "Reescreva",
        passage: "frase ruim",
        acceptedAnswers: ["Frase boa."],
        explanation: "Boa.",
      },
      {
        key: "teste.06",
        type: "flag",
        difficulty: 2,
        prompt: "Digite",
        acceptedAnswers: ["Conceito"],
        explanation: "Conceito.",
      },
    ],
    ...overrides,
  };
}

function issuesOf(room: unknown): string[] {
  const result = roomSchema.safeParse(room);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe("conteúdo versionado em content/", () => {
  it("carrega e valida as três trilhas e as salas de exemplo", async () => {
    const bundle = await loadContent(CONTENT_DIR);
    expect(bundle.tracks.map((t) => t.slug).sort()).toEqual([
      "gramatica",
      "lingua",
      "literatura",
    ]);
    expect(bundle.rooms).toHaveLength(3);
  });

  it("cada sala tem de 5 a 10 perguntas de lição e a bandeira no fim", async () => {
    const bundle = await loadContent(CONTENT_DIR);
    for (const room of bundle.rooms) {
      const lessons = room.exercises.filter((e) => e.type !== "flag");
      expect(lessons.length).toBeGreaterThanOrEqual(5);
      expect(lessons.length).toBeLessThanOrEqual(10);
      expect(room.exercises.at(-1)?.type).toBe("flag");
    }
  });

  it("nenhuma chave de pergunta se repete no conteúdo inteiro", async () => {
    const bundle = await loadContent(CONTENT_DIR);
    const keys = bundle.rooms.flatMap((r) => r.exercises.map((e) => e.key));
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("regras de validação", () => {
  it("aceita a sala de exemplo", () => {
    expect(issuesOf(validRoom())).toEqual([]);
  });

  it("rejeita sala sem bandeira no fim", () => {
    const room = validRoom();
    room.exercises = [room.exercises[5], ...room.exercises.slice(0, 5)];
    expect(issuesOf(room)).toContain(
      "a bandeira precisa ser a última pergunta da sala",
    );
  });

  it("rejeita lição com menos de 5 perguntas", () => {
    const room = validRoom();
    room.exercises = [...room.exercises.slice(0, 3), room.exercises[5]];
    expect(issuesOf(room).join(" ")).toContain("de 5 a 10 perguntas");
  });

  it("rejeita resposta aceita que não existe nas opções", () => {
    const room = validRoom();
    (room.exercises[0] as { acceptedAnswers: string[] }).acceptedAnswers = ["z"];
    expect(issuesOf(room).join(" ")).toContain('"z" não existe nas opções');
  });

  it("rejeita toque no erro com índice fora da frase", () => {
    const room = validRoom();
    (room.exercises[2] as { acceptedAnswers: string[] }).acceptedAnswers = ["9"];
    expect(issuesOf(room).join(" ")).toContain("não existe na frase");
  });

  it("rejeita dificuldade fora de 1 a 3", () => {
    const room = validRoom();
    (room.exercises[0] as { difficulty: number }).difficulty = 4;
    expect(issuesOf(room).length).toBeGreaterThan(0);
  });

  it("rejeita chave de pergunta com maiúsculas ou espaços", () => {
    const room = validRoom();
    (room.exercises[0] as { key: string }).key = "Teste 01";
    expect(issuesOf(room).length).toBeGreaterThan(0);
  });
});

describe("validação entre arquivos", () => {
  const bundleWith = (rooms: unknown[]): ContentBundle => ({
    tracks: [{ slug: "lingua", name: "Língua", position: 1 }],
    rooms: rooms as ContentBundle["rooms"],
  });

  it("rejeita chave de pergunta repetida entre salas", () => {
    const first = roomSchema.parse(validRoom());
    const second = roomSchema.parse(
      validRoom({ slug: "outra-sala", position: 2 }),
    );
    expect(() => validateBundle(bundleWith([first, second]))).toThrow(
      /chave de pergunta repetida/,
    );
  });

  it("rejeita sala apontando para trilha inexistente", () => {
    const room = roomSchema.parse(validRoom({ track: "literatura" }));
    expect(() => validateBundle(bundleWith([room]))).toThrow(
      /trilha "literatura" não existe/,
    );
  });
});
