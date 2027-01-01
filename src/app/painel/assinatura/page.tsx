import { redirect } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { plans, subscriptionPayments } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { PlanCard } from "@/components/plans/plan-card";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { cancelPlanChangeAction, changePlanAction } from "./actions";
import { CalendarClock } from "lucide-react";
import { PayButtons } from "@/components/payments/pay-buttons";
import { syncRecentPending } from "@/lib/charges";
import { platformMpToken } from "@/lib/mercadopago";
import { brl, fmtDate } from "@/lib/utils";

export const metadata = { title: "Assinatura" };

const SUB_LABEL = { trial: "Período de teste", active: "Ativa", past_due: "Pagamento em atraso", canceled: "Cancelada" } as const;
const FEATURE_NAME: Record<string, string> = { reports: "Financeiro com gráficos e relatório em PDF", contracts: "Contratos em PDF", publicPage: "Página do anfitrião", staff: "Equipe e permissões", advancedReports: "Exportar planilhas", featured: "Selo Destaque no catálogo" };

export default async function SubscriptionPage({ searchParams }: { searchParams: Promise<{ recurso?: string; pagamento?: string }> }) {
  const ctx = await requireTenant();
  if (ctx.user.role !== "owner") redirect("/painel");
  const { recurso, pagamento } = await searchParams;
  if (pagamento) await syncRecentPending({ tenantId: ctx.tenant.id, kind: "subscription" });
  const onlinePay = Boolean(platformMpToken());
  const [list, history] = await Promise.all([
    db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.sortOrder)),
    db.select().from(subscriptionPayments).where(eq(subscriptionPayments.tenantId, ctx.tenant.id)).orderBy(desc(subscriptionPayments.dueDate)).limit(24),
  ]);
  const t = ctx.tenant;
  const pendingPlan = t.pendingPlanId ? list.find((p) => p.id === t.pendingPlanId) : null;
  const paidUntil = t.subscriptionStatus === "active" && t.currentPeriodEnd && t.currentPeriodEnd > new Date() ? t.currentPeriodEnd : null;
  return (
    <>
      <PageHeader title="Assinatura" crumbs={[{ label: "Início", href: "/painel" }, { label: "Assinatura" }]} />
      {recurso && FEATURE_NAME[recurso] && (
        <p className="mb-6 rounded-xl bg-brand-50 px-4 py-3 text-sm text-navy-800"><b>{FEATURE_NAME[recurso]}</b> não está incluído no seu plano atual. Veja abaixo os planos que oferecem esse recurso.</p>
      )}
      {(() => {
        const pendingCharge = history.find((h) => h.status === "pending");
        const needsPay = pendingCharge || t.subscriptionStatus !== "active" || (t.currentPeriodEnd && t.currentPeriodEnd.getTime() - Date.now() < 7 * 86400_000);
        if (!onlinePay || !ctx.plan || !needsPay) return null;
        const amount = pendingCharge?.amountCents ?? (pendingPlan ?? ctx.plan).priceCents;
        return (
          <Card className="mb-6 flex flex-col gap-4 border-brand-200 bg-brand-50/50 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="font-semibold">{pendingCharge ? `Mensalidade em aberto${pendingCharge.dueDate ? ` · vence em ${fmtDate(pendingCharge.dueDate)}` : ""}` : t.subscriptionStatus === "trial" ? "Ative sua assinatura" : "Renove sua assinatura"}</p>
              <p className="text-sm text-muted">Pague {brl(amount)} por Pix, cartão ou boleto. A liberação é automática.</p>
            </div>
            <PayButtons className="sm:w-[240px]" target={{ kind: "subscription" }} amountCents={amount} title={`Plano ${ctx.plan.name}`} />
          </Card>
        );
      })()}
      <Card className="mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-sm text-muted">Plano atual</p>
          <p className="text-xl font-semibold">{ctx.plan?.name ?? "Sem plano"} <span className="text-base font-normal text-muted">· {brl(ctx.plan?.priceCents ?? 0)}/mês</span></p>
        </div>
        <div className="text-right">
          <Badge tone={t.subscriptionStatus === "active" ? "ok" : t.subscriptionStatus === "trial" ? "info" : "warn"}>{SUB_LABEL[t.subscriptionStatus]}</Badge>
          <p className="mt-1 text-sm text-muted">
            {t.subscriptionStatus === "trial" && t.trialEndsAt ? `Teste até ${fmtDate(t.trialEndsAt)}` : t.currentPeriodEnd ? `Vigente até ${fmtDate(t.currentPeriodEnd)}` : ""}
          </p>
        </div>
      </Card>
      {pendingPlan && t.pendingPlanAt && (
        <Card className="mb-6 flex flex-col gap-4 border-warn/30 bg-warn-bg/60 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <CalendarClock className="mt-0.5 size-5 shrink-0 text-warn" />
            <div>
              <p className="font-semibold text-ink">Você muda para o {pendingPlan.name} em {fmtDate(t.pendingPlanAt)}</p>
              <p className="text-sm text-muted">Até lá você continua com tudo do {ctx.plan?.name}. A próxima mensalidade já vem em {brl(pendingPlan.priceCents)}.</p>
            </div>
          </div>
          <ConfirmAction
            action={cancelPlanChangeAction}
            variant="secondary"
            label="Desistir da troca"
            title="Desistir da troca de plano?"
            description={<>Você continua no plano <b>{ctx.plan?.name}</b> e a próxima mensalidade volta a ser de <b>{brl(ctx.plan?.priceCents ?? 0)}</b>.</>}
            confirmLabel="Continuar no plano atual"
            confirmVariant="primary"
          />
        </Card>
      )}
      <div className="mt-10 grid items-start gap-6 lg:grid-cols-3">
        {list.map((p) => {
          const current = p.id === ctx.plan?.id;
          const scheduled = p.id === pendingPlan?.id;
          const isDowngrade = Boolean(ctx.plan && p.priceCents < ctx.plan.priceCents);
          const later = isDowngrade && paidUntil;
          const highlight = recurso ? Boolean(p.features[recurso as keyof typeof p.features]) && !current : p.slug === "profissional" && !current;
          return (
            <PlanCard key={p.id} plan={p} popular={highlight} current={current}>
              {current ? (
                <p className="rounded-xl bg-canvas py-3 text-center text-sm font-medium text-muted">{pendingPlan ? `Em uso até ${fmtDate(t.pendingPlanAt!)}` : "Plano em uso"}</p>
              ) : scheduled ? (
                <p className="rounded-xl bg-warn-bg py-3 text-center text-sm font-medium text-warn">Começa em {fmtDate(t.pendingPlanAt!)}</p>
              ) : (
                <ConfirmAction
                  action={changePlanAction.bind(null, p.id)}
                  size="lg"
                  variant={highlight ? "primary" : "secondary"}
                  className="w-full"
                  label={`Mudar para ${p.name}`}
                  title={`Mudar para o plano ${p.name}?`}
                  description={
                    later ? (
                      <>Você já pagou o {ctx.plan?.name} até <b>{fmtDate(paidUntil!)}</b>, então continua com ele até lá. A partir dessa data o plano passa a ser o {p.name} e a mensalidade cai para <b>{brl(p.priceCents)}</b>. Você pode desistir antes.</>
                    ) : (
                      <>A mudança vale imediatamente. A mensalidade passa a ser de <b>{brl(p.priceCents)}</b> a partir da próxima cobrança.</>
                    )
                  }
                  confirmLabel="Confirmar mudança"
                  confirmVariant="primary"
                />
              )}
            </PlanCard>
          );
        })}
      </div>
      <Card className="mt-6 p-2">
        <h2 className="px-3 pt-3 pb-2 font-semibold">Histórico de cobranças</h2>
        {history.length === 0 ? <p className="px-3 py-6 text-center text-sm text-muted">Nenhuma cobrança registrada ainda.</p> : (
          <table className="table-base">
            <thead><tr><th>Vencimento</th><th className="text-right">Valor</th><th>Situação</th><th>Pago em</th></tr></thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id}><td>{fmtDate(h.dueDate)}</td><td className="text-right">{brl(h.amountCents)}</td><td>{h.status === "paid" ? <Badge tone="ok">Paga</Badge> : h.status === "pending" ? <Badge tone="warn">Em aberto</Badge> : <Badge tone="bad">{h.status === "failed" ? "Falhou" : "Cancelada"}</Badge>}</td><td>{h.paidAt ? fmtDate(h.paidAt) : "—"}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
