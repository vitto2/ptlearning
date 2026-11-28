import { Pool as NeonPool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool as PgPool } from "pg";
import * as schema from "@/db/schema";

/**
 * Abre a conexão com o banco.
 * - Produção: Neon (serverless), que é o destino do projeto.
 * - Desenvolvimento: Postgres local em localhost, pelo driver pg. Assim dá para testar
 *   o app inteiro sem depender da rede até o Neon.
 */
export function connectDatabase(url: string) {
  const { hostname } = new URL(url);
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    const pool = new PgPool({ connectionString: url });
    return {
      db: drizzlePg({ client: pool, schema }),
      close: () => pool.end(),
    };
  }
  const pool = new NeonPool({ connectionString: url });
  return {
    db: drizzleNeon({ client: pool, schema }),
    close: () => pool.end(),
  };
}
