import { createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { mpCharges } from "@/db/schema";
import { MpError, mpGetPayment, platformMpToken } from "@/lib/mercadopago";
import { processPayment, tenantMpToken } from "@/lib/charges";

export const dynamic = "force-dynamic";

function validSignature(req: Request, dataId: string) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return true;
  const sig = req.headers.get("x-signature") ?? "";
  const requestId = req.headers.get("x-request-id") ?? "";
  const parts = Object.fromEntries(sig.split(",").map((p) => p.trim().split("=") as [string, string]));
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  return expected.length === parts.v1.length && timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  const scope = url.searchParams.get("scope") ?? "";
  let body: { type?: string; action?: string; data?: { id?: string | number } } = {};
  try {
    body = await req.json();
  } catch {
    /* algumas notificações vêm só pela query string */
  }
  const type = body.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
  const dataId = String(body.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (type !== "payment" || !/^\d+$/.test(dataId)) return new Response("ignorado", { status: 200 });

  let token: string | null = null;
  let tenantScope: string | null = null;
  if (scope === "platform") {
    if (!validSignature(req, dataId)) return new Response("assinatura inválida", { status: 401 });
    token = platformMpToken();
  } else if (scope.startsWith("tenant:")) {
    tenantScope = scope.slice(7);
    if (!/^[0-9a-f-]{36}$/i.test(tenantScope)) return new Response("escopo inválido", { status: 400 });
    token = await tenantMpToken(tenantScope);
  }
  if (!token) return new Response("sem credenciais", { status: 200 });

  try {
    // A fonte da verdade é o próprio Mercado Pago: buscamos o pagamento com o token do recebedor.
    const payment = await mpGetPayment(token, dataId);
    const ref = payment.external_reference ?? "";
    if (!ref.startsWith("chg:")) return new Response("ok", { status: 200 });
    const chargeId = ref.slice(4);
    if (!/^[0-9a-f-]{36}$/i.test(chargeId)) return new Response("ok", { status: 200 });
    const [charge] = await db.select().from(mpCharges).where(eq(mpCharges.id, chargeId)).limit(1);
    if (!charge) return new Response("ok", { status: 200 });
    if (scope === "platform" && charge.kind !== "subscription") return new Response("ok", { status: 200 });
    if (tenantScope && (charge.kind !== "reservation" || charge.tenantId !== tenantScope)) return new Response("ok", { status: 200 });
    await processPayment(charge, payment);
    return new Response("ok", { status: 200 });
  } catch (e) {
    if (e instanceof MpError && (e.status === 404 || e.status === 401 || e.status === 403)) return new Response("ignorado", { status: 200 });
    console.error("Webhook Mercado Pago:", e);
    return new Response("erro", { status: 500 });
  }
}

export async function GET() {
  return new Response("ok");
}
