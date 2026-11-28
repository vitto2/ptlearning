import { TIMEZONE } from "@/config/study";

const dayFormatters = new Map<string, Intl.DateTimeFormat>();

/** Dia civil (AAAA-MM-DD) de um instante, no fuso do app. */
export function dayOf(instant: Date, timeZone: string = TIMEZONE): string {
  let formatter = dayFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dayFormatters.set(timeZone, formatter);
  }
  return formatter.format(instant);
}

/** Soma dias a uma data AAAA-MM-DD. Funciona com meses e anos. */
export function addDays(day: string, amount: number): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + amount))
    .toISOString()
    .slice(0, 10);
}

/** Dias entre duas datas AAAA-MM-DD (b - a). */
export function daysBetween(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}
