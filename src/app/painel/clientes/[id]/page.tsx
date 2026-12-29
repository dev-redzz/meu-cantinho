import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { CalendarPlus, MessageCircle, Trash2 } from "lucide-react";
import { db } from "@/db";
import { customers, reservations, spaces } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { CustomerButton } from "@/components/panel/customer-form";
import { deleteCustomerAction } from "../actions";
import { brl, fmtDate, whatsappHref } from "@/lib/utils";

export const metadata = { title: "Cliente" };

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireTenant("clientes");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [c] = await db.select().from(customers).where(and(eq(customers.id, id), eq(customers.tenantId, ctx.tenant.id))).limit(1);
  if (!c) notFound();
  const list = await db
    .select({ id: reservations.id, code: reservations.code, startAt: reservations.startAt, endAt: reservations.endAt, status: reservations.status, total: reservations.totalCents, space: spaces.name })
    .from(reservations)
    .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
    .where(and(eq(reservations.customerId, id), eq(reservations.tenantId, ctx.tenant.id)))
    .orderBy(desc(reservations.startAt));
  const wa = whatsappHref(c.phone);
  return (
    <>
      <PageHeader
        title={c.name}
        crumbs={[{ label: "Início", href: "/painel" }, { label: "Clientes", href: "/painel/clientes" }, { label: c.name }]}
        actions={
          <>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "secondary" })}><MessageCircle className="size-4" /> WhatsApp</a>}
            <CustomerButton customer={c} />
            <Link href={`/painel/reservas/nova`} className={buttonClass({})}><CalendarPlus className="size-4" /> Nova reserva</Link>
            {list.length === 0 && <ConfirmAction action={deleteCustomerAction.bind(null, id)} size="md" variant="danger-ghost" icon={<Trash2 className="size-4" />} label="Excluir" title="Excluir cliente?" description="O cadastro será apagado definitivamente." confirmLabel="Excluir" />}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit p-5">
          <dl className="space-y-3 text-sm">
            <div><dt className="text-muted">Telefone</dt><dd className="font-medium">{c.phone ?? "—"}</dd></div>
            <div><dt className="text-muted">E-mail</dt><dd className="font-medium break-all">{c.email ?? "—"}</dd></div>
            <div><dt className="text-muted">CPF / CNPJ</dt><dd className="font-medium">{c.document ?? "—"}</dd></div>
            <div><dt className="text-muted">Cliente desde</dt><dd className="font-medium">{fmtDate(c.createdAt)}</dd></div>
            {c.notes && <div><dt className="text-muted">Observações</dt><dd>{c.notes}</dd></div>}
          </dl>
        </Card>
        <Card className="p-2">
          <h2 className="px-3 pt-3 pb-2 font-semibold">Histórico de reservas</h2>
          {list.length === 0 ? <p className="px-3 py-8 text-center text-sm text-muted">Nenhuma reserva ainda.</p> : (
            <table className="table-base">
              <thead><tr><th>Código</th><th>Espaço</th><th>Período</th><th className="text-right">Valor</th><th>Status</th></tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id}>
                    <td><Link href={`/painel/reservas/${r.id}`} className="font-medium text-brand-600">{r.code}</Link></td>
                    <td>{r.space}</td>
                    <td>{fmtDate(r.startAt)} – {fmtDate(r.endAt)}</td>
                    <td className="text-right tabular-nums">{brl(r.total)}</td>
                    <td><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  );
}
