"use server";

import { requireTenant } from "@/lib/auth";
import { createSubscriptionCharge, type ChargeView } from "@/lib/charges";
import { rateLimit } from "@/lib/rate-limit";

export type PayResult = { ok: true; charge: ChargeView } | { ok: false; error: string };

export async function paySubscriptionAction(method: "pix" | "checkout"): Promise<PayResult> {
  const ctx = await requireTenant();
  if (ctx.user.role !== "owner") return { ok: false, error: "Apenas o proprietário paga a assinatura." };
  if (!["pix", "checkout"].includes(method)) return { ok: false, error: "Opção inválida." };
  if (!(await rateLimit(`mp-sub:${ctx.tenant.id}`, 20, 3600))) return { ok: false, error: "Muitas tentativas. Aguarde alguns minutos." };
  return createSubscriptionCharge(ctx.tenant.id, ctx.user.email, method);
}
