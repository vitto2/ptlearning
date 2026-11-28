import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { ProgressBar } from "@/components/progress-bar";
import { card } from "@/components/ui";
import { getDb } from "@/db/client";
import { requireAccess } from "@/lib/access-server";
import { getTrackOverview } from "@/services/queries";

export default async function TrilhasPage() {
  await requireAccess();
  const overview = await getTrackOverview(getDb());

  return (
    <AppShell eyebrowText="Caminho" title="Trilhas">
      {overview.map((track) => {
        const completed = track.rooms.filter((r) => r.status === "completed").length;
        return (
          <Link
            key={track.slug}
            href={`/trilhas/${track.slug}`}
            className={`${card} flex flex-col gap-3 active:bg-stone-50`}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-lg font-semibold">{track.name}</span>
              <span className="text-sm text-stone-600">
                {completed} de {track.rooms.length} salas
              </span>
            </div>
            <ProgressBar
              value={track.rooms.length > 0 ? completed / track.rooms.length : 0}
              label={`Progresso em ${track.name}`}
            />
          </Link>
        );
      })}
    </AppShell>
  );
}
