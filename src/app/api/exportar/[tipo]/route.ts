import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { customers, payments, reservations, spaces } from "@/db/schema";
import { can, getTenantContext } from "@/lib/auth";
import { STATUS_LABEL, fmtDate, fmtTime } from "@/lib/utils";

function csv(rows: (string | number | null | undefined)[][]) {
  const cell = (v: string | number | null | undefined) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
}
const money = (c: number) => (c / 100).toFixed(2).replace(".", ",");

export async function GET(_req: Request, { params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  const ctx = await getTenantContext();
  if (!ctx || ctx.tenant.status === "suspended") return new Response("Não autorizado", { status: 401 });
  if (!ctx.features.advancedReports) return new Response("A exportação em planilha faz parte do plano Empresarial.", { status: 403 });
  const tid = ctx.tenant.id;
  let body: string;
  if (tipo === "reservas") {
    if (!can(ctx, "reservas")) return new Response("Sem permissão", { status: 403 });
    const paid = sql<number>`COALESCE((SELECT SUM(amount_cents) FROM payments WHERE reservation_id = "reservations"."id" AND status = 'confirmed'), 0)::int`;
    void payments;
    const rows = await db
      .select({ code: reservations.code, status: reservations.status, start: reservations.startAt, end: reservations.endAt, guests: reservations.guests, event: reservations.eventType, total: reservations.totalCents, deposit: reservations.depositCents, paid, space: spaces.name, customer: customers.name, phone: customers.phone, email: customers.email, created: reservations.createdAt })
      .from(reservations)
      .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
      .innerJoin(customers, eq(customers.id, reservations.customerId))
      .where(eq(reservations.tenantId, tid))
      .orderBy(desc(reservations.startAt));
    body = csv([
      ["Código", "Situação", "Espaço", "Cliente", "WhatsApp", "E-mail", "Entrada", "Hora", "Saída", "Hora", "Pessoas", "Evento", "Total (R$)", "Sinal (R$)", "Pago (R$)", "Falta (R$)", "Pedido em"],
      ...rows.map((r) => [r.code, STATUS_LABEL[r.status] ?? r.status, r.space, r.customer, r.phone, r.email, fmtDate(r.start), fmtTime(r.start), fmtDate(r.end), fmtTime(r.end), r.guests, r.event, money(r.total), money(r.deposit), money(r.paid), money(Math.max(0, r.total - r.paid)), fmtDate(r.created)]),
    ]);
  } else if (tipo === "clientes") {
    if (!can(ctx, "clientes")) return new Response("Sem permissão", { status: 403 });
    const count = sql<number>`(SELECT COUNT(*) FROM reservations WHERE customer_id = "customers"."id" AND status <> 'canceled')::int`;
    const rows = await db.select({ name: customers.name, phone: customers.phone, email: customers.email, doc: customers.document, notes: customers.notes, count, created: customers.createdAt }).from(customers).where(eq(customers.tenantId, tid)).orderBy(customers.name);
    body = csv([["Nome", "WhatsApp", "E-mail", "CPF/CNPJ", "Reservas", "Observações", "Cliente desde"], ...rows.map((r) => [r.name, r.phone, r.email, r.doc, r.count, r.notes, fmtDate(r.created)])]);
  } else return new Response("Não encontrado", { status: 404 });
  const name = `${tipo}-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
}
