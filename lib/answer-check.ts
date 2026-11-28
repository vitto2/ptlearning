export type ExerciseType =
  | "multiple_choice"
  | "true_false"
  | "fill_blank"
  | "identify_error"
  | "rewrite"
  | "flag";

/** Palavras de um texto, como aparecem na tela (pontuação fica grudada). */
export function tokenize(passage: string): string[] {
  return passage.split(/\s+/).filter((token) => token.length > 0);
}

/** Remove espaços das pontas e normaliza o Unicode para NFC, sem mudar acentos. */
export function normalizeTyped(text: string): string {
  return text.trim().normalize("NFC");
}

/**
 * Compara uma resposta digitada com uma resposta aceita.
 * Ignora só espaços nas pontas e a caixa da primeira letra.
 * Acentos, pontuação e espaços internos continuam contando.
 */
export function matchesTyped(given: string, accepted: string): boolean {
  const a = normalizeTyped(given);
  const b = normalizeTyped(accepted);
  if (a.length === 0 || b.length === 0) return false;

  const [firstA, ...restA] = [...a];
  const [firstB, ...restB] = [...b];
  return (
    firstA.toLocaleLowerCase("pt-BR") === firstB.toLocaleLowerCase("pt-BR") &&
    restA.join("") === restB.join("")
  );
}

/**
 * Decide se a resposta está certa.
 * - rewrite e flag: digitação, aceita qualquer uma das respostas válidas.
 * - demais tipos: comparação exata do identificador (opção, V/F ou índice da palavra).
 */
export function isCorrect(
  type: ExerciseType,
  answer: string,
  acceptedAnswers: readonly string[],
): boolean {
  if (type === "rewrite" || type === "flag") {
    return acceptedAnswers.some((accepted) => matchesTyped(answer, accepted));
  }
  return acceptedAnswers.includes(answer);
}
