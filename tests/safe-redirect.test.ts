import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-redirect";

describe("redirecionamento após entrar", () => {
  it("aceita caminhos internos", () => {
    expect(safeNext("/salas/crase-basica")).toBe("/salas/crase-basica");
    expect(safeNext("/")).toBe("/");
  });

  it("recusa endereços externos e formas enganosas", () => {
    expect(safeNext("https://exemplo.com")).toBe("/");
    expect(safeNext("//exemplo.com")).toBe("/");
    expect(safeNext("/\\exemplo.com")).toBe("/");
    expect(safeNext("entrar")).toBe("/");
    expect(safeNext(undefined)).toBe("/");
    expect(safeNext("")).toBe("/");
  });
});
