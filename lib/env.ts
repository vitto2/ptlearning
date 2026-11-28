import "server-only";
import { MIN_TOKEN_LENGTH } from "@/lib/access";

/** Chave de acesso do app. Sem ela, o app não autoriza nada. */
export function getAccessToken(): string {
  const token = process.env.APP_TOKEN ?? "";
  if (token.length < MIN_TOKEN_LENGTH) {
    throw new Error(
      `APP_TOKEN precisa ter pelo menos ${MIN_TOKEN_LENGTH} caracteres.`,
    );
  }
  return token;
}

/** String de conexão do Neon. Só existe no servidor. */
export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL não está definida.");
  }
  return url;
}
