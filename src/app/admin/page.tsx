import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { AlertTriangle, ArrowUpRight, Building2, CalendarDays, CircleDollarSign, Clock, Home, MapPin, Receipt, ShieldAlert } from "lucide-react";
import { db } from "@/db";
import { tenants, plans, reservations, spaces } from "@/db/schema";
import { requireSuperadmin } from "@/lib/auth";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { GrowthChart } from "@/components/panel/charts";
import { brl, cn, fmtDate } from "@/lib/utils";

export const metadata = { title: "Visão geral" };

function delta(cur: number, prev: number) {
  if (!prev) return cur ? { text: `+${cur} este mês`, up: true } : { text: "Sem variação", up: null };
  const pct = Math.round(((cur - prev) / prev) * 100);
  return { text: `${pct >= 0 ? "+" : ""}${pct}% vs mês anterior`, up: pct >= 0 };
}

export default async function AdminHome() {
  const me = await requireSuperadmin();
  const k = (
    await db.execute<{
      active: number; total: number; new_month: number; new_prev: number; trial: number; mrr: number;
      spaces_active: number; spaces_total: number; res_month: number; res_prev: number; volume_month: number;
      overdue: number; overdue_amount: number; past_due: number; suspended: number;
    }>(sql`
      SELECT
        (SELECT count(*) FROM tenants WHERE status = 'active')::int AS active,
        (SELECT count(*) FROM tenants)::int AS total,
        (SELECT count(*) FROM tenants WHERE created_at >= date_trunc('month', now()))::int AS new_month,
        (SELECT count(*) FROM tenants WHERE created_at >= date_trunc('month', now()) - interval '1 month' AND created_at < date_trunc('month', now()))::int AS new_prev,
        (SELECT count(*) FROM tenants WHERE status = 'active' AND subscription_status = 'trial')::int AS trial,
        COALESCE((SELECT sum(p.price_cents) FROM tenants t JOIN plans p ON p.id = t.plan_id WHERE t.status = 'active' AND t.subscription_status = 'active'), 0)::int AS mrr,
        (SELECT count(*) FROM spaces s JOIN tenants t ON t.id = s.tenant_id WHERE s.status = 'active' AND t.status = 'active')::int AS spaces_active,
        (SELECT count(*) FROM spaces)::int AS spaces_total,
        (SELECT count(*) FROM reservations WHERE status <> 'canceled' AND created_at >= date_trunc('month', now()))::int AS res_month,
        (SELECT count(*) FROM reservations WHERE status <> 'canceled' AND created_at >= date_trunc('month', now()) - interval '1 month' AND created_at < date_trunc('month', now()))::int AS res_prev,
        COALESCE((SELECT sum(amount_cents) FROM payments WHERE status = 'confirmed' AND paid_at >= date_trunc('month', now())), 0)::int AS volume_month,
        (SELECT count(*) FROM subscription_payments WHERE status = 'pending' AND due_date < current_date)::int AS overdue,
        COALESCE((SELECT sum(amount_cents) FROM subscription_payments WHERE status = 'pending' AND due_date < current_date), 0)::int AS overdue_amount,
        (SELECT count(*) FROM tenants WHERE status = 'active' AND subscription_status = 'past_due')::int AS past_due,
        (SELECT count(*) FROM tenants WHERE status = 'suspended')::int AS suspended
    `)
  ).rows[0]!;

  const [growth, trialsEnding, latest, cities, activity] = await Promise.all([
    db.execute<{ ym: string; tenants: number; reservations: number }>(sql`
      WITH m AS (SELECT to_char(d, 'YYYY-MM') AS ym FROM generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') d)
      SELECT m.ym,
        (SELECT count(*) FROM tenants WHERE to_char(created_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM') = m.ym)::int AS tenants,
        (SELECT count(*) FROM reservations WHERE status <> 'canceled' AND to_char(created_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM') = m.ym)::int AS reservations
      FROM m ORDER BY m.ym`),
    db
      .select({ id: tenants.id, name: tenants.name, trialEndsAt: tenants.trialEndsAt })
      .from(tenants)
      .where(sql`${tenants.status} = 'active' AND ${tenants.subscriptionStatus} = 'trial' AND ${tenants.trialEndsAt} < now() + interval '7 days'`)
      .orderBy(tenants.trialEndsAt)
      .limit(5),
    db
      .select({ id: tenants.id, name: tenants.name, email: tenants.email, city: tenants.city, state: tenants.state, createdAt: tenants.createdAt, status: tenants.status, sub: tenants.subscriptionStatus, plan: plans.name, spaces: sql<number>`(SELECT count(*)::int FROM spaces WHERE tenant_id = "tenants"."id")` })
      .from(tenants)
      .leftJoin(plans, eq(plans.id, tenants.planId))
      .orderBy(desc(tenants.createdAt))
      .limit(6),
    db.execute<{ city: string; state: string; n: number }>(sql`
      SELECT s.city, s.state, count(*)::int AS n FROM spaces s JOIN tenants t ON t.id = s.tenant_id
      WHERE s.status = 'active' AND t.status = 'active' GROUP BY s.city, s.state ORDER BY n DESC LIMIT 5`),
    db
      .select({ id: reservations.id, code: reservations.code, status: reservations.status, createdAt: reservations.createdAt, total: reservations.totalCents, tenant: tenants.name, tid: tenants.id, space: spaces.name })
      .from(reservations)
      .innerJoin(tenants, eq(tenants.id, reservations.tenantId))
      .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
      .orderBy(desc(reservations.createdAt))
      .limit(6),
  ]);

  const dT = delta(k.new_month, k.new_prev);
  const dR = delta(k.res_month, k.res_prev);
  const maxCity = Math.max(1, ...cities.rows.map((c) => c.n));
  const alerts = [
    k.overdue > 0 && { icon: Receipt, tone: "bad" as const, title: `${k.overdue} mensalidade(s) vencida(s)`, text: `${brl(k.overdue_amount)} em aberto`, href: "/admin/pagamentos?status=pending" },
    k.past_due > 0 && { icon: AlertTriangle, tone: "warn" as const, title: `${k.past_due} empresa(s) em atraso`, text: "Assinatura marcada como em atraso", href: "/admin/empresas?status=past_due" },
    k.suspended > 0 && { icon: ShieldAlert, tone: "neutral" as const, title: `${k.suspended} empresa(s) suspensa(s)`, text: "Sem acesso ao painel", href: "/admin/empresas?status=suspended" },
  ].filter(Boolean) as { icon: typeof Receipt; tone: "bad" | "warn" | "neutral"; title: string; text: string; href: string }[];
  const today = fmtDate(new Date(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <div className="mb-6">
        <h1 className="font-display text-[28px] font-semibold tracking-tight">Olá, {me.name.split(" ")[0]}!</h1>
        <p className="mt-1 text-[15px] text-muted first-letter:uppercase">{today} · visão geral da plataforma</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Building2} label="Empresas ativas" value={String(k.active)} hint={dT.text} up={dT.up} sub={`${k.trial} em período de teste`} />
        <Kpi icon={CircleDollarSign} label="Receita recorrente (MRR)" value={brl(k.mrr)} sub="Assinaturas ativas pagantes" />
        <Kpi icon={Home} label="Espaços publicados" value={String(k.spaces_active)} sub={`${k.spaces_total} cadastrados no total`} />
        <Kpi icon={CalendarDays} label="Reservas no mês" value={String(k.res_month)} hint={dR.text} up={dR.up} sub={`${brl(k.volume_month)} movimentados pelos proprietários`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="pb-4">
          <CardHeader title="Crescimento" description="Novas empresas e reservas nos últimos 6 meses" />
          <div className="px-3 pt-4">
            {growth.rows.some((g) => g.tenants || g.reservations) ? <GrowthChart data={growth.rows} /> : <EmptyState icon={Building2} title="Sem dados ainda" />}
          </div>
        </Card>
        <Card className="pb-3">
          <CardHeader title="Precisa de atenção" />
          <ul className="mt-3 space-y-2 px-5">
            {alerts.length === 0 && trialsEnding.length === 0 && (
              <li className="rounded-xl bg-ok-bg px-4 py-3 text-sm text-ok">Tudo em dia. Nenhuma pendência na plataforma.</li>
            )}
            {alerts.map((a) => (
              <li key={a.title}>
                <Link href={a.href} className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 transition hover:bg-canvas">
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", a.tone === "bad" ? "bg-bad-bg text-bad" : a.tone === "warn" ? "bg-warn-bg text-warn" : "bg-canvas text-muted")}><a.icon className="size-4.5" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{a.title}</span><span className="block text-xs text-muted">{a.text}</span></span>
                  <ArrowUpRight className="size-4 text-muted" />
                </Link>
              </li>
            ))}
            {trialsEnding.length > 0 && (
              <li className="rounded-xl border border-line px-4 py-3">
                <p className="flex items-center gap-2 text-sm font-medium"><Clock className="size-4 text-brand-600" /> Testes terminando em até 7 dias</p>
                <ul className="mt-2 space-y-1.5">
                  {trialsEnding.map((t) => (
                    <li key={t.id} className="flex justify-between gap-3 text-sm">
                      <Link href={`/admin/empresas/${t.id}`} className="truncate hover:text-brand-600">{t.name}</Link>
                      <span className="shrink-0 text-muted">{t.trialEndsAt ? fmtDate(t.trialEndsAt) : ""}</span>
                    </li>
                  ))}
                </ul>
              </li>
            )}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="pb-2">
          <CardHeader title="Últimas empresas cadastradas" action={<Link href="/admin/empresas" className={buttonClass({ variant: "secondary", size: "sm" })}>Ver todas</Link>} />
          <div className="mt-3 overflow-x-auto px-2">
            {latest.length === 0 ? <EmptyState icon={Building2} title="Nenhuma empresa ainda" description="Proprietários que se cadastrarem aparecem aqui." /> : (
              <table className="table-base min-w-[620px]">
                <thead><tr><th>Empresa</th><th>Cidade</th><th>Cadastro</th><th className="text-right">Espaços</th><th>Situação</th></tr></thead>
                <tbody>
                  {latest.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <Link href={`/admin/empresas/${t.id}`} className="flex items-center gap-3">
                          <Avatar name={t.name} className="size-8 text-xs" />
                          <span><span className="block font-medium hover:text-brand-600">{t.name}</span><span className="text-xs text-muted">{t.plan ?? "Sem plano"}</span></span>
                        </Link>
                      </td>
                      <td>{t.city ? `${t.city}-${t.state}` : "—"}</td>
                      <td>{fmtDate(t.createdAt)}</td>
                      <td className="text-right">{t.spaces}</td>
                      <td>{t.status === "suspended" ? <Badge tone="warn">Suspensa</Badge> : t.sub === "trial" ? <Badge tone="info">Em teste</Badge> : t.sub === "past_due" ? <Badge tone="warn">Em atraso</Badge> : t.sub === "canceled" ? <Badge tone="bad">Cancelada</Badge> : <Badge tone="ok">Ativa</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>
        <Card className="pb-5">
          <CardHeader title="Cidades com mais espaços" />
          <ul className="mt-4 space-y-4 px-5">
            {cities.rows.length === 0 && <li className="py-6 text-center text-sm text-muted">Nenhum espaço publicado ainda.</li>}
            {cities.rows.map((c) => (
              <li key={`${c.city}-${c.state}`}>
                <div className="flex justify-between text-sm"><span className="flex items-center gap-1.5"><MapPin className="size-3.5 text-muted" />{c.city}-{c.state}</span><span className="tabular-nums text-muted">{c.n}</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas"><div className="h-full rounded-full bg-brand-600" style={{ width: `${(c.n / maxCity) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-6 pb-2">
        <CardHeader title="Atividade recente" description="Últimas reservas criadas na plataforma" />
        <div className="mt-3 overflow-x-auto px-2">
          {activity.length === 0 ? <p className="px-3 py-8 text-center text-sm text-muted">Nenhuma reserva ainda.</p> : (
            <table className="table-base min-w-[640px]">
              <thead><tr><th>Reserva</th><th>Espaço</th><th>Empresa</th><th>Criada em</th><th className="text-right">Valor</th><th>Status</th></tr></thead>
              <tbody>
                {activity.map((r) => (
                  <tr key={r.id}>
                    <td className="font-medium">{r.code}</td>
                    <td>{r.space}</td>
                    <td><Link href={`/admin/empresas/${r.tid}`} className="hover:text-brand-600">{r.tenant}</Link></td>
                    <td>{fmtDate(r.createdAt)}</td>
                    <td className="text-right tabular-nums">{brl(r.total)}</td>
                    <td><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </>
  );
}

function Kpi({ icon: Icon, label, value, hint, up, sub }: { icon: typeof Home; label: string; value: string; hint?: string; up?: boolean | null; sub?: string }) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        <span className="grid size-9 place-items-center rounded-lg bg-brand-50 text-brand-600"><Icon className="size-4.5" /></span>
      </div>
      <p className="mt-1 text-[26px] font-semibold tracking-tight tabular-nums">{value}</p>
      {hint && <p className={cn("mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-medium", up === true ? "bg-ok-bg text-ok" : up === false ? "bg-bad-bg text-bad" : "bg-canvas text-muted")}>{hint}</p>}
      {sub && <p className="mt-1.5 text-[13px] text-muted">{sub}</p>}
    </div>
  );
}
