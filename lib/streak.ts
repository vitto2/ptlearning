import { addDays } from "@/lib/dates";

/**
 * Dias seguidos com pelo menos uma resposta, contando para trás a partir de hoje.
 * Se hoje ainda não tiver resposta, a sequência de ontem continua valendo.
 */
export function currentStreak(
  studiedDays: ReadonlySet<string>,
  today: string,
): number {
  let cursor = studiedDays.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (studiedDays.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}
