/** Valores de XP. Mudam aqui, sem tocar na lógica. */
export const XP = {
  /** Cada acerto, em lição, revisão ou bandeira. */
  correctAnswer: 10,
  /** Bônus único quando a lição da sala é concluída. */
  lessonCompleted: 20,
  /** Bônus único quando a sala é concluída (lição e bandeira). */
  roomCompleted: 50,
} as const;

/** Meta diária padrão e opções oferecidas nas configurações. */
export const DEFAULT_DAILY_GOAL_XP = 50;
export const DAILY_GOAL_OPTIONS_XP = [30, 50, 100, 150] as const;
