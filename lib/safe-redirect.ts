/**
 * Aceita só caminhos internos do app, para o parâmetro "next" não virar
 * redirecionamento para outro site.
 */
export function safeNext(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  if (value.includes("\\")) return "/";
  return value;
}
