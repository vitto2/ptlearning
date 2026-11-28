export type RoomStatus = "locked" | "open" | "completed";

export type RoomRef = { id: number; position: number };

/**
 * Estado de cada sala de uma trilha. Salas seguem em sequência:
 * a primeira está sempre aberta; cada uma abre quando a anterior é concluída.
 */
export function roomStatuses(
  rooms: readonly RoomRef[],
  completedIds: ReadonlySet<number>,
): Map<number, RoomStatus> {
  const ordered = [...rooms].sort((a, b) => a.position - b.position);
  const statuses = new Map<number, RoomStatus>();
  let previousCompleted = true;

  for (const room of ordered) {
    const completed = completedIds.has(room.id);
    statuses.set(
      room.id,
      completed ? "completed" : previousCompleted ? "open" : "locked",
    );
    previousCompleted = completed;
  }
  return statuses;
}

/** Percentual de acerto, arredondado. Zero quando não há respostas. */
export function scorePercent(correct: number, total: number): number {
  return total === 0 ? 0 : Math.round((100 * correct) / total);
}
