import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ACCESS_COOKIE, isAccessCookieValid } from "@/lib/access";
import { getAccessToken } from "@/lib/env";

/** Diz se a requisição atual tem o cookie de acesso válido. */
export async function hasAccess(): Promise<boolean> {
  const jar = await cookies();
  return isAccessCookieValid(jar.get(ACCESS_COOKIE)?.value, getAccessToken());
}

/**
 * Checagem de acesso que vale para páginas, ações e dados.
 * O proxy também bloqueia, mas não é a única barreira: cada leitura e cada ação chama isto.
 * Memoizada por requisição, então várias chamadas no mesmo render custam uma só.
 */
export const requireAccess = cache(async (): Promise<void> => {
  if (!(await hasAccess())) {
    redirect("/entrar");
  }
});
