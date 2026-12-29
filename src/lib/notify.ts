import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications, tenants, plans, whatsappMessages } from "@/db/schema";
import { onlyDigits } from "./utils";

type Payload = { type: string; title: string; body?: string; link?: string };

export async function notifyTenant(tenantId: string, p: Payload) {
  await db.insert(notifications).values({ tenantId, type: p.type, title: p.title, body: p.body ?? "", link: p.link });
}

export async function notifyUser(userId: string | null | undefined, p: Payload) {
  if (!userId) return;
  await db.insert(notifications).values({ userId, type: p.type, title: p.title, body: p.body ?? "", link: p.link });
}

/**
 * Envia mensagem pela WhatsApp Cloud API (Meta). Usa as credenciais do proprietário
 * ou, se não houver, as da plataforma (WHATSAPP_TOKEN / WHATSAPP_PHONE_ID).
 * Nunca lança erro: falhas ficam registradas em whatsapp_messages.
 */
export async function sendWhatsApp(tenantId: string, to: string | null | undefined, body: string) {
  const phone = onlyDigits(to);
  if (!phone) return;
  try {
    const [row] = await db
      .select({ t: tenants, features: plans.features })
      .from(tenants)
      .leftJoin(plans, eq(plans.id, tenants.planId))
      .where(eq(tenants.id, tenantId))
      .limit(1);
    if (!row || !row.t.whatsappEnabled || row.features?.whatsapp === false) return;
    const token = row.t.whatsappToken || process.env.WHATSAPP_TOKEN;
    const phoneId = row.t.whatsappPhoneId || process.env.WHATSAPP_PHONE_ID;
    const dest = phone.length <= 11 ? `55${phone}` : phone;
    if (!token || !phoneId) {
      await db.insert(whatsappMessages).values({ tenantId, to: dest, body, status: "skipped", error: "Credenciais não configuradas" });
      return;
    }
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: dest, type: "text", text: { body } }),
      signal: AbortSignal.timeout(8000),
    });
    const ok = res.ok;
    await db.insert(whatsappMessages).values({
      tenantId,
      to: dest,
      body,
      status: ok ? "sent" : "failed",
      error: ok ? null : (await res.text()).slice(0, 500),
    });
  } catch (e) {
    await db
      .insert(whatsappMessages)
      .values({ tenantId, to: phone, body, status: "failed", error: String(e).slice(0, 500) })
      .catch(() => {});
  }
}
