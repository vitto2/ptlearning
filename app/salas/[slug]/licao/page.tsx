import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ExerciseRunner } from "@/components/exercise-runner";
import { ProgressBar } from "@/components/progress-bar";
import { card, primaryButton } from "@/components/ui";
import { getDb } from "@/db/client";
import { requireAccess } from "@/lib/access-server";
import { getRoomState } from "@/services/queries";

export default async function LicaoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requireAccess();
  const { slug } = await params;
  const state = await getRoomState(getDb(), slug);
  if (!state) notFound();
  if (state.status === "locked") redirect(`/salas/${slug}`);

  const answered = state.lessonAnswered;
  const total = state.lessonTotal;

  return (
    <AppShell
      back={{ href: `/salas/${slug}`, label: "Sala" }}
      eyebrowText={state.track.name}
      title={state.room.title}
    >
      {state.next ? (
        <>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-stone-600">
              Pergunta {answered + 1} de {total}
            </p>
            <ProgressBar value={total > 0 ? answered / total : 0} label="Progresso da lição" />
          </div>
          <ExerciseRunner key={state.next.id} exercise={state.next} sessionKind="lesson" />
        </>
      ) : (
        <section className={`${card} flex flex-col gap-4`}>
          <div>
            <p className="text-lg font-bold">Lição concluída</p>
            <p className="mt-1 text-stone-700">
              Você acertou {state.lessonCorrect} de {total} perguntas.
            </p>
            <p className="mt-2 text-sm text-stone-600">
              Os erros já estão na revisão de amanhã e no caderno.
            </p>
          </div>
          {state.flagCaptured ? (
            <Link href={`/trilhas/${state.track.slug}`} className={primaryButton}>
              Sala concluída. Voltar à trilha
            </Link>
          ) : (
            <Link href={`/salas/${slug}/bandeira`} className={primaryButton}>
              Capturar a bandeira
            </Link>
          )}
        </section>
      )}
    </AppShell>
  );
}
