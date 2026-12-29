import Link from "next/link";
import { desc, eq, ilike, or } from "drizzle-orm";
import { Home, ExternalLink } from "lucide-react";
import { db } from "@/db";
import { spaces, tenants } from "@/db/schema";
import { requireSuperadmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { adminToggleSpaceAction } from "../actions";
import { brl, fmtDate, PRICE_KIND_LABEL } from "@/lib/utils";

export const metadata = { title: "Espaços" };

export default async function AdminSpaces({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireSuperadmin();
  const { q } = await searchParams;
  const rows = await db
    .select({ id: spaces.id, name: spaces.name, slug: spaces.slug, city: spaces.city, state: spaces.state, category: spaces.category, status: spaces.status, price: spaces.basePriceCents, kind: spaces.priceKind, createdAt: spaces.createdAt, tenant: tenants.name, tid: tenants.id })
    .from(spaces)
    .innerJoin(tenants, eq(tenants.id, spaces.tenantId))
    .where(q ? or(ilike(spaces.name, `%${q}%`), ilike(spaces.city, `%${q}%`), ilike(tenants.name, `%${q}%`)) : undefined)
    .orderBy(desc(spaces.createdAt))
    .limit(300);
  return (
    <>
      <PageHeader title="Espaços da plataforma" description={`${rows.length} espaço(s)`} crumbs={[{ label: "Administração", href: "/admin" }, { label: "Espaços" }]} />
      <form className="mb-4" role="search"><input name="q" defaultValue={q} placeholder="Buscar por espaço, cidade ou empresa..." className="input max-w-md" /></form>
      <div className="card overflow-x-auto p-2">
        {rows.length === 0 ? <EmptyState icon={Home} title="Nenhum espaço" /> : (
          <table className="table-base min-w-[820px]">
            <thead><tr><th>Espaço</th><th>Empresa</th><th>Cidade</th><th className="text-right">Preço</th><th>Cadastro</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td><span className="block font-medium">{s.name}</span><span className="text-xs text-muted">{s.category}</span></td>
                  <td><Link href={`/admin/empresas/${s.tid}`} className="hover:text-brand-600">{s.tenant}</Link></td>
                  <td>{s.city}-{s.state}</td>
                  <td className="text-right">{brl(s.price)} / {PRICE_KIND_LABEL[s.kind]}</td>
                  <td>{fmtDate(s.createdAt)}</td>
                  <td>{s.status === "active" ? <Badge tone="ok">Ativo</Badge> : <Badge>Inativo</Badge>}</td>
                  <td>
                    <span className="flex justify-end gap-1">
                      {s.status === "active" && <Link href={`/espacos/${s.slug}`} target="_blank" className="rounded-lg p-1.5 text-muted hover:bg-canvas" aria-label="Ver no site"><ExternalLink className="size-4" /></Link>}
                      <ConfirmAction action={adminToggleSpaceAction.bind(null, s.id)} variant="ghost" label={s.status === "active" ? "Retirar" : "Reativar"} title={s.status === "active" ? "Retirar do catálogo?" : "Reativar espaço?"} description={s.status === "active" ? "Use para conteúdo impróprio ou denúncias. O proprietário pode reativar pelo painel." : undefined} confirmLabel={s.status === "active" ? "Retirar" : "Reativar"} confirmVariant={s.status === "active" ? "danger" : "primary"} />
                    </span>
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
