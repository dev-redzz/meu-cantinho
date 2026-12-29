"use server";

import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { reservations, payments, customers, files, spaces, type ReservationStatus } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { type ActionState, formObject, zodErrors, isOverlapViolation } from "@/lib/actions";
import { dateSchema, intSchema, moneySchema, optionalText, timeSchema, nameSchema, optionalPhone } from "@/lib/validators";
import { createReservation, logEvent, notifyCustomer, paidTotal } from "@/lib/reservations";
import { findConflict } from "@/lib/availability";
import { quote } from "@/lib/pricing";
import { brl, fmtDate, fromLocal, STATUS_LABEL, toCents } from "@/lib/utils";

const TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  requested: ["awaiting_payment", "confirmed", "canceled"],
  awaiting_payment: ["confirmed", "canceled"],
  confirmed: ["completed", "canceled"],
  completed: [],
  canceled: [],
};

async function ownReservation(tenantId: string, id: string) {
  const [r] = await db.select().from(reservations).where(and(eq(reservations.id, id), eq(reservations.tenantId, tenantId))).limit(1);
  return r;
}

const manualSchema = z.object({
  spaceId: z.string().uuid("Selecione o espaço."),
  customerId: z.string().optional(),
  newName: z.string().optional(),
  newPhone: optionalPhone,
  newEmail: z.string().trim().toLowerCase().email("E-mail inválido.").optional().or(z.literal("")),
  startDate: dateSchema,
  startTime: timeSchema,
  endDate: dateSchema,
  endTime: timeSchema,
  guests: intSchema(1, 100000, "Informe a quantidade de pessoas."),
  priceOption: z.string().default("base"),
  eventType: optionalText(80),
  notes: optionalText(2000),
  status: z.enum(["requested", "awaiting_payment", "confirmed"]),
});

export async function createManualReservationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("reservas");
  const parsed = manualSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;

  let customerId = d.customerId && d.customerId !== "new" ? d.customerId : null;
  if (customerId) {
    const [c] = await db.select({ id: customers.id }).from(customers).where(and(eq(customers.id, customerId), eq(customers.tenantId, ctx.tenant.id))).limit(1);
    if (!c) return { ok: false, error: "Cliente não encontrado.", fieldErrors: { customerId: "Selecione um cliente." } };
  } else {
    const name = nameSchema.safeParse(d.newName ?? "");
    if (!name.success) return { ok: false, error: "Informe o cliente.", fieldErrors: { newName: "Informe o nome do cliente." } };
  }

  // valida disponibilidade antes de criar um cliente novo
  const [space] = await db.select({ id: spaces.id }).from(spaces).where(and(eq(spaces.id, d.spaceId), eq(spaces.tenantId, ctx.tenant.id))).limit(1);
  if (!space) return { ok: false, error: "Espaço não encontrado.", fieldErrors: { spaceId: "Selecione o espaço." } };
  const conflict = await findConflict(d.spaceId, fromLocal(d.startDate, d.startTime), fromLocal(d.endDate, d.endTime));
  if (conflict) return { ok: false, error: "O espaço já está ocupado ou bloqueado nesse período.", fieldErrors: { startDate: "Período indisponível." } };

  if (!customerId) {
    const [c] = await db
      .insert(customers)
      .values({ tenantId: ctx.tenant.id, name: d.newName!.trim(), phone: d.newPhone || null, email: d.newEmail || null })
      .returning({ id: customers.id });
    customerId = c!.id;
  }

  const res = await createReservation({
    tenantId: ctx.tenant.id,
    spaceId: d.spaceId,
    customerId,
    startDate: d.startDate,
    startTime: d.startTime,
    endDate: d.endDate,
    endTime: d.endTime,
    guests: d.guests,
    priceOption: d.priceOption,
    eventType: d.eventType,
    notes: d.notes,
    source: "manual",
    status: d.status,
    actorUserId: ctx.user.id,
  });
  if (!res.ok) return { ok: false, error: res.error, fieldErrors: res.field ? { [res.field]: res.error } : undefined };
  redirect(`/painel/reservas/${res.id}?criada=1`);
}

export async function changeStatusAction(id: string, next: ReservationStatus, fd?: FormData): Promise<ActionState> {
  const ctx = await requireTenant("reservas");
  const r = await ownReservation(ctx.tenant.id, id);
  if (!r) return { ok: false, error: "Reserva não encontrada." };
  if (!TRANSITIONS[r.status].includes(next)) return { ok: false, error: `Não é possível mudar de "${STATUS_LABEL[r.status]}" para "${STATUS_LABEL[next]}".` };
  if (next === "confirmed" || next === "awaiting_payment") {
    const conflict = await findConflict(r.spaceId, r.startAt, r.endAt, r.id);
    if (conflict) return { ok: false, error: "Há outra reserva ou bloqueio nesse período." };
  }
  const reason = fd instanceof FormData ? String(fd.get("reason") ?? "").trim().slice(0, 500) : "";
  await db
    .update(reservations)
    .set({
      status: next,
      confirmedAt: next === "confirmed" ? new Date() : r.confirmedAt,
      canceledAt: next === "canceled" ? new Date() : null,
      cancelReason: next === "canceled" ? reason || r.cancelReason : r.cancelReason,
      cancelRequested: next === "canceled" ? false : r.cancelRequested,
    })
    .where(and(eq(reservations.id, id), eq(reservations.tenantId, ctx.tenant.id)));
  await logEvent(id, ctx.tenant.id, `Status alterado para "${STATUS_LABEL[next]}"${reason ? ` — ${reason}` : ""}`, ctx.user.id);

  const when = fmtDate(r.startAt);
  if (next === "awaiting_payment") {
    await notifyCustomer(id, "payment_pending", "Reserva aprovada — aguardando pagamento", `Pague o sinal de ${brl(r.depositCents)} para garantir a reserva ${r.code}.`, `Meu Cantinho: sua reserva ${r.code} (${when}) foi aprovada. Pague o sinal de ${brl(r.depositCents)} para garantir a data. Detalhes na sua área do cliente.`);
  } else if (next === "confirmed") {
    await notifyCustomer(id, "confirmed", "Reserva confirmada", `Sua reserva ${r.code} para ${when} está confirmada.`, `Meu Cantinho: sua reserva ${r.code} para ${when} está confirmada!`);
  } else if (next === "canceled") {
    await notifyCustomer(id, "canceled", "Reserva cancelada", `A reserva ${r.code} foi cancelada.${reason ? ` Motivo: ${reason}` : ""}`, `Meu Cantinho: a reserva ${r.code} (${when}) foi cancelada.`);
  } else if (next === "completed") {
    await notifyCustomer(id, "completed", "Reserva concluída", `Obrigado por escolher o espaço! Reserva ${r.code} concluída.`);
  }
  return { ok: true, message: `Reserva marcada como "${STATUS_LABEL[next]}".` };
}

const rescheduleSchema = z.object({ startDate: dateSchema, startTime: timeSchema, endDate: dateSchema, endTime: timeSchema, guests: intSchema(1, 100000), notes: optionalText(2000) });

export async function updateReservationAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("reservas");
  const r = await ownReservation(ctx.tenant.id, id);
  if (!r) return { ok: false, error: "Reserva não encontrada." };
  if (r.status === "canceled" || r.status === "completed") return { ok: false, error: "Reservas encerradas não podem ser alteradas." };
  const parsed = rescheduleSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const start = fromLocal(d.startDate, d.startTime);
  const end = fromLocal(d.endDate, d.endTime);
  if (end <= start) return { ok: false, error: "A saída precisa ser depois da entrada.", fieldErrors: { endDate: "Ajuste a saída." } };
  const conflict = await findConflict(r.spaceId, start, end, r.id);
  if (conflict) return { ok: false, error: "Há outra reserva ou bloqueio nesse período.", fieldErrors: { startDate: "Período indisponível." } };
  const [space] = await db.select({ depositPercent: spaces.depositPercent, capacity: spaces.capacity }).from(spaces).where(eq(spaces.id, r.spaceId)).limit(1);
  if (space && d.guests > space.capacity) return { ok: false, error: `Capacidade máxima: ${space.capacity} pessoas.`, fieldErrors: { guests: "Acima da capacidade." } };
  const q = quote(r.priceKind, r.unitPriceCents, start, end, space?.depositPercent ?? 0);
  try {
    await db
      .update(reservations)
      .set({ startAt: start, endAt: end, guests: d.guests, notes: d.notes, quantity: q.quantity, totalCents: q.totalCents, depositCents: q.depositCents })
      .where(and(eq(reservations.id, id), eq(reservations.tenantId, ctx.tenant.id)));
  } catch (e) {
    if (isOverlapViolation(e)) return { ok: false, error: "Há outra reserva nesse período." };
    throw e;
  }
  await logEvent(id, ctx.tenant.id, `Período alterado para ${fmtDate(start)} – ${fmtDate(end)} (${brl(q.totalCents)})`, ctx.user.id);
  return { ok: true, message: "Reserva atualizada." };
}

const paymentSchema = z.object({
  amount: moneySchema,
  method: z.enum(["pix", "dinheiro", "cartao", "transferencia", "outro"]),
  kind: z.enum(["sinal", "restante", "integral", "outro"]),
  paidAt: dateSchema,
  notes: optionalText(300),
});

export async function addPaymentAction(reservationId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("financeiro");
  const r = await ownReservation(ctx.tenant.id, reservationId);
  if (!r) return { ok: false, error: "Reserva não encontrada." };
  if (r.status === "canceled") return { ok: false, error: "Reserva cancelada não recebe pagamentos." };
  const parsed = paymentSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const amount = toCents(parsed.data.amount);
  if (amount <= 0) return { ok: false, error: "Informe um valor maior que zero.", fieldErrors: { amount: "Valor inválido." } };
  await db.insert(payments).values({
    tenantId: ctx.tenant.id,
    reservationId,
    amountCents: amount,
    method: parsed.data.method,
    kind: parsed.data.kind,
    paidAt: fromLocal(parsed.data.paidAt, "12:00"),
    notes: parsed.data.notes,
    status: "confirmed",
  });
  await logEvent(reservationId, ctx.tenant.id, `Pagamento registrado: ${brl(amount)}`, ctx.user.id);
  await afterPaymentConfirmed(ctx.tenant.id, reservationId, amount, ctx.user.id);
  return { ok: true, message: "Pagamento registrado." };
}

async function afterPaymentConfirmed(tenantId: string, reservationId: string, amount: number, userId: string) {
  const [r] = await db.select().from(reservations).where(eq(reservations.id, reservationId)).limit(1);
  if (!r) return;
  const paid = await paidTotal(reservationId);
  await notifyCustomer(reservationId, "payment_received", "Pagamento recebido", `Recebemos ${brl(amount)} da reserva ${r.code}. Total pago: ${brl(paid)} de ${brl(r.totalCents)}.`, `Meu Cantinho: recebemos ${brl(amount)} referente à reserva ${r.code}. Obrigado!`);
  if ((r.status === "requested" || r.status === "awaiting_payment") && paid >= r.depositCents) {
    const conflict = await findConflict(r.spaceId, r.startAt, r.endAt, r.id);
    if (!conflict) {
      await db.update(reservations).set({ status: "confirmed", confirmedAt: new Date() }).where(eq(reservations.id, reservationId));
      await logEvent(reservationId, tenantId, "Reserva confirmada automaticamente após pagamento do sinal", userId);
      await notifyCustomer(reservationId, "confirmed", "Reserva confirmada", `Sua reserva ${r.code} está confirmada.`);
    }
  }
}

export async function reviewPaymentAction(paymentId: string, approve: boolean): Promise<ActionState> {
  const ctx = await requireTenant("financeiro");
  const [p] = await db.select().from(payments).where(and(eq(payments.id, paymentId), eq(payments.tenantId, ctx.tenant.id))).limit(1);
  if (!p) return { ok: false, error: "Pagamento não encontrado." };
  if (p.status !== "pending_review") return { ok: false, error: "Este comprovante já foi analisado." };
  await db.update(payments).set({ status: approve ? "confirmed" : "rejected" }).where(eq(payments.id, paymentId));
  await logEvent(p.reservationId, ctx.tenant.id, approve ? `Comprovante aprovado: ${brl(p.amountCents)}` : `Comprovante recusado: ${brl(p.amountCents)}`, ctx.user.id);
  if (approve) await afterPaymentConfirmed(ctx.tenant.id, p.reservationId, p.amountCents, ctx.user.id);
  else await notifyCustomer(p.reservationId, "payment_rejected", "Comprovante não aprovado", `O comprovante de ${brl(p.amountCents)} não foi aprovado. Fale com o proprietário ou envie outro.`);
  return { ok: true, message: approve ? "Pagamento aprovado." : "Comprovante recusado." };
}

export async function deletePaymentAction(paymentId: string): Promise<ActionState> {
  const ctx = await requireTenant("financeiro");
  const [p] = await db.select().from(payments).where(and(eq(payments.id, paymentId), eq(payments.tenantId, ctx.tenant.id))).limit(1);
  if (!p) return { ok: false, error: "Pagamento não encontrado." };
  await db.delete(payments).where(eq(payments.id, paymentId));
  if (p.receiptFileId) await db.delete(files).where(and(eq(files.id, p.receiptFileId), eq(files.tenantId, ctx.tenant.id)));
  await logEvent(p.reservationId, ctx.tenant.id, `Pagamento de ${brl(p.amountCents)} excluído`, ctx.user.id);
  return { ok: true, message: "Pagamento excluído." };
}

export async function dismissCancelRequestAction(id: string): Promise<ActionState> {
  const ctx = await requireTenant("reservas");
  const r = await ownReservation(ctx.tenant.id, id);
  if (!r) return { ok: false, error: "Reserva não encontrada." };
  await db.update(reservations).set({ cancelRequested: false }).where(eq(reservations.id, id));
  await logEvent(id, ctx.tenant.id, "Pedido de cancelamento recusado", ctx.user.id);
  await notifyCustomer(id, "cancel_denied", "Pedido de cancelamento recusado", `O proprietário manteve a reserva ${r.code}. Fale com ele para combinar.`);
  return { ok: true, message: "Pedido de cancelamento recusado. A reserva continua ativa." };
}
