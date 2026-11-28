import path from "node:path";
import { connectDatabase } from "@/db/connect";
import { loadContent } from "@/content/load";
import { syncContent } from "@/services/content";

/**
 * Carrega o conteúdo de content/ no banco.
 * Uso: npm run seed   (lê DATABASE_URL de .env.local ou do ambiente)
 */
async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL não está definida. Coloque em .env.local.");
  }

  const bundle = await loadContent(path.resolve("content"));
  const connection = connectDatabase(url);
  try {
    const summary = await syncContent(connection.db, bundle);
    console.log(
      `Conteúdo sincronizado: ${summary.tracks} trilhas, ${summary.rooms} salas, ${summary.exercises} perguntas.`,
    );
  } finally {
    await connection.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
