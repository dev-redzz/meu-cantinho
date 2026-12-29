import Link from "next/link";
import { asc, desc, eq, sql } from "drizzle-orm";
import { Building2, CalendarDays, Home, CircleDollarSign, Check, Wallet } from "lucide-react";
import { db } from "@/db";
import { tenants, plans } from "@/db/schema";
import { requireSuperadmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PlanButton } from "@/components/admin/forms";
import { planFeatureList } from "@/lib/plans";
import { brl, cn, fmtDate } from "@/lib/utils";

export const metadata = { title: "Administração" };

export default async function AdminHome() {
  await requireSuperadmin();
  const kpi = (
    await db.execute<{ active: number; trial: number; mrr: number; spaces: number; reservations: number; reservations_month: number; new_month: number; overdue: number; received_month: number }>(sql`
      SELECT
        (SELECT count(*) FROM tenants WHERE status = 'active')::int AS active,
        (SELECT count(*) FROM tenants WHERE status = 'active' AND subscription_status = 'trial')::int AS trial,
        COALESCE((SELECT sum(p.price_cents) FROM tenants t JOIN plans p ON p.id = t.plan_id WHERE t.status = 'active' AND t.subscription_status = 'active'), 0)::int AS mrr,
        (SELECT count(*) FROM spaces)::int AS spaces,
        (SELECT count(*) FROM reservations WHERE status <> 'canceled')::int AS reservations,
        (SELECT count(*) FROM reservations WHERE status <> 'canceled' AND created_at >= date_trunc('month', now()))::int AS reservations_month,
        (SELECT count(*) FROM tenants WHERE created_at >= date_trunc('month', now()))::int AS new_month,
        (SELECT count(*) FROM subscription_payments WHERE status = 'pending' AND due_date < current_date)::int AS overdue,
        COALESCE((SELECT sum(amount_cents) FROM subscription_payments WHERE status = 'paid' AND paid_at >= date_trunc('month', now())), 0)::int AS received_month
    `)
  ).rows[0]!;
  const [latest, planList] = await Promise.all([
    db
      .select({ id: tenants.id, name: tenants.name, email: tenants.email, createdAt: tenants.createdAt, status: tenants.status, sub: tenants.subscriptionStatus, plan: plans.name, price: plans.priceCents, spaces: sql<number>`(SELECT count(*)::int FROM spaces WHERE tenant_id = "tenants"."id")` })
      .from(tenants)
      .leftJoin(plans, eq(plans.id, tenants.planId))
      .orderBy(desc(tenants.createdAt))
      .limit(6),
    db.select().from(plans).orderBy(asc(plans.sortOrder)),
  ]);
  return (
    <>
      <PageHeader title="Painel do administrador geral" crumbs={[{ label: "Painel geral" }, { label: "Super Admin" }]} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Proprietários ativos" value={kpi.active} icon={Building2} hint={`+${kpi.new_month} este mês · ${kpi.trial} em teste`} />
        <StatCard label="MRR (assinaturas ativas)" value={brl(kpi.mrr)} icon={CircleDollarSign} hint={`Recebido no mês: ${brl(kpi.received_month)}`} />
        <StatCard label="Total de espaços" value={kpi.spaces} icon={Home} />
        <StatCard label="Reservas na plataforma" value={kpi.reservations} icon={CalendarDays} hint={`+${kpi.reservations_month} este mês`} />
      </div>
      {kpi.overdue > 0 && <p className="mt-4 rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn">{kpi.overdue} mensalidade(s) vencida(s). <Link href="/admin/pagamentos?status=pending" className="font-semibold underline">Ver cobranças</Link></p>}

      <Card className="mt-6 pb-2">
        <CardHeader title="Últimas empresas cadastradas" action={<Link href="/admin/empresas" className={buttonClass({ variant: "secondary", size: "sm" })}>Gerenciar todas</Link>} />
        <div className="mt-3 overflow-x-auto px-2">
          {latest.length === 0 ? <EmptyState icon={Building2} title="Nenhuma empresa ainda" description="Proprietários que se cadastrarem aparecem aqui." /> : (
            <table className="table-base min-w-[760px]">
              <thead><tr><th>Empresa</th><th>Cadastro</th><th>Espaços</th><th>Plano</th><th>Status</th><th className="text-right">Mensalidade</th><th /></tr></thead>
              <tbody>
                {latest.map((t) => (
                  <tr key={t.id}>
                    <td><span className="flex items-center gap-3"><Avatar name={t.name} className="size-8 text-xs" /><span><span className="block font-medium">{t.name}</span><span className="text-xs text-muted">{t.email}</span></span></span></td>
                    <td>{fmtDate(t.createdAt)}</td>
                    <td>{t.spaces}</td>
                    <td><Badge tone="info">{t.plan ?? "—"}</Badge></td>
                    <td>{t.status === "suspended" ? <Badge tone="warn">Suspensa</Badge> : t.sub === "trial" ? <Badge tone="info">Em teste</Badge> : t.sub === "past_due" ? <Badge tone="warn">Em atraso</Badge> : <Badge tone="ok">Ativa</Badge>}</td>
                    <td className="text-right">{brl(t.price ?? 0)}/mês</td>
                    <td className="text-right"><Link href={`/admin/empresas/${t.id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>Ver detalhes</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      <Card className="mt-6 pb-6">
        <CardHeader title="Planos de assinatura" description="Limites e recursos para os proprietários" action={<PlanButton />} />
        <div className="mt-5 grid gap-5 px-5 lg:grid-cols-3">
          {planList.map((p) => (
            <div key={p.id} className={cn("relative flex flex-col rounded-xl border p-5", p.slug === "profissional" ? "border-brand-500 bg-brand-50/50" : "border-line", !p.active && "opacity-60")}>
              {p.slug === "profissional" && <Badge tone="info" className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-brand-600 text-white">Recomendado</Badge>}
              <h3 className="font-semibold text-navy-900">Plano {p.name} {!p.active && <Badge>Inativo</Badge>}</h3>
              <p className="mt-1 text-3xl font-semibold">{brl(p.priceCents)} <span className="text-base font-normal text-muted">/ mês</span></p>
              <ul className="mt-4 flex-1 space-y-1.5 text-sm">{planFeatureList(p).map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ok" />{f}</li>)}</ul>
              <div className="mt-5"><PlanButton plan={p} /></div>
            </div>
          ))}
        </div>
      </Card>
      <p className="mt-6 flex items-center gap-2 text-xs text-muted"><Wallet className="size-4" /> Cobranças são registradas manualmente. A estrutura (tabela subscription_payments, campos gateway e gateway_ref) está pronta para integrar Mercado Pago, Asaas ou Stripe.</p>
    </>
  );
}
