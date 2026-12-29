import Link from "next/link";
import { desc, eq, ilike, or, and, sql, type SQL } from "drizzle-orm";
import { Building2 } from "lucide-react";
import { db } from "@/db";
import { tenants, plans } from "@/db/schema";
import { requireSuperadmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { brl, cn, fmtDate } from "@/lib/utils";

export const metadata = { title: "Empresas" };

export default async function Companies({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  await requireSuperadmin();
  const { q, status } = await searchParams;
  const conds: SQL[] = [];
  if (q) conds.push(or(ilike(tenants.name, `%${q}%`), ilike(tenants.email, `%${q}%`), ilike(tenants.city, `%${q}%`))!);
  if (status === "suspended") conds.push(eq(tenants.status, "suspended"));
  if (status === "trial" || status === "past_due" || status === "active") conds.push(and(eq(tenants.status, "active"), eq(tenants.subscriptionStatus, status))!);
  const rows = await db
    .select({
      id: tenants.id, name: tenants.name, email: tenants.email, city: tenants.city, state: tenants.state, createdAt: tenants.createdAt, status: tenants.status, sub: tenants.subscriptionStatus, plan: plans.name, price: plans.priceCents,
      spaces: sql<number>`(SELECT count(*)::int FROM spaces WHERE tenant_id = "tenants"."id")`,
      reservations: sql<number>`(SELECT count(*)::int FROM reservations WHERE tenant_id = "tenants"."id" AND status <> 'canceled')`,
      owner: sql<string>`(SELECT name FROM users WHERE tenant_id = "tenants"."id" AND role = 'owner' LIMIT 1)`,
    })
    .from(tenants)
    .leftJoin(plans, eq(plans.id, tenants.planId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(tenants.createdAt))
    .limit(300);
  const filters = [["", "Todas"], ["active", "Ativas"], ["trial", "Em teste"], ["past_due", "Em atraso"], ["suspended", "Suspensas"]];
  return (
    <>
      <PageHeader title="Empresas e proprietários" description={`${rows.length} resultado(s)`} crumbs={[{ label: "Administração", href: "/admin" }, { label: "Empresas" }]} />
      <form className="mb-4" role="search"><input name="q" defaultValue={q} placeholder="Buscar por nome, e-mail ou cidade..." className="input max-w-md" /></form>
      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map(([k, l]) => <Link key={k} href={`/admin/empresas?${new URLSearchParams({ ...(q && { q }), ...(k && { status: k }) })}`} className={cn("rounded-full border px-3 py-1 text-sm", (status ?? "") === k ? "border-brand-200 bg-brand-50 text-brand-700" : "border-line bg-white text-muted")}>{l}</Link>)}
      </div>
      <div className="card overflow-x-auto p-2">
        {rows.length === 0 ? <EmptyState icon={Building2} title="Nenhuma empresa encontrada" /> : (
          <table className="table-base min-w-[900px]">
            <thead><tr><th>Empresa</th><th>Cidade</th><th>Cadastro</th><th className="text-right">Espaços</th><th className="text-right">Reservas</th><th>Plano</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td><span className="block font-medium">{t.name}</span><span className="text-xs text-muted">{t.owner} · {t.email}</span></td>
                  <td>{t.city ? `${t.city}-${t.state}` : "—"}</td>
                  <td>{fmtDate(t.createdAt)}</td>
                  <td className="text-right">{t.spaces}</td>
                  <td className="text-right">{t.reservations}</td>
                  <td>{t.plan ?? "—"} <span className="text-xs text-muted">{brl(t.price ?? 0)}</span></td>
                  <td>{t.status === "suspended" ? <Badge tone="warn">Suspensa</Badge> : t.sub === "trial" ? <Badge tone="info">Em teste</Badge> : t.sub === "past_due" ? <Badge tone="warn">Em atraso</Badge> : t.sub === "canceled" ? <Badge tone="bad">Cancelada</Badge> : <Badge tone="ok">Ativa</Badge>}</td>
                  <td className="text-right"><Link href={`/admin/empresas/${t.id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>Gerenciar</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
