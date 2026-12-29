"use server";

import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import type { ActionState } from "@/lib/actions";

export async function markAllReadAction(): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sessão expirada." };
  const cond = (user.role === "owner" || user.role === "staff") && user.tenantId ? eq(notifications.tenantId, user.tenantId) : eq(notifications.userId, user.id);
  await db.update(notifications).set({ readAt: new Date() }).where(and(cond, isNull(notifications.readAt)));
  return { ok: true, message: "Notificações marcadas como lidas." };
}
