import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq, sql } from "drizzle-orm";
import { Ban, CheckCircle2, ExternalLink } from "lucide-react";
import { db } from "@/db";
import { tenants, plans, users, spaces, subscriptionPayments } from "@/db/schema";
import { requireSuperadmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { SubscriptionForm, ChargeButton } from "@/components/admin/forms";
import { setTenantStatusAction, markChargePaidAction, cancelChargeAction } from "../../actions";
import { brl, fmtDate, fmtDateTime, localDateISO } from "@/lib/utils";

export const metadata = { title: "Empresa" };

export default async function CompanyDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireSuperadmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [row] = await db.select({ t: tenants, plan: plans }).from(tenants).leftJoin(plans, eq(plans.id, tenants.planId)).where(eq(tenants.id, id)).limit(1);
  if (!row) notFound();
  const t = row.t;
  const [members, spaceList, charges, planList, stats] = await Promise.all([
    db.select().from(users).where(eq(users.tenantId, id)).orderBy(asc(users.role)),
    db.select({ id: spaces.id, name: spaces.name, slug: spaces.slug, status: spaces.status, city: spaces.city }).from(spaces).where(eq(spaces.tenantId, id)).orderBy(asc(spaces.name)),
    db.select().from(subscriptionPayments).where(eq(subscriptionPayments.tenantId, id)).orderBy(desc(subscriptionPayments.dueDate)),
    db.select({ id: plans.id, name: plans.name }).from(plans).orderBy(asc(plans.sortOrder)),
    db.execute<{ reservations: number; customers: number; volume: number }>(sql`SELECT
      (SELECT count(*) FROM reservations WHERE tenant_id = ${id} AND status <> 'canceled')::int AS reservations,
      (SELECT count(*) FROM customers WHERE tenant_id = ${id})::int AS customers,
      COALESCE((SELECT sum(amount_cents) FROM payments WHERE tenant_id = ${id} AND status = 'confirmed'), 0)::int AS volume`),
  ]);
  const s = stats.rows[0]!;
  return (
    <>
      <PageHeader
        title={t.name}
        description={<span className="inline-flex items-center gap-2">{t.email} · desde {fmtDate(t.createdAt)} {t.status === "suspended" ? <Badge tone="warn">Suspensa</Badge> : <Badge tone="ok">Ativa</Badge>}</span>}
        crumbs={[{ label: "Administração", href: "/admin" }, { label: "Empresas", href: "/admin/empresas" }, { label: t.name }]}
        actions={
          <>
            <ChargeButton tenants={[{ id: t.id, name: t.name, price: row.plan?.priceCents ?? 0 }]} defaultTenant={t.id} today={localDateISO()} />
            {t.status === "active" ? (
              <ConfirmAction action={setTenantStatusAction.bind(null, t.id, "suspended")} size="md" variant="danger-ghost" icon={<Ban className="size-4" />} label="Suspender" title="Suspender esta conta?" description="O proprietário e a equipe perdem o acesso ao painel e os espaços saem do catálogo. Os dados são mantidos." confirmLabel="Suspender conta" />
            ) : (
              <ConfirmAction action={setTenantStatusAction.bind(null, t.id, "active")} size="md" variant="primary" icon={<CheckCircle2 className="size-4" />} label="Reativar" title="Reativar esta conta?" confirmLabel="Reativar" confirmVariant="primary" />
            )}
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-4">
        {[["Espaços", spaceList.length], ["Reservas", s.reservations], ["Clientes", s.customers], ["Volume recebido", brl(s.volume)]].map(([k, v]) => (
          <div key={k as string} className="card p-4"><p className="text-sm text-muted">{k}</p><p className="mt-1 text-xl font-semibold">{v}</p></div>
        ))}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card className="pb-5">
          <CardHeader title="Assinatura" description={`Plano atual: ${row.plan?.name ?? "—"} · ${brl(row.plan?.priceCents ?? 0)}/mês`} />
          <div className="px-5 pt-5">
            <SubscriptionForm tenantId={t.id} plans={planList} values={{ planId: t.planId, status: t.subscriptionStatus, trialEndsAt: t.trialEndsAt ? localDateISO(t.trialEndsAt) : "", currentPeriodEnd: t.currentPeriodEnd ? localDateISO(t.currentPeriodEnd) : "" }} />
          </div>
        </Card>
        <Card className="pb-3">
          <CardHeader title="Usuários" />
          <ul className="mt-3 divide-y divide-line px-5">
            {members.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span><span className="block font-medium">{m.name}</span><span className="text-xs text-muted">{m.email}</span></span>
                <span className="text-right"><Badge tone={m.role === "owner" ? "navy" : "neutral"}>{m.role === "owner" ? "Proprietário" : "Equipe"}</Badge><span className="mt-0.5 block text-xs text-muted">{m.lastLoginAt ? `Último acesso ${fmtDateTime(m.lastLoginAt)}` : "Nunca acessou"}</span></span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="pb-3">
          <CardHeader title="Espaços" />
          <ul className="mt-3 divide-y divide-line px-5">
            {spaceList.length === 0 && <li className="py-6 text-center text-sm text-muted">Nenhum espaço cadastrado.</li>}
            {spaceList.map((sp) => (
              <li key={sp.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>{sp.name} <span className="text-muted">· {sp.city}</span></span>
                <span className="flex items-center gap-2"><Badge tone={sp.status === "active" ? "ok" : "neutral"}>{sp.status === "active" ? "Ativo" : "Inativo"}</Badge>{sp.status === "active" && <Link href={`/espacos/${sp.slug}`} target="_blank" className="text-muted hover:text-ink" aria-label="Ver no site"><ExternalLink className="size-4" /></Link>}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="pb-2">
          <CardHeader title="Cobranças" />
          <div className="mt-3 overflow-x-auto px-2">
            {charges.length === 0 ? <p className="px-3 py-6 text-center text-sm text-muted">Nenhuma cobrança.</p> : (
              <table className="table-base">
                <thead><tr><th>Vencimento</th><th className="text-right">Valor</th><th>Situação</th><th /></tr></thead>
                <tbody>
                  {charges.map((c) => (
                    <tr key={c.id}>
                      <td>{fmtDate(c.dueDate)}</td><td className="text-right">{brl(c.amountCents)}</td>
                      <td>{c.status === "paid" ? <Badge tone="ok">Paga {c.paidAt && fmtDate(c.paidAt)}</Badge> : c.status === "pending" ? <Badge tone="warn">Em aberto</Badge> : <Badge tone="neutral">{c.status === "canceled" ? "Cancelada" : "Falhou"}</Badge>}</td>
                      <td className="text-right">
                        {c.status === "pending" && (
                          <span className="flex justify-end gap-1">
                            <ConfirmAction action={markChargePaidAction.bind(null, c.id)} variant="outline" label="Marcar paga" title="Confirmar pagamento?" description="A assinatura fica ativa por mais um mês." confirmLabel="Confirmar" confirmVariant="primary" withReason reasonLabel="Forma de pagamento (opcional)" />
                            <ConfirmAction action={cancelChargeAction.bind(null, c.id)} variant="ghost" label="Cancelar" title="Cancelar cobrança?" confirmLabel="Cancelar cobrança" />
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
