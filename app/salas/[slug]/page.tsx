import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { card, eyebrow, primaryButton, secondaryButton } from "@/components/ui";
import { getDb } from "@/db/client";
import { requireAccess } from "@/lib/access-server";
import { getRoomState } from "@/services/queries";

export default async function SalaPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requireAccess();
  const { slug } = await params;
  const state = await getRoomState(getDb(), slug);
  if (!state) notFound();

  const paragraphs = state.room.ruleSummary.split(/\n\n+/);
  const answered = state.lessonAnswered;
  const total = state.lessonTotal;
  const lessonDone = answered >= total;

  return (
    <AppShell
      back={{ href: `/trilhas/${state.track.slug}`, label: state.track.name }}
      eyebrowText="Sala"
      title={state.room.title}
    >
      <section aria-labelledby="regra" className={`${card} flex flex-col gap-3`}>
        <h2 id="regra" className={eyebrow}>
          Regra em 1 minuto
        </h2>
        {paragraphs.map((paragraph, index) => (
          <p key={index} className="leading-relaxed text-stone-800">
            {paragraph}
          </p>
        ))}
      </section>

      {state.status === "locked" ? (
        <p className={card}>
          Esta sala libera quando a anterior da trilha for concluída.
        </p>
      ) : null}

      {state.status === "completed" ? (
        <>
          <p className={card}>
            Sala concluída.
            {state.score !== null ? ` Acerto na lição: ${state.score}%.` : ""}
          </p>
          <Link href={`/trilhas/${state.track.slug}`} className={secondaryButton}>
            Voltar à trilha
          </Link>
        </>
      ) : null}

      {state.status === "open" && !lessonDone ? (
        <Link href={`/salas/${slug}/licao`} className={primaryButton}>
          {answered > 0 ? `Continuar lição (${answered} de ${total})` : "Começar lição"}
        </Link>
      ) : null}

      {state.status === "open" && lessonDone && !state.flagCaptured ? (
        <>
          <p className="text-sm text-stone-600">
            Lição concluída. Para capturar a bandeira, digite de memória o conceito-chave, sem ver a regra.
          </p>
          <Link href={`/salas/${slug}/bandeira`} className={primaryButton}>
            Capturar a bandeira
          </Link>
        </>
      ) : null}
    </AppShell>
  );
}
