import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { Trash2, UserCog } from "lucide-react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireTenant, requireFeature } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { AddStaffButton, EditPermsButton } from "@/components/panel/staff-forms";
import { toggleStaffAction, removeStaffAction } from "./actions";
import { fmtDateTime } from "@/lib/utils";

export const metadata = { title: "Equipe" };

export default async function TeamPage() {
  const ctx = await requireTenant();
  if (ctx.user.role !== "owner") redirect("/painel");
  await requireFeature(ctx, "staff");
  const staff = await db.select().from(users).where(and(eq(users.tenantId, ctx.tenant.id), eq(users.role, "staff"))).orderBy(asc(users.name));
  const max = ctx.plan?.maxStaff ?? 0;
  return (
    <>
      <PageHeader title="Equipe" description={`${staff.length} de ${max} pessoas`} crumbs={[{ label: "Início", href: "/painel" }, { label: "Equipe" }]} actions={<AddStaffButton disabled={staff.length >= max ? "Limite do plano atingido" : undefined} />} />
      <div className="card overflow-x-auto p-2">
        {staff.length === 0 ? (
          <EmptyState icon={UserCog} title="Ninguém na equipe ainda" description="Adicione funcionários e escolha o que cada um pode ver e fazer no painel." />
        ) : (
          <table className="table-base min-w-[640px]">
            <thead><tr><th>Pessoa</th><th>Acessos</th><th>Último acesso</th><th>Situação</th><th /></tr></thead>
            <tbody>
              {staff.map((s) => (
                <tr key={s.id}>
                  <td><span className="flex items-center gap-3"><Avatar name={s.name} className="size-8 text-xs" /><span><span className="block font-medium">{s.name}</span><span className="text-xs text-muted">{s.email}</span></span></span></td>
                  <td className="text-sm text-muted">{Object.entries(s.permissions ?? {}).filter(([, v]) => v).map(([k]) => k).join(", ") || "Somente dashboard"}</td>
                  <td>{s.lastLoginAt ? fmtDateTime(s.lastLoginAt) : "Nunca"}</td>
                  <td>{s.active ? <Badge tone="ok">Ativo</Badge> : <Badge tone="neutral">Desativado</Badge>}</td>
                  <td>
                    <div className="flex justify-end gap-1.5">
                      <EditPermsButton userId={s.id} value={s.permissions} />
                      <ConfirmAction action={toggleStaffAction.bind(null, s.id)} label={s.active ? "Desativar" : "Reativar"} title={s.active ? "Desativar acesso?" : "Reativar acesso?"} description={s.active ? "A pessoa é desconectada e não consegue mais entrar." : "A pessoa volta a acessar o painel."} confirmLabel={s.active ? "Desativar" : "Reativar"} confirmVariant={s.active ? "danger" : "primary"} />
                      <ConfirmAction action={removeStaffAction.bind(null, s.id)} variant="ghost" icon={<Trash2 className="size-4" />} label="" title="Remover da equipe?" description="O usuário é apagado. O histórico de ações continua registrado sem o nome." confirmLabel="Remover" />
                    </div>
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
