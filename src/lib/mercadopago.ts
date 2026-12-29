import "server-only";
import { randomUUID } from "node:crypto";

const API = process.env.MP_API_BASE || "https://api.mercadopago.com";

export type MpPayment = {
  id: number | string;
  status: string; // pending, approved, authorized, in_process, in_mediation, rejected, cancelled, refunded, charged_back
  status_detail?: string;
  transaction_amount: number;
  external_reference?: string;
  payment_method_id?: string;
  payment_type_id?: string;
  date_approved?: string | null;
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string } };
};

export class MpError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

async function call<T>(token: string, path: string, init: RequestInit & { idempotent?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  if (init.idempotent) headers["X-Idempotency-Key"] = randomUUID();
  const res = await fetch(`${API}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) }, signal: AbortSignal.timeout(15000), cache: "no-store" });
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok) {
    const msg = (body as { message?: string })?.message ?? `Erro ${res.status} no Mercado Pago`;
    throw new MpError(msg, res.status);
  }
  return body as T;
}

export async function mpMe(token: string) {
  return call<{ id: number; nickname?: string; email?: string; first_name?: string; last_name?: string; site_id?: string }>(token, "/users/me");
}

export async function mpCreatePix(token: string, p: { amountCents: number; description: string; payerEmail: string; externalReference: string; notificationUrl?: string; expiresMinutes?: number }) {
  const expires = new Date(Date.now() + (p.expiresMinutes ?? 60) * 60_000);
  return call<MpPayment>(token, "/v1/payments", {
    method: "POST",
    idempotent: true,
    body: JSON.stringify({
      transaction_amount: Math.round(p.amountCents) / 100,
      description: p.description.slice(0, 200),
      payment_method_id: "pix",
      payer: { email: p.payerEmail },
      external_reference: p.externalReference,
      notification_url: p.notificationUrl,
      date_of_expiration: expires.toISOString().replace("Z", "-00:00"),
    }),
  }).then((pay) => ({ pay, expires }));
}

export async function mpCreatePreference(token: string, p: { amountCents: number; title: string; payerEmail?: string; externalReference: string; notificationUrl?: string; backUrl: string }) {
  return call<{ id: string; init_point: string; sandbox_init_point?: string }>(token, "/checkout/preferences", {
    method: "POST",
    idempotent: true,
    body: JSON.stringify({
      items: [{ title: p.title.slice(0, 120), quantity: 1, unit_price: Math.round(p.amountCents) / 100, currency_id: "BRL" }],
      payer: p.payerEmail ? { email: p.payerEmail } : undefined,
      external_reference: p.externalReference,
      notification_url: p.notificationUrl,
      back_urls: { success: p.backUrl, pending: p.backUrl, failure: p.backUrl },
      auto_return: "approved",
      payment_methods: { installments: 12 },
      statement_descriptor: "MEUCANTINHO",
    }),
  });
}

export async function mpGetPayment(token: string, id: string | number) {
  return call<MpPayment>(token, `/v1/payments/${encodeURIComponent(String(id))}`);
}

export async function mpSearchByReference(token: string, ref: string) {
  const r = await call<{ results: MpPayment[] }>(token, `/v1/payments/search?external_reference=${encodeURIComponent(ref)}&sort=date_created&criteria=desc&limit=10`);
  return r.results ?? [];
}

export function appUrl() {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/** O Mercado Pago só aceita notification_url pública (https). */
export function webhookUrl(scope: string) {
  const base = appUrl();
  if (!base.startsWith("https://")) return undefined;
  return `${base}/api/webhooks/mercadopago?scope=${encodeURIComponent(scope)}`;
}

export const platformMpToken = () => process.env.MP_ACCESS_TOKEN || null;
