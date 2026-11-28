import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ExerciseRunner } from "@/components/exercise-runner";
import { card, primaryButton } from "@/components/ui";
import { getDb } from "@/db/client";
import { requireAccess } from "@/lib/access-server";
import { getRoomState } from "@/services/queries";

export default async function BandeiraPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requireAccess();
  const { slug } = await params;
  const state = await getRoomState(getDb(), slug);
  if (!state) notFound();
  if (state.status === "locked") redirect(`/salas/${slug}`);
  if (state.lessonAnswered < state.lessonTotal) redirect(`/salas/${slug}/licao`);

  if (state.flagCaptured || !state.flag) {
    return (
      <AppShell
        back={{ href: `/salas/${slug}`, label: "Sala" }}
        eyebrowText="Bandeira"
        title="Bandeira capturada"
      >
        <section className={card}>
          <p className="text-lg font-bold">Conceito registrado.</p>
          <p className="mt-2 text-stone-700">
            Você capturou a bandeira de {state.room.title}. A sala está concluída.
          </p>
        </section>
        <Link href={`/trilhas/${state.track.slug}`} className={primaryButton}>
          Voltar à trilha
        </Link>
      </AppShell>
    );
  }

  return (
    <AppShell
      back={{ href: `/salas/${slug}`, label: "Sala" }}
      eyebrowText="Bandeira"
      title={state.room.title}
    >
      <p className="text-sm leading-relaxed text-stone-600">
        Digite de memória, sem consultar a regra. Acertar registra a bandeira e conclui a sala.
      </p>
      <ExerciseRunner key={state.flag.id} exercise={state.flag} sessionKind="flag" />
    </AppShell>
  );
}
