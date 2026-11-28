import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { ExerciseRunner } from "@/components/exercise-runner";
import { card, secondaryButton } from "@/components/ui";
import { getDb } from "@/db/client";
import { requireAccess } from "@/lib/access-server";
import { dayOf } from "@/lib/dates";
import { getReviewItems } from "@/services/queries";

export default async function RevisaoPage() {
  await requireAccess();
  const items = await getReviewItems(getDb(), dayOf(new Date()));
  const current = items[0];

  return (
    <AppShell eyebrowText="Revisão espaçada" title="Revisão do dia">
      {current ? (
        <>
          <p className="text-sm font-medium text-stone-600">
            Faltam {items.length} · {current.roomTitle}
          </p>
          <ExerciseRunner key={current.exercise.id} exercise={current.exercise} sessionKind="review" />
        </>
      ) : (
        <section className={`${card} flex flex-col gap-2`}>
          <p className="font-semibold">Nada para revisar agora.</p>
          <p className="text-sm leading-relaxed text-stone-600">
            Cada erro volta no dia certo: 1, 3, 7, 14 e 30 dias depois. Acertar avança o intervalo; errar volta para o primeiro.
          </p>
        </section>
      )}
      <Link href="/" className={secondaryButton}>
        Voltar ao início
      </Link>
    </AppShell>
  );
}
