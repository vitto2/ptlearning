import { describe, expect, it } from "vitest";
import { addDays, dayOf, daysBetween } from "@/lib/dates";
import { currentStreak } from "@/lib/streak";
import { roomStatuses, scorePercent } from "@/lib/rooms";

const days = (...list: string[]) => new Set(list);

describe("dias seguidos", () => {
  it("conta dias consecutivos até hoje", () => {
    expect(
      currentStreak(days("2026-11-26", "2026-11-27", "2026-11-28"), "2026-11-28"),
    ).toBe(3);
  });

  it("se hoje ainda não estudou, a sequência de ontem continua valendo", () => {
    expect(currentStreak(days("2026-11-26", "2026-11-27"), "2026-11-28")).toBe(2);
  });

  it("uma lacuna quebra a sequência", () => {
    expect(
      currentStreak(days("2026-11-25", "2026-11-27", "2026-11-28"), "2026-11-28"),
    ).toBe(2);
  });

  it("zero quando não há estudo recente", () => {
    expect(currentStreak(days("2026-11-20"), "2026-11-28")).toBe(0);
    expect(currentStreak(days(), "2026-11-28")).toBe(0);
  });

  it("atravessa a virada do mês", () => {
    expect(
      currentStreak(days("2026-11-30", "2026-12-01", "2026-12-02"), "2026-12-02"),
    ).toBe(3);
  });
});

describe("salas em sequência", () => {
  const rooms = [
    { id: 1, position: 1 },
    { id: 2, position: 2 },
    { id: 3, position: 3 },
  ];

  it("a primeira sala abre e as demais ficam bloqueadas", () => {
    const status = roomStatuses(rooms, new Set());
    expect(status.get(1)).toBe("open");
    expect(status.get(2)).toBe("locked");
    expect(status.get(3)).toBe("locked");
  });

  it("concluir uma sala libera a próxima", () => {
    const status = roomStatuses(rooms, new Set([1]));
    expect(status.get(1)).toBe("completed");
    expect(status.get(2)).toBe("open");
    expect(status.get(3)).toBe("locked");
  });

  it("a ordem vem da posição, não da ordem da lista", () => {
    const status = roomStatuses([...rooms].reverse(), new Set());
    expect(status.get(1)).toBe("open");
    expect(status.get(2)).toBe("locked");
  });

  it("percentual de acerto é arredondado e zero sem respostas", () => {
    expect(scorePercent(4, 5)).toBe(80);
    expect(scorePercent(2, 3)).toBe(67);
    expect(scorePercent(0, 0)).toBe(0);
  });
});

describe("datas e fuso", () => {
  it("o dia muda conforme o fuso de São Paulo (UTC-3)", () => {
    expect(dayOf(new Date("2026-11-28T02:30:00Z"))).toBe("2026-11-27");
    expect(dayOf(new Date("2026-11-28T12:00:00Z"))).toBe("2026-11-28");
  });

  it("soma dias com virada de mês e de ano", () => {
    expect(addDays("2026-11-28", 3)).toBe("2026-12-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-11-28", -1)).toBe("2026-11-27");
  });

  it("calcula a diferença entre datas", () => {
    expect(daysBetween("2026-11-28", "2026-12-01")).toBe(3);
  });
});
