import { ACCESS_LIMIT } from "@/config/study";

export type LockState = { failures: number; lockedUntil: string | null };

export const NO_LOCK: LockState = { failures: 0, lockedUntil: null };

/** Minutos restantes de bloqueio. Zero quando não há bloqueio ativo. */
export function minutesLocked(state: LockState, now: Date): number {
  if (!state.lockedUntil) return 0;
  const remaining = Date.parse(state.lockedUntil) - now.getTime();
  return remaining > 0 ? Math.ceil(remaining / 60_000) : 0;
}

/** Estado depois de uma chave errada. Ao atingir o limite, bloqueia por alguns minutos. */
export function afterFailure(state: LockState, now: Date): LockState {
  const failures = state.failures + 1;
  if (failures >= ACCESS_LIMIT.maxFailures) {
    return {
      failures: 0,
      lockedUntil: new Date(
        now.getTime() + ACCESS_LIMIT.lockMinutes * 60_000,
      ).toISOString(),
    };
  }
  return { failures, lockedUntil: state.lockedUntil };
}
