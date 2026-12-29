import Link from "next/link";
import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { Users } from "lucide-react";
import { db } from "@/db";
import { users, tenants } from "@/db/schema";
import { requireSuperadmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { ResetPasswordButton } from "@/components/admin/forms";
import { adminToggleUserAction } from "../actions";
import { cn, fmtDateTime } from "@/lib/utils";

export const metadata = { title: "Usuários" };
const ROLE = { superadmin: "Administrador", owner: "Proprietário", staff: "Equipe", customer: "Cliente" } as const;

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string; papel?: string }> }) {
  const me = await requireSuperadmin();
  const { q, papel } = await searchParams;
  const conds: SQL[] = [];
  if (q) conds.push(or(ilike(users.name, `%${q}%`), ilike(users.email, `%${q}%`))!);
  if (papel && papel in ROLE) conds.push(eq(users.role, papel as keyof typeof ROLE));
  const rows = await db
    .select({ u: users, tenant: tenants.name })
    .from(users)
    .leftJoin(tenants, eq(tenants.id, users.tenantId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(users.createdAt))
    .limit(300);
  return (
    <>
      <PageHeader title="Usuários" description={`${rows.length} resultado(s)`} crumbs={[{ label: "Administração", href: "/admin" }, { label: "Usuários" }]} />
      <form className="mb-4" role="search"><input name="q" defaultValue={q} placeholder="Buscar por nome ou e-mail..." className="input max-w-md" />{papel && <input type="hidden" name="papel" value={papel} />}</form>
      <div className="mb-4 flex flex-wrap gap-2">
        {[["", "Todos"], ...Object.entries(ROLE)].map(([k, l]) => <Link key={k} href={`?${new URLSearchParams({ ...(q && { q }), ...(k && { papel: k }) })}`} className={cn("rounded-full border px-3 py-1 text-sm", (papel ?? "") === k ? "border-brand-200 bg-brand-50 text-brand-700" : "border-line bg-white text-muted")}>{l}</Link>)}
      </div>
      <div className="card overflow-x-auto p-2">
        {rows.length === 0 ? <EmptyState icon={Users} title="Nenhum usuário" /> : (
          <table className="table-base min-w-[820px]">
            <thead><tr><th>Usuário</th><th>Papel</th><th>Empresa</th><th>Último acesso</th><th>Situação</th><th /></tr></thead>
            <tbody>
              {rows.map(({ u, tenant }) => (
                <tr key={u.id}>
                  <td><span className="block font-medium">{u.name}</span><span className="text-xs text-muted">{u.email}</span></td>
                  <td><Badge tone={u.role === "superadmin" ? "navy" : u.role === "customer" ? "neutral" : "info"}>{ROLE[u.role]}</Badge></td>
                  <td>{tenant ?? "—"}</td>
                  <td>{u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : "Nunca"}</td>
                  <td>{u.active ? <Badge tone="ok">Ativo</Badge> : <Badge>Desativado</Badge>}</td>
                  <td>
                    {u.id !== me.id && (
                      <span className="flex justify-end gap-1">
                        <ResetPasswordButton userId={u.id} />
                        <ConfirmAction action={adminToggleUserAction.bind(null, u.id)} variant="ghost" label={u.active ? "Desativar" : "Reativar"} title={u.active ? "Desativar usuário?" : "Reativar usuário?"} description={u.active ? "O usuário é desconectado e não consegue mais entrar." : undefined} confirmLabel={u.active ? "Desativar" : "Reativar"} confirmVariant={u.active ? "danger" : "primary"} />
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
