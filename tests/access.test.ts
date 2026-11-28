import { describe, expect, it } from "vitest";
import {
  accessCookieValue,
  isAccessCookieValid,
  isAccessKeyValid,
} from "@/lib/access";

const TOKEN = "a".repeat(40);

describe("cookie de acesso", () => {
  it("aceita o cookie gerado com o token certo", () => {
    expect(isAccessCookieValid(accessCookieValue(TOKEN), TOKEN)).toBe(true);
  });

  it("rejeita cookie gerado com outro token", () => {
    const other = "b".repeat(40);
    expect(isAccessCookieValid(accessCookieValue(other), TOKEN)).toBe(false);
  });

  it("rejeita cookie ausente, vazio ou adulterado", () => {
    expect(isAccessCookieValid(undefined, TOKEN)).toBe(false);
    expect(isAccessCookieValid("", TOKEN)).toBe(false);
    expect(isAccessCookieValid(`${accessCookieValue(TOKEN)}x`, TOKEN)).toBe(false);
  });

  it("o valor guardado no navegador não é o token", () => {
    const value = accessCookieValue(TOKEN);
    expect(value).not.toBe(TOKEN);
    expect(value.includes(TOKEN)).toBe(false);
  });

  it("token curto nunca autoriza", () => {
    expect(isAccessCookieValid(accessCookieValue("curto"), "curto")).toBe(false);
  });
});

describe("chave digitada", () => {
  it("aceita só a chave exata", () => {
    expect(isAccessKeyValid(TOKEN, TOKEN)).toBe(true);
    expect(isAccessKeyValid(`${TOKEN}x`, TOKEN)).toBe(false);
    expect(isAccessKeyValid("", TOKEN)).toBe(false);
  });

  it("token curto nunca autoriza, mesmo quando a chave bate", () => {
    expect(isAccessKeyValid("curto", "curto")).toBe(false);
  });
});
