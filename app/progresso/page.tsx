import { AppShell } from "@/components/app-shell";
import { ProgressBar } from "@/components/progress-bar";
import { card, eyebrow } from "@/components/ui";
import { getDb } from "@/db/client";
import { requireAccess } from "@/lib/access-server";
import { dayOf } from "@/lib/dates";
import { formatPercent } from "@/lib/format";
import { getProgressSummary } from "@/services/queries";

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

export default async function ProgressoPage() {
  await requireAccess();
  const summary = await getProgressSummary(getDb(), dayOf(new Date()));

  // O calendário começa no domingo da primeira semana exibida.
  const firstWeekday = new Date(`${summary.calendar[0].day}T12:00:00Z`).getUTCDay();
  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...summary.calendar,
  ];

  return (
    <AppShell eyebrowText="Seu caminho" title="Progresso">
      <div className="grid grid-cols-2 gap-4">
        <Stat label="XP total" value={summary.totalXp} />
        <Stat label="Dias estudados" value={summary.daysStudied} />
        <Stat label="Dias seguidos" value={summary.streak} />
        <Stat label="Salas concluídas" value={summary.completedRooms} />
      </div>

      <section aria-labelledby="calendario" className={`${card} flex flex-col gap-3`}>
        <h2 id="calendario" className={eyebrow}>
          Últimas 5 semanas
        </h2>
        <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-stone-500">
          {WEEKDAYS.map((day, index) => (
            <span key={`${day}-${index}`}>{day}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {cells.map((cell, index) =>
            cell ? (
              <span
                key={cell.day}
                title={cell.day}
                className={`aspect-square rounded-md ${cell.done ? "bg-teal-600" : "bg-stone-200"}`}
              />
            ) : (
              <span key={`pad-${index}`} className="aspect-square" />
            ),
          )}
        </div>
      </section>

      {summary.tracks.map((track) => (
        <section key={track.slug} className={`${card} flex flex-col gap-3`}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold">{track.name}</h2>
            <span className="text-sm font-medium text-stone-700">
              {track.answers > 0 ? formatPercent(track.accuracy) : "sem respostas"}
            </span>
          </div>
          {track.answers > 0 ? (
            <ProgressBar value={track.accuracy / 100} label={`Acerto em ${track.name}`} />
          ) : null}
          <ul className="flex flex-col gap-2 text-sm">
            {track.rooms.map((room) => (
              <li key={room.title} className="flex items-center justify-between gap-3">
                <span className="text-stone-800">{room.title}</span>
                <span className="shrink-0 text-stone-600">
                  {room.answers > 0
                    ? `${formatPercent(room.accuracy)} em ${room.answers}`
                    : room.status === "locked"
                      ? "bloqueada"
                      : "sem respostas"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <section className={card}>
      <p className="text-sm text-stone-600">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </section>
  );
}
