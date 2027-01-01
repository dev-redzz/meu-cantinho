import "server-only";
import { applyPendingPlans } from "./subscriptions";
import { sendAutoMessage } from "./auto-messages";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { reservations, payments, subscriptionPayments, tenants, mpCharges } from "@/db/schema";
import { findConflict } from "./availability";
import { logEvent, notifyCustomer, paidTotal } from "./reservations";
import { notifyTenant } from "./notify";
import { brl, fmtDate } from "./utils";

/** Depois de um pagamento confirmado: avisa o cliente e confirma a reserva se o sinal foi atingido. */
export async function afterReservationPayment(tenantId: string, reservationId: string, amount: number, userId: string | null) {
  const [r] = await db.select().from(reservations).where(eq(reservations.id, reservationId)).limit(1);
  if (!r) return;
  const paid = await paidTotal(reservationId);
  await notifyCustomer(reservationId, "payment_received", "Pagamento recebido", `Recebemos ${brl(amount)} da reserva ${r.code}. Total pago: ${brl(paid)} de ${brl(r.totalCents)}.`);
  if ((r.status === "requested" || r.status === "awaiting_payment") && paid >= r.depositCents) {
    const conflict = await findConflict(r.spaceId, r.startAt, r.endAt, r.id);
    if (!conflict) {
      await db.update(reservations).set({ status: "confirmed", confirmedAt: new Date() }).where(eq(reservations.id, reservationId));
      await logEvent(reservationId, tenantId, "Reserva confirmada automaticamente após pagamento do sinal", userId);
      await notifyCustomer(reservationId, "confirmed", "Reserva confirmada", `Sua reserva ${r.code} está confirmada.`);
      await sendAutoMessage(reservationId, "confirmacao");
    }
  }
}

/** Marca uma mensalidade como paga e estende a vigência por 1 mês. Idempotente. */
export async function markSubscriptionPaid(subPaymentId: string, method: string, gatewayRef?: string) {
  const [p] = await db.select().from(subscriptionPayments).where(eq(subscriptionPayments.id, subPaymentId)).limit(1);
  if (!p || p.status === "paid") return false;
  const updated = await db
    .update(subscriptionPayments)
    .set({ status: "paid", paidAt: new Date(), method, gateway: gatewayRef ? "mercadopago" : p.gateway, gatewayRef: gatewayRef ?? p.gatewayRef })
    .where(and(eq(subscriptionPayments.id, subPaymentId), eq(subscriptionPayments.status, p.status)))
    .returning({ id: subscriptionPayments.id });
  if (!updated.length) return false;
  const [t] = await db.select({ end: tenants.currentPeriodEnd }).from(tenants).where(eq(tenants.id, p.tenantId)).limit(1);
  const base = t?.end && t.end > new Date() ? t.end : new Date();
  const next = new Date(base);
  next.setMonth(next.getMonth() + 1);
  await applyPendingPlans(p.tenantId);
  await db.update(tenants).set({ subscriptionStatus: "active", currentPeriodEnd: next }).where(eq(tenants.id, p.tenantId));
  await notifyTenant(p.tenantId, { type: "subscription", title: "Mensalidade confirmada", body: `Pagamento de ${brl(p.amountCents)} recebido. Assinatura válida até ${fmtDate(next)}.`, link: "/painel/assinatura" });
  return true;
}

/** Aplica um pagamento aprovado do Mercado Pago a uma cobrança. Idempotente pelo id do pagamento. */
export async function applyApprovedCharge(chargeId: string, mpPaymentId: string, method: "pix" | "cartao") {
  const [c] = await db.select().from(mpCharges).where(eq(mpCharges.id, chargeId)).limit(1);
  if (!c || c.status === "approved") return false;
  const claimed = await db
    .update(mpCharges)
    .set({ status: "approved", paidAt: new Date(), mpPaymentId })
    .where(and(eq(mpCharges.id, chargeId), eq(mpCharges.status, c.status)))
    .returning({ id: mpCharges.id });
  if (!claimed.length) return false;

  if (c.kind === "reservation" && c.reservationId) {
    await db.insert(payments).values({
      tenantId: c.tenantId,
      reservationId: c.reservationId,
      amountCents: c.amountCents,
      method,
      kind: (c.paymentKind as "sinal" | "restante" | "integral") ?? "outro",
      status: "confirmed",
      notes: `Mercado Pago #${mpPaymentId}`,
    });
    const [r] = await db.select({ code: reservations.code }).from(reservations).where(eq(reservations.id, c.reservationId)).limit(1);
    await logEvent(c.reservationId, c.tenantId, `Pagamento de ${brl(c.amountCents)} aprovado no Mercado Pago (${method === "pix" ? "Pix" : "cartão"})`);
    await notifyTenant(c.tenantId, { type: "payment_received", title: "Pagamento recebido pelo Mercado Pago", body: `${r?.code ?? ""} · ${brl(c.amountCents)}`, link: `/painel/reservas/${c.reservationId}` });
    await afterReservationPayment(c.tenantId, c.reservationId, c.amountCents, null);
  }
  if (c.kind === "subscription" && c.subscriptionPaymentId) {
    await markSubscriptionPaid(c.subscriptionPaymentId, method === "pix" ? "Pix (Mercado Pago)" : "Cartão (Mercado Pago)", mpPaymentId);
  }
  return true;
}
