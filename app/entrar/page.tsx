import type { Metadata } from "next";
import { safeNext } from "@/lib/safe-redirect";
import { EntrarForm } from "./entrar-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-6 py-12">
      <header className="space-y-2 text-center">
        <p className="text-sm font-medium uppercase tracking-wider text-teal-700">
          Estudo de português
        </p>
        <h1 className="text-3xl font-bold tracking-tight">Entrar</h1>
        <p className="text-stone-600">Digite a chave de acesso para continuar.</p>
      </header>
      <EntrarForm next={safeNext(next)} />
    </main>
  );
}
