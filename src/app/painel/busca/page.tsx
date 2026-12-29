import Link from "next/link";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { Search } from "lucide-react";
import { db } from "@/db";
import { reservations, customers, spaces } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { brl, fmtDate } from "@/lib/utils";

export const metadata = { title: "Busca" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const ctx = await requireTenant();
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const [res, custs, sps] = q
    ? await Promise.all([
        db
          .select({ id: reservations.id, code: reservations.code, status: reservations.status, startAt: reservations.startAt, total: reservations.totalCents, customer: customers.name, space: spaces.name })
          .from(reservations)
          .innerJoin(customers, eq(customers.id, reservations.customerId))
          .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
          .where(and(eq(reservations.tenantId, ctx.tenant.id), or(ilike(reservations.code, like), ilike(customers.name, like), ilike(spaces.name, like))))
          .orderBy(desc(reservations.startAt))
          .limit(20),
        db.select({ id: customers.id, name: customers.name, phone: customers.phone }).from(customers).where(and(eq(customers.tenantId, ctx.tenant.id), or(ilike(customers.name, like), ilike(customers.email, like), ilike(customers.phone, like)))).limit(10),
        db.select({ id: spaces.id, name: spaces.name, city: spaces.city }).from(spaces).where(and(eq(spaces.tenantId, ctx.tenant.id), or(ilike(spaces.name, like), ilike(spaces.city, like)))).limit(10),
      ])
    : [[], [], []];
  const empty = !res.length && !custs.length && !sps.length;
  return (
    <>
      <PageHeader title={q ? `Resultados para “${q}”` : "Busca"} crumbs={[{ label: "Início", href: "/painel" }, { label: "Busca" }]} />
      {empty ? (
        <div className="card"><EmptyState icon={Search} title={q ? "Nada encontrado" : "Digite algo na busca"} description="Busque por código da reserva, nome do cliente ou do espaço." /></div>
      ) : (
        <div className="space-y-6">
          {res.length > 0 && (
            <div className="card p-2">
              <h2 className="px-3 pt-3 pb-2 font-semibold">Reservas</h2>
              <table className="table-base"><tbody>
                {res.map((r) => (
                  <tr key={r.id}><td><Link href={`/painel/reservas/${r.id}`} className="font-medium text-brand-600">{r.code}</Link></td><td>{r.customer}</td><td>{r.space}</td><td>{fmtDate(r.startAt)}</td><td className="text-right">{brl(r.total)}</td><td><StatusBadge status={r.status} /></td></tr>
                ))}
              </tbody></table>
            </div>
          )}
          {custs.length > 0 && (
            <div className="card p-5">
              <h2 className="mb-3 font-semibold">Clientes</h2>
              <ul className="divide-y divide-line">{custs.map((c) => <li key={c.id} className="py-2"><Link href={`/painel/clientes/${c.id}`} className="font-medium hover:text-brand-600">{c.name}</Link> <span className="text-sm text-muted">{c.phone}</span></li>)}</ul>
            </div>
          )}
          {sps.length > 0 && (
            <div className="card p-5">
              <h2 className="mb-3 font-semibold">Espaços</h2>
              <ul className="divide-y divide-line">{sps.map((s) => <li key={s.id} className="py-2"><Link href={`/painel/espacos/${s.id}`} className="font-medium hover:text-brand-600">{s.name}</Link> <span className="text-sm text-muted">{s.city}</span></li>)}</ul>
            </div>
          )}
        </div>
      )}
    </>
  );
}
