"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tenants } from "@/db/schema";
import { requireCustomer, requireTenant } from "@/lib/auth";
import { createReservationCharge, createSubscriptionCharge, type ChargeView } from "@/lib/charges";
import { encrypt } from "@/lib/crypto";
import { mpMe, MpError } from "@/lib/mercadopago";
import { type ActionState, formObject } from "@/lib/actions";
import { rateLimit } from "@/lib/rate-limit";

export type PayResult = { ok: true; charge: ChargeView } | { ok: false; error: string };

export async function payReservationAction(reservationId: string, which: "sinal" | "restante", method: "pix" | "checkout"): Promise<PayResult> {
  const user = await requireCustomer();
  if (!(await rateLimit(`mp:${user.id}`, 20, 3600))) return { ok: false, error: "Muitas tentativas. Aguarde alguns minutos." };
  if (!["sinal", "restante"].includes(which) || !["pix", "checkout"].includes(method)) return { ok: false, error: "Opção inválida." };
  return createReservationCharge(user.id, user.email, reservationId, which, method);
}

export async function paySubscriptionAction(method: "pix" | "checkout"): Promise<PayResult> {
  const ctx = await requireTenant();
  if (ctx.user.role !== "owner") return { ok: false, error: "Apenas o proprietário paga a assinatura." };
  if (!["pix", "checkout"].includes(method)) return { ok: false, error: "Opção inválida." };
  if (!(await rateLimit(`mp-sub:${ctx.tenant.id}`, 20, 3600))) return { ok: false, error: "Muitas tentativas. Aguarde alguns minutos." };
  return createSubscriptionCharge(ctx.tenant.id, ctx.user.email, method);
}

export async function connectMercadoPagoAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("configuracoes");
  const parsed = z.object({ token: z.string().trim().min(20, "Cole o Access Token completo.").max(300) }).safeParse(formObject(fd));
  if (!parsed.success) return { ok: false, error: "Cole o Access Token completo.", fieldErrors: { token: "Cole o Access Token completo." } };
  const token = parsed.data.token;
  if (!/^(APP_USR|TEST)-/.test(token)) return { ok: false, error: "O token deve começar com APP_USR- (produção) ou TEST- (teste).", fieldErrors: { token: "Formato inválido." } };
  let label = "";
  try {
    const me = await mpMe(token);
    label = [me.nickname, me.email].filter(Boolean).join(" · ") || `Conta ${me.id}`;
  } catch (e) {
    const msg = e instanceof MpError && (e.status === 401 || e.status === 403) ? "O Mercado Pago recusou este token. Confira se copiou o Access Token de produção." : "Não foi possível validar o token agora. Tente de novo.";
    return { ok: false, error: msg, fieldErrors: { token: msg } };
  }
  let enc: string;
  try {
    enc = encrypt(token);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  await db.update(tenants).set({ mpAccessToken: enc, mpAccountLabel: label }).where(eq(tenants.id, ctx.tenant.id));
  return { ok: true, message: `Mercado Pago conectado: ${label}` };
}

export async function disconnectMercadoPagoAction(): Promise<ActionState> {
  const ctx = await requireTenant("configuracoes");
  await db.update(tenants).set({ mpAccessToken: null, mpAccountLabel: null }).where(eq(tenants.id, ctx.tenant.id));
  return { ok: true, message: "Mercado Pago desconectado. Os clientes voltam a pagar pela chave Pix." };
}
