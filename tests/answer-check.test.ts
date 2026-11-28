import { describe, expect, it } from "vitest";
import { isCorrect, matchesTyped, tokenize } from "@/lib/answer-check";

describe("escolha, verdadeiro ou falso, lacuna e toque no erro", () => {
  it("aceita só o identificador exato da opção", () => {
    expect(isCorrect("multiple_choice", "b", ["b"])).toBe(true);
    expect(isCorrect("multiple_choice", "B", ["b"])).toBe(false);
    expect(isCorrect("multiple_choice", " b", ["b"])).toBe(false);
  });

  it("verdadeiro ou falso compara 'true' e 'false'", () => {
    expect(isCorrect("true_false", "true", ["true"])).toBe(true);
    expect(isCorrect("true_false", "false", ["true"])).toBe(false);
  });

  it("lacuna com banco de palavras usa o identificador da opção", () => {
    expect(isCorrect("fill_blank", "b", ["b"])).toBe(true);
    expect(isCorrect("fill_blank", "a", ["b"])).toBe(false);
  });

  it("toque no erro compara o índice exato da palavra", () => {
    const passage = "O médico chegou à clinica cedo.";
    expect(tokenize(passage)[4]).toBe("clinica");
    expect(isCorrect("identify_error", "4", ["4"])).toBe(true);
    expect(isCorrect("identify_error", "04", ["4"])).toBe(false);
    expect(isCorrect("identify_error", "3", ["4"])).toBe(false);
  });
});

describe("digitação (reescrita e bandeira)", () => {
  const accepted = "Ela mora perto da estação do metrô.";

  it("ignora espaços no início e no fim", () => {
    expect(matchesTyped(`   ${accepted}  `, accepted)).toBe(true);
  });

  it("ignora diferença de caixa só na primeira letra", () => {
    expect(matchesTyped("ela mora perto da estação do metrô.", accepted)).toBe(
      true,
    );
    expect(matchesTyped("Ela Mora perto da estação do metrô.", accepted)).toBe(
      false,
    );
  });

  it("não ignora acentos", () => {
    expect(matchesTyped("Ela mora perto da estacao do metrô.", accepted)).toBe(
      false,
    );
    expect(matchesTyped("Ela mora perto da estação do metro.", accepted)).toBe(
      false,
    );
  });

  it("não ignora pontuação", () => {
    expect(matchesTyped("Ela mora perto da estação do metrô", accepted)).toBe(
      false,
    );
  });

  it("não colapsa espaços internos", () => {
    expect(matchesTyped("Ela mora perto da  estação do metrô.", accepted)).toBe(
      false,
    );
  });

  it("trata acento decomposto (NFD, como alguns teclados) igual ao composto", () => {
    const decomposed = "Ela mora perto da estação do metrô.";
    expect(matchesTyped(decomposed, accepted)).toBe(true);
  });

  it("resposta vazia ou só com espaços nunca é correta", () => {
    expect(matchesTyped("   ", accepted)).toBe(false);
    expect(matchesTyped("", accepted)).toBe(false);
  });

  it("aceita qualquer uma das respostas válidas da lista", () => {
    const list = [
      "Proparoxítonas são sempre acentuadas",
      "Toda proparoxítona é acentuada",
    ];
    expect(isCorrect("flag", "toda proparoxítona é acentuada", list)).toBe(
      true,
    );
    expect(isCorrect("flag", "Proparoxítonas são acentuadas", list)).toBe(
      false,
    );
  });
});
