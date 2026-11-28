import type { PgDatabase } from "drizzle-orm/pg-core";
import type * as schema from "@/db/schema";

/**
 * Banco usado pelas funções de serviço. Vale para o driver do Neon (produção)
 * e para o PGlite (testes). O HKT do resultado muda por driver, então ele fica livre.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = PgDatabase<any, typeof schema>;
