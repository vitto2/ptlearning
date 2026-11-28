import { REVIEW_INTERVALS_DAYS } from "@/config/study";
import { addDays } from "@/lib/dates";

export const MAX_BOX = REVIEW_INTERVALS_DAYS.length - 1;

export type ReviewEntry = { box: number; dueOn: string };

/**
 * Nova posição de um item da fila depois de uma resposta.
 * - Erro: volta para a caixa 0 (intervalo de 1 dia).
 * - Acerto: avança uma caixa, até a última (30 dias).
 * - Acerto de item que não está na fila: retorna null (nada a registrar).
 */
export function nextReviewEntry(
  current: { box: number } | null,
  correct: boolean,
  today: string,
): ReviewEntry | null {
  if (!correct) return entryFor(0, today);
  if (current === null) return null;
  return entryFor(Math.min(current.box + 1, MAX_BOX), today);
}

/** Um item vence quando a data de vencimento chega ou já passou. */
export function isDue(entry: { dueOn: string }, today: string): boolean {
  return entry.dueOn <= today;
}

function entryFor(box: number, today: string): ReviewEntry {
  return { box, dueOn: addDays(today, REVIEW_INTERVALS_DAYS[box]) };
}
