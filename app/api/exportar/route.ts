import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { hasAccess } from "@/lib/access-server";
import { dayOf } from "@/lib/dates";
import { exportProgress } from "@/services/settings";

/** Baixa todo o progresso em JSON. Exige o cookie de acesso. */
export async function GET() {
  if (!(await hasAccess())) {
    return NextResponse.json({ erro: "Acesso negado." }, { status: 401 });
  }

  const now = new Date();
  const data = await exportProgress(getDb(), now);

  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="ptlearning-${dayOf(now)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
