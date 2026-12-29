import Link from "next/link";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { Users } from "lucide-react";
import { db } from "@/db";
import { customers } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { ExportButton } from "@/components/panel/export-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { CustomerButton } from "@/components/panel/customer-form";
import { brl, fmtDate } from "@/lib/utils";

export const metadata = { title: "Clientes" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const ctx = await requireTenant("clientes");
  const { q } = await searchParams;
  const conds = [eq(customers.tenantId, ctx.tenant.id)];
  if (q) conds.push(or(ilike(customers.name, `%${q}%`), ilike(customers.email, `%${q}%`), ilike(customers.phone, `%${q.replace(/\D/g, "") || q}%`))!);
  const rows = await db
    .select({
      id: customers.id, name: customers.name, phone: customers.phone, email: customers.email, userId: customers.userId, createdAt: customers.createdAt,
      reservations: sql<number>`(SELECT count(*)::int FROM reservations r WHERE r.customer_id = "customers"."id" AND r.status <> 'canceled')`,
      spent: sql<number>`COALESCE((SELECT sum(p.amount_cents)::int FROM payments p JOIN reservations r ON r.id = p.reservation_id WHERE r.customer_id = "customers"."id" AND p.status = 'confirmed'), 0)`,
      last: sql<Date | null>`(SELECT max(start_at) FROM reservations r WHERE r.customer_id = "customers"."id")`,
    })
    .from(customers)
    .where(and(...conds))
    .orderBy(desc(customers.createdAt))
    .limit(300);
  return (
    <>
      <PageHeader title="Clientes" description="Quem já reservou ou foi cadastrado por você" crumbs={[{ label: "Início", href: "/painel" }, { label: "Clientes" }]} actions={<><ExportButton tipo="clientes" enabled={ctx.features.advancedReports} /><CustomerButton /></>} />
      <form className="mb-4" role="search"><input name="q" defaultValue={q} placeholder="Buscar por nome, e-mail ou telefone..." className="input max-w-md" /></form>
      <div className="card overflow-x-auto p-2">
        {rows.length === 0 ? (
          <EmptyState icon={Users} title={q ? "Nenhum cliente encontrado" : "Nenhum cliente ainda"} description={q ? "Tente outro termo." : "Clientes entram aqui automaticamente quando solicitam reservas pelo site, ou você pode cadastrá-los."} />
        ) : (
          <table className="table-base min-w-[720px]">
            <thead><tr><th>Cliente</th><th>Contato</th><th className="text-right">Reservas</th><th className="text-right">Total pago</th><th>Última reserva</th><th /></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td><span className="flex items-center gap-3"><Avatar name={c.name} className="size-8 text-xs" /><span><span className="block font-medium">{c.name}</span>{c.userId && <Badge tone="info">Conta no site</Badge>}</span></span></td>
                  <td className="text-muted"><span className="block">{c.phone ?? "—"}</span><span className="block text-xs">{c.email}</span></td>
                  <td className="text-right">{c.reservations}</td>
                  <td className="text-right tabular-nums">{brl(c.spent)}</td>
                  <td>{c.last ? fmtDate(c.last) : "—"}</td>
                  <td className="text-right"><Link href={`/painel/clientes/${c.id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>Ver</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
