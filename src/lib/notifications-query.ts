import "server-only";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { fmtDateTime } from "./utils";

export async function loadNotifications(where: { tenantId?: string; userId?: string }, limit = 8) {
  const cond = where.tenantId ? eq(notifications.tenantId, where.tenantId) : eq(notifications.userId, where.userId!);
  const [rows, [{ n }]] = await Promise.all([
    db.select().from(notifications).where(cond).orderBy(desc(notifications.createdAt)).limit(limit),
    db.select({ n: count() }).from(notifications).where(and(cond, isNull(notifications.readAt))),
  ]);
  return {
    unread: Number(n),
    items: rows.map((r) => ({ id: r.id, title: r.title, body: r.body, link: r.link, createdAt: fmtDateTime(r.createdAt), read: Boolean(r.readAt) })),
  };
}
