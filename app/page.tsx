import Link from "next/link";
import { XP } from "@/config/xp";
import { AppShell } from "@/components/app-shell";
import { ProgressBar } from "@/components/progress-bar";
import { card, primaryButton, secondaryButton } from "@/components/ui";
import { getDb } from "@/db/client";
import { requireAccess } from "@/lib/access-server";
import { dayOf } from "@/lib/dates";
import { getHomeSummary } from "@/services/queries";
import { getDailyGoal } from "@/services/settings";

export default async function InicioPage() {
  await requireAccess();
  const db = getDb();
  const today = dayOf(new Date());
  const goal = await getDailyGoal(db);
  const summary = await getHomeSummary(db, today, goal);
  const goalMet = summary.xpToday >= summary.goal;

  return (
    <AppShell eyebrowText="Hoje" title="Vamos estudar?">
      <section aria-labelledby="meta" className={`${card} flex flex-col gap-3`}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="meta" className="text-lg font-semibold">
            Meta do dia
          </h2>
          <span className="text-sm font-medium text-stone-700">
            {summary.xpToday} / {summary.goal} XP
          </span>
        </div>
        <ProgressBar
          value={summary.goal > 0 ? summary.xpToday / summary.goal : 0}
          label="Meta do dia"
        />
        <p className="text-sm text-stone-600">
          {goalMet
            ? "Meta batida. Bom trabalho!"
            : `Cada acerto vale ${XP.correctAnswer} XP.`}
        </p>
      </section>

      <div className="grid grid-cols-2 gap-4">
        <section className={card}>
          <p className="text-sm text-stone-600">Dias seguidos</p>
          <p className="mt-1 text-3xl font-bold">{summary.streak}</p>
          <p className="mt-2 text-xs text-stone-500">Uma resposta por dia basta.</p>
        </section>
        <section className={card}>
          <p className="text-sm text-stone-600">Revisões de hoje</p>
          <p className="mt-1 text-3xl font-bold">{summary.reviewsDue}</p>
          <p className="mt-2 text-xs text-stone-500">Erros que venceram.</p>
        </section>
      </div>

      {summary.next ? (
        <>
          <Link href={`/salas/${summary.next.slug}`} className={primaryButton}>
            Continuar
          </Link>
          <p className="text-center text-sm text-stone-600">
            {summary.next.trackName}: {summary.next.title}
          </p>
        </>
      ) : (
        <p className={card}>
          Todas as salas liberadas estão concluídas. Confira as trilhas ou revise o caderno.
        </p>
      )}

      {summary.reviewsDue > 0 ? (
        <Link href="/revisao" className={secondaryButton}>
          Revisar agora ({summary.reviewsDue})
        </Link>
      ) : null}

      <Link
        href="/configuracoes"
        className="text-center text-sm font-medium text-teal-800 underline"
      >
        Configurações
      </Link>
    </AppShell>
  );
}
