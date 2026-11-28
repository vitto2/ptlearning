import { logoutAction } from "@/app/actions";
import { AppShell } from "@/components/app-shell";
import { GoalPicker } from "@/components/goal-picker";
import { ResetProgress } from "@/components/reset-progress";
import { card, eyebrow, secondaryButton } from "@/components/ui";
import { getDb } from "@/db/client";
import { requireAccess } from "@/lib/access-server";
import { getDailyGoal } from "@/services/settings";

export default async function ConfiguracoesPage() {
  await requireAccess();
  const goal = await getDailyGoal(getDb());

  return (
    <AppShell back={{ href: "/", label: "Início" }} title="Configurações">
      <section aria-labelledby="meta" className={`${card} flex flex-col gap-4`}>
        <h2 id="meta" className={eyebrow}>
          Meta diária
        </h2>
        <p className="text-sm text-stone-600">
          Medida em XP. A sequência de dias não depende dela: basta uma resposta por dia.
        </p>
        <GoalPicker current={goal} />
      </section>

      <section aria-labelledby="backup" className={`${card} flex flex-col gap-4`}>
        <h2 id="backup" className={eyebrow}>
          Backup
        </h2>
        <p className="text-sm text-stone-600">
          Baixe todo o seu progresso em JSON: tentativas, revisões, salas e dias.
        </p>
        <a href="/api/exportar" download className={secondaryButton}>
          Exportar progresso (JSON)
        </a>
      </section>

      <section aria-labelledby="acesso" className={`${card} flex flex-col gap-4`}>
        <h2 id="acesso" className={eyebrow}>
          Acesso
        </h2>
        <form action={logoutAction}>
          <button type="submit" className={secondaryButton}>
            Sair deste aparelho
          </button>
        </form>
      </section>

      <section aria-labelledby="reset" className={`${card} flex flex-col gap-4 ring-rose-200`}>
        <h2 id="reset" className="text-sm font-medium uppercase tracking-wider text-rose-800">
          Zona de risco
        </h2>
        <p className="text-sm text-stone-600">
          Apaga o progresso. Não apaga o conteúdo. Exporte o backup antes, se quiser guardá-lo.
        </p>
        <ResetProgress />
      </section>
    </AppShell>
  );
}
