import "server-only";
import { connectDatabase } from "@/db/connect";
import { getDatabaseUrl } from "@/lib/env";

let connection: ReturnType<typeof connectDatabase> | undefined;

/**
 * Banco do servidor, criado sob demanda. DATABASE_URL só existe no servidor.
 */
export function getDb() {
  if (!connection) {
    connection = connectDatabase(getDatabaseUrl());
  }
  return connection.db;
}
