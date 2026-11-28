import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { card } from "@/components/ui";
import { getDb } from "@/db/client";
import { requireAccess } from "@/lib/access-server";
import { getTrackOverview, type RoomCard } from "@/services/queries";

const STATUS_STYLE = {
  completed: { label: "Concluída", badge: "bg-emerald-600 text-white" },
  open: { label: "Liberada", badge: "bg-teal-700 text-white" },
  locked: { label: "Bloqueada", badge: "bg-stone-200 text-stone-600" },
} as const;

export default async function TrilhaPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requireAccess();
  const { slug } = await params;
  const overview = await getTrackOverview(getDb());
  const track = overview.find((t) => t.slug === slug);
  if (!track) notFound();

  return (
    <AppShell
      back={{ href: "/trilhas", label: "Trilhas" }}
      eyebrowText="Trilha"
      title={track.name}
    >
      <ol className="flex flex-col gap-3">
        {track.rooms.map((room, index) => (
          <li key={room.id}>
            <RoomRow room={room} index={index + 1} />
          </li>
        ))}
      </ol>
    </AppShell>
  );
}

function RoomRow({ room, index }: { room: RoomCard; index: number }) {
  const style = STATUS_STYLE[room.status];
  const marker = room.status === "completed" ? "✓" : room.status === "locked" ? "–" : String(index);
  const detail =
    room.status === "open"
      ? `${style.label} · ${room.lessonAnswered} de ${room.lessonTotal} perguntas`
      : style.label;

  const content = (
    <>
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${style.badge}`}
        aria-hidden="true"
      >
        {marker}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold leading-snug">{room.title}</span>
        <span className="text-sm text-stone-600">{detail}</span>
      </span>
    </>
  );

  if (room.status === "locked") {
    return (
      <div aria-disabled="true" className={`${card} flex items-center gap-4 opacity-60`}>
        {content}
      </div>
    );
  }

  return (
    <Link
      href={`/salas/${room.slug}`}
      className={`${card} flex items-center gap-4 active:bg-stone-50`}
    >
      {content}
    </Link>
  );
}
