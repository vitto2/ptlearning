"use client";

import { useActionState } from "react";
import { unlockAction } from "@/app/actions";
import { primaryButton } from "@/components/ui";

export function EntrarForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(unlockAction, null);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-2 text-sm font-medium text-stone-700">
        Chave de acesso
        <input
          name="key"
          type="password"
          required
          autoFocus
          autoComplete="current-password"
          className="h-14 rounded-2xl border-2 border-stone-300 bg-white px-4 text-lg outline-none focus:border-teal-600"
        />
      </label>
      {state ? (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-rose-800">
          {state.error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Verificando…" : "Entrar"}
      </button>
    </form>
  );
}
