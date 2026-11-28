import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { card } from "@/components/ui";
import { getDb } from "@/db/client";
import { requireAccess } from "@/lib/access-server";
import { formatShortDay } from "@/lib/format";
import { getNotebookEntries } from "@/services/queries";

export default async function CadernoPage() {
  await requireAccess();
  const entries = await getNotebookEntries(getDb());

  return (
    <AppShell eyebrowText="Erros" title="Caderno">
      {entries.length === 0 ? (
        <section className={card}>
          <p className="font-semibold">Nenhum erro por enquanto.</p>
          <p className="mt-1 text-sm text-stone-600">
            Os erros de lição e de revisão aparecem aqui, com a explicação.
          </p>
        </section>
      ) : null}

      {entries.map((entry) => (
        <article key={entry.exercise.id} className={`${card} flex flex-col gap-3`}>
          <p className="text-sm font-medium text-teal-800">{entry.roomTitle}</p>
          <p className="font-semibold leading-snug">{entry.exercise.prompt}</p>
          {entry.exercise.passage ? (
            <p className="rounded-xl bg-stone-100 px-3 py-2 text-stone-800">{entry.exercise.passage}</p>
          ) : null}
          <p className="text-sm leading-relaxed text-stone-700">{entry.explanation}</p>
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-stone-500">
              Próxima revisão: {formatShortDay(entry.dueOn)}
            </span>
            <Link
              href={`/caderno/${entry.exercise.id}`}
              className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
            >
              Refazer
            </Link>
          </div>
        </article>
      ))}
    </AppShell>
  );
}
