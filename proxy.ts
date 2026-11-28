import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, isAccessCookieValid } from "@/lib/access";

/** Rotas que não exigem acesso: tela de entrada, manifest, service worker e ícones. */
const PUBLIC_PATHS = new Set([
  "/entrar",
  "/manifest.webmanifest",
  "/sw.js",
  "/favicon.ico",
]);
const PUBLIC_PREFIXES = ["/icons/", "/serwist/"];

/**
 * Primeira barreira: sem cookie válido, nada do app é entregue.
 * Páginas redirecionam para /entrar; rotas /api/ respondem 401.
 * A checagem real dos dados e das ações continua em lib/access-server.ts.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (
    PUBLIC_PATHS.has(pathname) ||
    PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    return NextResponse.next();
  }

  const token = process.env.APP_TOKEN ?? "";
  if (isAccessCookieValid(request.cookies.get(ACCESS_COOKIE)?.value, token)) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ erro: "Acesso negado." }, { status: 401 });
  }

  const login = new URL("/entrar", request.url);
  if (pathname !== "/") {
    login.searchParams.set("next", `${pathname}${search}`);
  }
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
