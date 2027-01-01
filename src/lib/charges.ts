import "server-only";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { mpCharges, reservations, customers, tenants, spaces, subscriptionPayments, plans } from "@/db/schema";
import { decrypt } from "./crypto";
import { MpError, appUrl, mpCreatePix, mpCreatePreference, mpGetPayment, mpSearchByReference, platformMpToken, webhookUrl, type MpPayment } from "./mercadopago";
import { applyApprovedCharge } from "./payments-apply";
import { paidTotal } from "./reservations";
import { localDateISO } from "./utils";

export type ChargeView = { id: string; status: string; amountCents: number; qrCode: string | null; qrBase64: string | null; checkoutUrl: string | null; expiresAt: string | null };

const view = (c: typeof mpCharges.$inferSelect): ChargeView => ({
  id: c.id,
  status: c.status,
  amountCents: c.amountCents,
  qrCode: c.qrCode,
  qrBase64: c.qrBase64,
  checkoutUrl: c.checkoutUrl,
  expiresAt: c.expiresAt?.toISOString() ?? null,
});

export async function tenantMpToken(tenantId: string) {
  const [t] = await db.select({ token: tenants.mpAccessToken }).from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  return decrypt(t?.token);
}

function friendly(e: unknown) {
  if (e instanceof MpError) {
    if (e.status === 401 || e.status === 403) return "As credenciais do Mercado Pago foram recusadas. Verifique o token configurado.";
    return `Mercado Pago: ${e.message}`;
  }
  return "Não foi possível falar com o Mercado Pago agora. Tente novamente em instantes.";
}

async function createGatewayCharge(opts: {
  token: string;
  scope: string;
  charge: typeof mpCharges.$inferSelect;
  method: "pix" | "checkout";
  description: string;
  payerEmail: string;
  backUrl: string;
}): Promise<{ ok: true; charge: ChargeView } | { ok: false; error: string }> {
  const ref = `chg:${opts.charge.id}`;
  try {
    if (opts.method === "pix") {
      const { pay, expires } = await mpCreatePix(opts.token, { amountCents: opts.charge.amountCents, description: opts.description, payerEmail: opts.payerEmail, externalReference: ref, notificationUrl: webhookUrl(opts.scope), expiresMinutes: 60 });
      const td = pay.point_of_interaction?.transaction_data;
      const [c] = await db
        .update(mpCharges)
        .set({ mpPaymentId: String(pay.id), qrCode: td?.qr_code ?? null, qrBase64: td?.qr_code_base64 ?? null, expiresAt: expires, checkoutUrl: td?.ticket_url ?? null })
        .where(eq(mpCharges.id, opts.charge.id))
        .returning();
      return { ok: true, charge: view(c!) };
    }
    const pref = await mpCreatePreference(opts.token, { amountCents: opts.charge.amountCents, title: opts.description, payerEmail: opts.payerEmail, externalReference: ref, notificationUrl: webhookUrl(opts.scope), backUrl: opts.backUrl });
    const [c] = await db.update(mpCharges).set({ mpPreferenceId: pref.id, checkoutUrl: pref.init_point }).where(eq(mpCharges.id, opts.charge.id)).returning();
    return { ok: true, charge: view(c!) };
  } catch (e) {
    console.error("Mercado Pago: falha ao criar cobrança", e);
    await db.update(mpCharges).set({ status: "error" }).where(eq(mpCharges.id, opts.charge.id));
    return { ok: false, error: friendly(e) };
  }
}

/** Cliente paga sinal ou saldo de uma reserva pelo Mercado Pago do proprietário. */
export async function createReservationCharge(userId: string, userEmail: string, reservationId: string, which: "sinal" | "restante", method: "pix" | "checkout") {
  const [row] = await db
    .select({ r: reservations, space: spaces.name })
    .from(reservations)
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
    .where(and(eq(reservations.id, reservationId), eq(customers.userId, userId)))
    .limit(1);
  if (!row) return { ok: false as const, error: "Reserva não encontrada." };
  const r = row.r;
  if (!["awaiting_payment", "confirmed"].includes(r.status)) return { ok: false as const, error: "Esta reserva ainda não está liberada para pagamento." };
  const token = await tenantMpToken(r.tenantId);
  if (!token) return { ok: false as const, error: "O proprietário ainda não ativou pagamentos pelo Mercado Pago." };
  const paid = await paidTotal(r.id);
  const amount = which === "sinal" ? r.depositCents - paid : r.totalCents - paid;
  if (amount <= 0) return { ok: false as const, error: which === "sinal" ? "O sinal já foi pago." : "Esta reserva já está quitada." };
  const kind = which === "sinal" ? (paid === 0 && r.depositCents >= r.totalCents ? "integral" : "sinal") : paid === 0 ? "integral" : "restante";

  if (method === "pix") {
    const [existing] = await db
      .select()
      .from(mpCharges)
      .where(and(eq(mpCharges.reservationId, r.id), eq(mpCharges.status, "pending"), eq(mpCharges.method, "pix"), eq(mpCharges.amountCents, amount), gt(mpCharges.expiresAt, new Date(Date.now() + 5 * 60_000))))
      .orderBy(desc(mpCharges.createdAt))
      .limit(1);
    if (existing?.qrCode) return { ok: true as const, charge: view(existing) };
  }
  const [charge] = await db.insert(mpCharges).values({ tenantId: r.tenantId, kind: "reservation", method, reservationId: r.id, paymentKind: kind, amountCents: amount }).returning();
  return createGatewayCharge({
    token,
    scope: `tenant:${r.tenantId}`,
    charge: charge!,
    method,
    description: `Reserva ${r.code} - ${row.space}`,
    payerEmail: userEmail,
    backUrl: `${appUrl()}/minha-conta/reservas/${r.id}?pagamento=retorno`,
  });
}

/** Proprietário paga a mensalidade pelo Mercado Pago da plataforma. Cria a cobrança do mês se não houver. */
export async function createSubscriptionCharge(tenantId: string, ownerEmail: string, method: "pix" | "checkout") {
  const token = platformMpToken();
  if (!token) return { ok: false as const, error: "O pagamento online das mensalidades ainda não foi ativado pela plataforma." };
  const [t] = await db.select({ t: tenants, plan: plans }).from(tenants).leftJoin(plans, eq(plans.id, sql`COALESCE(${tenants.pendingPlanId}, ${tenants.planId})`)).where(eq(tenants.id, tenantId)).limit(1);
  if (!t?.plan) return { ok: false as const, error: "Escolha um plano antes de pagar." };
  let [sub] = await db
    .select()
    .from(subscriptionPayments)
    .where(and(eq(subscriptionPayments.tenantId, tenantId), eq(subscriptionPayments.status, "pending")))
    .orderBy(subscriptionPayments.dueDate)
    .limit(1);
  if (!sub) {
    [sub] = await db.insert(subscriptionPayments).values({ tenantId, planId: t.plan.id, amountCents: t.plan.priceCents, dueDate: localDateISO(), status: "pending", gateway: "mercadopago" }).returning();
  }
  if (method === "pix") {
    const [existing] = await db
      .select()
      .from(mpCharges)
      .where(and(eq(mpCharges.subscriptionPaymentId, sub!.id), eq(mpCharges.amountCents, sub!.amountCents), eq(mpCharges.status, "pending"), eq(mpCharges.method, "pix"), gt(mpCharges.expiresAt, new Date(Date.now() + 5 * 60_000))))
      .orderBy(desc(mpCharges.createdAt))
      .limit(1);
    if (existing?.qrCode) return { ok: true as const, charge: view(existing) };
  }
  const [charge] = await db.insert(mpCharges).values({ tenantId, kind: "subscription", method, subscriptionPaymentId: sub!.id, amountCents: sub!.amountCents }).returning();
  return createGatewayCharge({
    token,
    scope: "platform",
    charge: charge!,
    method,
    description: `Meu Cantinho - Plano ${t.plan.name} - ${t.t.name}`,
    payerEmail: ownerEmail,
    backUrl: `${appUrl()}/painel/assinatura?pagamento=retorno`,
  });
}

const methodOf = (p: MpPayment): "pix" | "cartao" => (p.payment_method_id === "pix" || p.payment_type_id === "bank_transfer" ? "pix" : "cartao");

/** Confere no Mercado Pago o pagamento de uma cobrança e aplica se aprovado. */
export async function processPayment(charge: typeof mpCharges.$inferSelect, payment: MpPayment) {
  if (payment.external_reference !== `chg:${charge.id}`) return charge.status;
  if (Math.round(payment.transaction_amount * 100) < charge.amountCents) return charge.status;
  if (payment.status === "approved") {
    await applyApprovedCharge(charge.id, String(payment.id), methodOf(payment));
    return "approved";
  }
  if (["rejected", "cancelled", "refunded", "charged_back"].includes(payment.status) && charge.method === "pix") {
    await db.update(mpCharges).set({ status: payment.status === "cancelled" ? "expired" : payment.status }).where(and(eq(mpCharges.id, charge.id), eq(mpCharges.status, "pending")));
    return payment.status === "cancelled" ? "expired" : payment.status;
  }
  return charge.status;
}

export async function tokenForCharge(charge: typeof mpCharges.$inferSelect) {
  return charge.kind === "subscription" ? platformMpToken() : await tenantMpToken(charge.tenantId);
}

/** Sincroniza uma cobrança pendente consultando o Mercado Pago (usado quando o webhook não chega). */
export async function syncCharge(chargeId: string) {
  const [c] = await db.select().from(mpCharges).where(eq(mpCharges.id, chargeId)).limit(1);
  if (!c) return null;
  if (c.status !== "pending") return c.status;
  if (c.method === "pix" && c.expiresAt && c.expiresAt < new Date()) {
    await db.update(mpCharges).set({ status: "expired" }).where(and(eq(mpCharges.id, c.id), eq(mpCharges.status, "pending")));
    return "expired";
  }
  const token = await tokenForCharge(c);
  if (!token) return c.status;
  try {
    if (c.mpPaymentId) return await processPayment(c, await mpGetPayment(token, c.mpPaymentId));
    const found = await mpSearchByReference(token, `chg:${c.id}`);
    const approved = found.find((p) => p.status === "approved") ?? found[0];
    if (approved) return await processPayment(c, approved);
  } catch {
    /* mantém pendente; nova tentativa no próximo ciclo */
  }
  return c.status;
}

/** Ao voltar do checkout, confere cobranças pendentes recentes (caso o webhook ainda não tenha chegado). */
export async function syncRecentPending(where: { reservationId?: string; tenantId?: string; kind?: "reservation" | "subscription" }) {
  const conds = [eq(mpCharges.status, "pending"), gt(mpCharges.createdAt, new Date(Date.now() - 2 * 86400_000))];
  if (where.reservationId) conds.push(eq(mpCharges.reservationId, where.reservationId));
  if (where.tenantId) conds.push(eq(mpCharges.tenantId, where.tenantId));
  if (where.kind) conds.push(eq(mpCharges.kind, where.kind));
  const list = await db.select({ id: mpCharges.id }).from(mpCharges).where(and(...conds)).limit(5);
  for (const c of list) await syncCharge(c.id);
}
