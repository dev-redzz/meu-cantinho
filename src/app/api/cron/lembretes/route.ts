import { timingSafeEqual } from "node:crypto";
import { runAutoMessages } from "@/lib/auto-messages";
import { runReminders } from "@/lib/reminders";
import { runBillingCycle } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "") || new URL(req.url).searchParams.get("key") || "";
  const ok = secret.length >= 16 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) return new Response("Não autorizado", { status: 401 });
  const n = await runReminders();
  const billing = await runBillingCycle();
  const messages = await runAutoMessages();
  return Response.json({ ok: true, reminders: n, billing, messages });
}
