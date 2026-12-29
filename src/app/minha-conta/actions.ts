"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { reservations, customers, payments, files, users } from "@/db/schema";
import { requireCustomer } from "@/lib/auth";
import { type ActionState, formObject, zodErrors } from "@/lib/actions";
import { moneySchema, nameSchema, optionalPhone } from "@/lib/validators";
import { processReceipt } from "@/lib/files";
import { logEvent } from "@/lib/reservations";
import { notifyTenant, sendWhatsApp } from "@/lib/notify";
import { rateLimit } from "@/lib/rate-limit";
import { brl, onlyDigits, toCents } from "@/lib/utils";
import { tenants } from "@/db/schema";

async function myReservation(userId: string, id: string) {
  const [r] = await db
    .select({ r: reservations })
    .from(reservations)
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .where(and(eq(reservations.id, id), eq(customers.userId, userId)))
    .limit(1);
  return r?.r;
}

export async function uploadReceiptAction(reservationId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireCustomer();
  const r = await myReservation(user.id, reservationId);
  if (!r) return { ok: false, error: "Reserva não encontrada." };
  if (r.status === "canceled" || r.status === "completed") return { ok: false, error: "Esta reserva não aceita novos comprovantes." };
  if (!(await rateLimit(`receipt:${user.id}`, 10, 3600))) return { ok: false, error: "Muitos envios em pouco tempo. Tente mais tarde." };
  const parsed = z.object({ amount: moneySchema }).safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const amount = toCents(parsed.data.amount);
  if (amount <= 0) return { ok: false, error: "Informe o valor pago.", fieldErrors: { amount: "Valor inválido." } };
  const file = fd.get("receipt");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Anexe o comprovante.", fieldErrors: { receipt: "Selecione o arquivo." } };
  let processed;
  try {
    processed = await processReceipt(file);
  } catch (e) {
    return { ok: false, error: (e as Error).message, fieldErrors: { receipt: (e as Error).message } };
  }
  const [f] = await db.insert(files).values({ tenantId: r.tenantId, uploadedBy: user.id, name: processed.name, mime: processed.mime, size: processed.data.length, data: processed.data }).returning({ id: files.id });
  await db.insert(payments).values({ tenantId: r.tenantId, reservationId: r.id, amountCents: amount, method: "pix", kind: r.depositCents > 0 ? "sinal" : "integral", status: "pending_review", receiptFileId: f!.id, notes: "Comprovante enviado pelo cliente" });
  await logEvent(r.id, r.tenantId, `Cliente enviou comprovante de ${brl(amount)}`, user.id);
  await notifyTenant(r.tenantId, { type: "payment_review", title: "Comprovante de pagamento recebido", body: `${user.name} · ${r.code} · ${brl(amount)}`, link: `/painel/reservas/${r.id}` });
  const [t] = await db.select({ whatsapp: tenants.whatsapp }).from(tenants).where(eq(tenants.id, r.tenantId)).limit(1);
  await sendWhatsApp(r.tenantId, t?.whatsapp, `Meu Cantinho: ${user.name} enviou comprovante de ${brl(amount)} da reserva ${r.code}. Confira no painel.`);
  return { ok: true, message: "Comprovante enviado. O proprietário vai conferir e confirmar." };
}

export async function requestCancelAction(reservationId: string, fd: FormData): Promise<ActionState> {
  const user = await requireCustomer();
  const r = await myReservation(user.id, reservationId);
  if (!r) return { ok: false, error: "Reserva não encontrada." };
  if (!["requested", "awaiting_payment", "confirmed"].includes(r.status)) return { ok: false, error: "Esta reserva não pode mais ser cancelada." };
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 500);
  if (r.status === "requested") {
    await db.update(reservations).set({ status: "canceled", canceledAt: new Date(), cancelReason: reason || "Cancelada pelo cliente" }).where(eq(reservations.id, r.id));
    await logEvent(r.id, r.tenantId, `Solicitação cancelada pelo cliente${reason ? ` — ${reason}` : ""}`, user.id);
    await notifyTenant(r.tenantId, { type: "canceled", title: "Solicitação cancelada pelo cliente", body: `${user.name} · ${r.code}`, link: `/painel/reservas/${r.id}` });
    return { ok: true, message: "Solicitação cancelada." };
  }
  if (r.cancelRequested) return { ok: false, error: "Você já pediu o cancelamento. Aguarde a resposta do proprietário." };
  await db.update(reservations).set({ cancelRequested: true, cancelReason: reason || null }).where(eq(reservations.id, r.id));
  await logEvent(r.id, r.tenantId, `Cliente pediu cancelamento${reason ? ` — ${reason}` : ""}`, user.id);
  await notifyTenant(r.tenantId, { type: "cancel_requested", title: "Cancelamento solicitado", body: `${user.name} · ${r.code}`, link: `/painel/reservas/${r.id}` });
  const [t] = await db.select({ whatsapp: tenants.whatsapp }).from(tenants).where(eq(tenants.id, r.tenantId)).limit(1);
  await sendWhatsApp(r.tenantId, t?.whatsapp, `Meu Cantinho: ${user.name} pediu o cancelamento da reserva ${r.code}. Responda pelo painel.`);
  return { ok: true, message: "Pedido de cancelamento enviado ao proprietário." };
}

const profileSchema = z.object({
  name: nameSchema,
  phone: optionalPhone,
  document: z.string().optional().transform((v) => onlyDigits(v)).refine((v) => v === "" || v.length === 11, "CPF deve ter 11 dígitos."),
});

export async function saveCustomerProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireCustomer();
  const parsed = profileSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const v = { name: parsed.data.name, phone: parsed.data.phone || null, document: parsed.data.document || null };
  await db.update(users).set(v).where(eq(users.id, user.id));
  await db.update(customers).set(v).where(eq(customers.userId, user.id));
  return { ok: true, message: "Dados atualizados." };
}
