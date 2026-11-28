/** "2026-11-28" -> "28/11", para mostrar datas curtas na interface. */
export function formatShortDay(day: string): string {
  const [, month, date] = day.split("-");
  return `${date}/${month}`;
}

/** Percentual em texto, com símbolo. */
export function formatPercent(value: number): string {
  return `${value}%`;
}
