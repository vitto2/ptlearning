import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ACCESS_COOKIE = "ptl_access";
export const MIN_TOKEN_LENGTH = 32;

const COOKIE_CONTEXT = "ptlearning:access:v1";

/**
 * Valor do cookie de acesso. É derivado do token por HMAC,
 * então o token em si nunca fica no navegador.
 * Trocar APP_TOKEN muda esse valor e invalida todos os acessos.
 */
export function accessCookieValue(token: string): string {
  return createHmac("sha256", token).update(COOKIE_CONTEXT).digest("base64url");
}

export function isAccessCookieValid(
  value: string | undefined,
  token: string,
): boolean {
  if (!value || token.length < MIN_TOKEN_LENGTH) return false;
  const expected = Buffer.from(accessCookieValue(token));
  const given = Buffer.from(value);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Compara a chave digitada com o token em tempo constante. */
export function isAccessKeyValid(given: string, token: string): boolean {
  if (token.length < MIN_TOKEN_LENGTH) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(token).digest();
  return timingSafeEqual(a, b);
}
