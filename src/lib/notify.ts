import "server-only";
import { db } from "@/db";
import { notifications } from "@/db/schema";

type Payload = { type: string; title: string; body?: string; link?: string };

export async function notifyTenant(tenantId: string, p: Payload) {
  await db.insert(notifications).values({ tenantId, type: p.type, title: p.title, body: p.body ?? "", link: p.link });
}

export async function notifyUser(userId: string | null | undefined, p: Payload) {
  if (!userId) return;
  await db.insert(notifications).values({ userId, type: p.type, title: p.title, body: p.body ?? "", link: p.link });
}

