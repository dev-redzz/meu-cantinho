import Link from "next/link";
import { asc, desc, eq, and, type SQL } from "drizzle-orm";
import { Receipt } from "lucide-react";
import { db } from "@/db";
import { subscriptionPayments, tenants, plans } from "@/db/schema";
import { requireSuperadmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { ChargeButton } from "@/components/admin/forms";
import { markChargePaidAction, cancelChargeAction } from "../actions";
import { brl, cn, fmtDate, localDateISO } from "@/lib/utils";

export const metadata = { title: "Pagamentos SaaS" };

export default async function SaasPayments({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireSuperadmin();
  const { status } = await searchParams;
  const conds: SQL[] = [];
  if (status === "pending" || status === "paid" || status === "canceled") conds.push(eq(subscriptionPayments.status, status));
  const [rows, tenantList] = await Promise.all([
    db
      .select({ c: subscriptionPayments, tenant: tenants.name, tid: tenants.id })
      .from(subscriptionPayments)
      .innerJoin(tenants, eq(tenants.id, subscriptionPayments.tenantId))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(subscriptionPayments.dueDate))
      .limit(300),
    db.select({ id: tenants.id, name: tenants.name, price: plans.priceCents }).from(tenants).leftJoin(plans, eq(plans.id, tenants.planId)).orderBy(asc(tenants.name)),
  ]);
  const today = localDateISO();
  return (
    <>
      <PageHeader title="Pagamentos das assinaturas" crumbs={[{ label: "Administração", href: "/admin" }, { label: "Pagamentos SaaS" }]} actions={<ChargeButton tenants={tenantList.map((t) => ({ ...t, price: t.price ?? 0 }))} today={today} />} />
      <div className="mb-4 flex gap-2">
        {[["", "Todas"], ["pending", "Em aberto"], ["paid", "Pagas"], ["canceled", "Canceladas"]].map(([k, l]) => (
          <Link key={k} href={k ? `?status=${k}` : "?"} className={cn("rounded-full border px-3 py-1 text-sm", (status ?? "") === k ? "border-brand-200 bg-brand-50 text-brand-700" : "border-line bg-white text-muted")}>{l}</Link>
        ))}
      </div>
      <div className="card overflow-x-auto p-2">
        {rows.length === 0 ? <EmptyState icon={Receipt} title="Nenhuma cobrança" description="Crie cobranças mensais para as empresas assinantes." /> : (
          <table className="table-base min-w-[720px]">
            <thead><tr><th>Empresa</th><th>Vencimento</th><th className="text-right">Valor</th><th>Situação</th><th>Pago em</th><th /></tr></thead>
            <tbody>
              {rows.map(({ c, tenant, tid }) => (
                <tr key={c.id}>
                  <td><Link href={`/admin/empresas/${tid}`} className="font-medium hover:text-brand-600">{tenant}</Link></td>
                  <td>{fmtDate(c.dueDate)}</td>
                  <td className="text-right">{brl(c.amountCents)}</td>
                  <td>{c.status === "paid" ? <Badge tone="ok">Paga</Badge> : c.status === "pending" ? (c.dueDate < today ? <Badge tone="bad">Vencida</Badge> : <Badge tone="warn">Em aberto</Badge>) : <Badge>Cancelada</Badge>}</td>
                  <td>{c.paidAt ? fmtDate(c.paidAt) : "—"}</td>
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
    </>
  );
}
