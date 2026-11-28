import { defineConfig } from "drizzle-kit";

// Carrega .env.local quando existir. Em produção, as variáveis vêm do ambiente.
try {
  process.loadEnvFile(".env.local");
} catch {
  // Sem arquivo: usa as variáveis já definidas no ambiente.
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./db/schema.ts",
  out: "./db/migrations",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
  verbose: true,
});
