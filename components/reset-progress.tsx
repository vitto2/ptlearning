"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { resetProgressAction } from "@/app/actions";
import { primaryButton, secondaryButton } from "@/components/ui";

const CONFIRM_WORD = "APAGAR";

/** Reset em duas etapas: pedido inicial e digitação da palavra APAGAR. */
export function ResetProgress() {
  const router = useRouter();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [word, setWord] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await resetProgressAction(word);
      if (result.ok) {
        setDone(true);
        setStep(0);
        setWord("");
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  if (done) {
    return <p role="status" className="text-sm text-stone-700">Progresso apagado. O conteúdo continua disponível.</p>;
  }

  if (step === 0) {
    return (
      <button type="button" onClick={() => setStep(1)} className={secondaryButton}>
        Resetar progresso…
      </button>
    );
  }

  if (step === 1) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm leading-relaxed text-stone-700">
          Isto apaga tentativas, revisões, salas concluídas e o histórico de dias. O
          conteúdo e a meta diária ficam. Antes de continuar, considere baixar o backup.
        </p>
        <button type="button" onClick={() => setStep(2)} className={secondaryButton}>
          Quero continuar
        </button>
        <button type="button" onClick={() => setStep(0)} className="text-sm font-medium text-stone-600 underline">
          Cancelar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-2 text-sm text-stone-700">
        Para confirmar, digite {CONFIRM_WORD}
        <input
          value={word}
          onChange={(event) => setWord(event.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="h-14 rounded-2xl border-2 border-rose-300 bg-white px-4 text-lg outline-none focus:border-rose-600"
        />
      </label>
      {error ? <p role="alert" className="text-sm text-rose-800">{error}</p> : null}
      <button
        type="button"
        onClick={confirm}
        disabled={word !== CONFIRM_WORD || pending}
        className={`${primaryButton} bg-rose-700 disabled:bg-stone-300`}
      >
        {pending ? "Apagando…" : "Apagar progresso"}
      </button>
      <button type="button" onClick={() => setStep(0)} className="text-sm font-medium text-stone-600 underline">
        Cancelar
      </button>
    </div>
  );
}
