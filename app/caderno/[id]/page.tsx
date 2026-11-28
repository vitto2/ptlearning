import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ExerciseRunner } from "@/components/exercise-runner";
import { getDb } from "@/db/client";
import { requireAccess } from "@/lib/access-server";
import { getNotebookItem } from "@/services/queries";

export default async function RefazerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAccess();
  const { id } = await params;
  const exerciseId = Number(id);
  if (!Number.isInteger(exerciseId) || exerciseId <= 0) notFound();

  const entry = await getNotebookItem(getDb(), exerciseId);
  if (!entry) notFound();

  return (
    <AppShell back={{ href: "/caderno", label: "Caderno" }} eyebrowText="Refazer" title={entry.roomTitle}>
      <p className="text-sm leading-relaxed text-stone-600">
        Refazer conta como revisão: acertar avança o intervalo, errar volta para o primeiro.
      </p>
      <ExerciseRunner
        key={entry.exercise.id}
        exercise={entry.exercise}
        sessionKind="review"
        continueTo="/caderno"
      />
    </AppShell>
  );
}
