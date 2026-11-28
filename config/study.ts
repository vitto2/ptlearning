/** Parâmetros de estudo. Ajuste aqui, nunca no meio da lógica. */

/** Fuso usado para decidir o "dia" (meta, sequência e revisões). */
export const TIMEZONE = "America/Sao_Paulo";

/** Intervalos da revisão espaçada em dias, indexados pela caixa (0 a 4). */
export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30] as const;

/** Quantidade de perguntas aceita numa lição. */
export const LESSON_SIZE = { min: 5, max: 10 } as const;

/** Limite de tentativas da chave de acesso. */
export const ACCESS_LIMIT = { maxFailures: 5, lockMinutes: 15 } as const;
