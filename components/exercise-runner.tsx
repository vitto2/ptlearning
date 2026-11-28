"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { submitAnswerAction, type AnswerOutcome } from "@/app/actions";
import { tokenize } from "@/lib/answer-check";
import { card, primaryButton } from "@/components/ui";
import type { PublicExercise } from "@/services/queries";

type SessionKind = "lesson" | "review" | "flag";

/**
 * Uma pergunta por vez. A resposta vai para o servidor no envio, então recarregar
 * a página nunca perde um acerto ou um erro. Use com key={exercise.id}.
 */
export function ExerciseRunner({
  exercise,
  sessionKind,
  continueTo,
}: {
  exercise: PublicExercise;
  sessionKind: SessionKind;
  continueTo?: string;
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [outcome, setOutcome] = useState<AnswerOutcome | null>(null);
  const [missed, setMissed] = useState(false);
  const [pending, startTransition] = useTransition();
  const startedAt = useRef(0);

  useEffect(() => {
    startedAt.current = performance.now();
  }, []);

  const isTyped = exercise.type === "rewrite" || exercise.type === "flag";
  const answer = isTyped ? typed : (picked ?? "");
  const canVerify = answer.trim().length > 0 && !pending && outcome === null;
  const locked = outcome !== null;
  const correctText = outcome?.ok ? outcome.correctAnswer : null;
  const options =
    exercise.type === "true_false"
      ? [
          { id: "true", text: "Verdadeiro" },
          { id: "false", text: "Falso" },
        ]
      : (exercise.options ?? []);
  const tokens = exercise.type === "identify_error" ? tokenize(exercise.passage ?? "") : [];

  function verify() {
    if (!canVerify) return;
    const timeMs = Math.round(performance.now() - startedAt.current);
    setMissed(false);
    startTransition(async () => {
      const result = await submitAnswerAction({
        exerciseId: exercise.id,
        sessionKind,
        answer,
        timeMs,
      });
      // Na bandeira, erro não revela a resposta: a pessoa tenta de novo, de memória.
      if (result.ok && sessionKind === "flag" && !result.correct) {
        setMissed(true);
        setTyped("");
        return;
      }
      setOutcome(result);
    });
  }

  function next() {
    if (continueTo) {
      router.push(continueTo);
    } else {
      router.refresh();
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (outcome?.ok) next();
    else if (outcome && !outcome.ok) router.refresh();
    else verify();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <section className={`${card} flex flex-col gap-4`}>
        <p className="text-lg font-semibold leading-snug">{exercise.prompt}</p>

        {exercise.passage && exercise.type !== "identify_error" ? (
          <p className="rounded-xl bg-stone-100 px-4 py-3 text-lg leading-relaxed">
            {exercise.passage}
          </p>
        ) : null}

        {exercise.type === "identify_error" ? (
          <div className="flex flex-wrap gap-2 text-xl leading-loose">
            {tokens.map((token, index) => {
              const selected = picked === String(index);
              const wrongPick = locked && selected && !(outcome?.ok && outcome.correct);
              const rightWord = locked && outcome?.ok && !outcome.correct && token === correctText;
              return (
                <button
                  key={`${token}-${index}`}
                  type="button"
                  disabled={locked || pending}
                  aria-pressed={selected}
                  onClick={() => setPicked(String(index))}
                  className={`rounded-lg border-2 px-2 py-1 transition ${
                    rightWord
                      ? "border-emerald-500 bg-emerald-50"
                      : wrongPick
                        ? "border-rose-500 bg-rose-50"
                        : selected
                          ? "border-teal-600 bg-teal-50"
                          : "border-transparent bg-stone-100 active:bg-stone-200"
                  }`}
                >
                  {token}
                </button>
              );
            })}
          </div>
        ) : null}

        {exercise.type === "fill_blank" ? (
          <div className="flex flex-wrap gap-3">
            {options.map((option) => {
              const selected = picked === option.id;
              const correct = locked && option.text === correctText;
              const wrong = locked && selected && !correct;
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={locked || pending}
                  aria-pressed={selected}
                  onClick={() => setPicked(option.id)}
                  className={`rounded-full border-2 px-5 py-3 text-lg font-medium transition ${
                    correct
                      ? "border-emerald-500 bg-emerald-50"
                      : wrong
                        ? "border-rose-500 bg-rose-50"
                        : selected
                          ? "border-teal-600 bg-teal-50"
                          : "border-stone-300 bg-white active:bg-stone-100"
                  }`}
                >
                  {option.text}
                </button>
              );
            })}
          </div>
        ) : null}

        {exercise.type === "multiple_choice" || exercise.type === "true_false" ? (
          <div className="flex flex-col gap-3">
            {options.map((option) => {
              const selected = picked === option.id;
              const correct = locked && option.text === correctText;
              const wrong = locked && selected && !correct;
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={locked || pending}
                  aria-pressed={selected}
                  onClick={() => setPicked(option.id)}
                  className={`min-h-14 w-full rounded-2xl border-2 px-4 py-4 text-left text-lg font-medium transition ${
                    correct
                      ? "border-emerald-500 bg-emerald-50"
                      : wrong
                        ? "border-rose-500 bg-rose-50"
                        : selected
                          ? "border-teal-600 bg-teal-50"
                          : "border-stone-300 bg-white active:bg-stone-100"
                  }`}
                >
                  {option.text}
                </button>
              );
            })}
          </div>
        ) : null}

        {isTyped && exercise.type === "rewrite" ? (
          <textarea
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            disabled={locked || pending}
            rows={3}
            placeholder="Digite a frase corrigida"
            autoCapitalize="sentences"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="w-full rounded-2xl border-2 border-stone-300 bg-white px-4 py-3 text-lg outline-none focus:border-teal-600 disabled:bg-stone-100"
          />
        ) : null}

        {isTyped && exercise.type === "flag" ? (
          <input
            type="text"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            disabled={locked || pending}
            placeholder="Digite o conceito"
            autoCapitalize="sentences"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            className="h-14 w-full rounded-2xl border-2 border-stone-300 bg-white px-4 text-lg outline-none focus:border-teal-600 disabled:bg-stone-100"
          />
        ) : null}

        {exercise.hint && !locked ? (
          showHint ? (
            <p className="text-sm text-stone-600">Dica: {exercise.hint}</p>
          ) : (
            <button
              type="button"
              onClick={() => setShowHint(true)}
              className="self-start text-sm font-medium text-teal-800 underline"
            >
              Ver dica
            </button>
          )
        ) : null}
      </section>

      {outcome?.ok ? (
        <section
          role="status"
          aria-live="polite"
          className={`rounded-2xl p-5 ring-1 ${
            outcome.correct
              ? "bg-emerald-50 text-emerald-900 ring-emerald-300"
              : "bg-rose-50 text-rose-900 ring-rose-300"
          }`}
        >
          <p className="text-lg font-bold">
            {outcome.correct ? "Isso mesmo!" : "Não foi dessa vez."}
          </p>
          {!outcome.correct ? (
            <p className="mt-1">
              Resposta certa: <strong>{outcome.correctAnswer}</strong>
            </p>
          ) : null}
          <p className="mt-2 leading-relaxed">{outcome.explanation}</p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
            {outcome.xpGained > 0 ? <span>+{outcome.xpGained} XP</span> : null}
            {outcome.lessonCompleted ? <span>Lição concluída!</span> : null}
            {outcome.roomCompleted ? <span>Sala concluída!</span> : null}
            {!outcome.correct && sessionKind !== "flag" ? (
              <span>Essa pergunta volta na revisão de amanhã.</span>
            ) : null}
          </div>
        </section>
      ) : null}

      {outcome && !outcome.ok ? (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-rose-900">
          {outcome.error}
        </p>
      ) : null}

      {missed ? (
        <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-amber-900">
          Ainda não. Tente de novo, sem olhar a regra.
        </p>
      ) : null}

      <button type="submit" disabled={!outcome && !canVerify} className={primaryButton}>
        {pending
          ? "Verificando…"
          : outcome === null
            ? "Verificar"
            : outcome.ok
              ? "Continuar"
              : "Atualizar"}
      </button>
    </form>
  );
}
