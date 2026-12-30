"use server";

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { favorites, spaces, tenants, waitlist } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUniqueViolation } from "@/lib/actions";
import { localDateISO } from "@/lib/utils";
import { rateLimit } from "@/lib/rate-limit";

type R = { ok: true; message?: string; on?: boolean } | { ok: false; error: string; login?: boolean };

async function customer() {
  const u = await getCurrentUser();
  if (!u) return { error: { ok: false, error: "Entre na sua conta de cliente para continuar.", login: true } as R };
  if (u.role !== "customer") return { error: { ok: false, error: "Essa função é para contas de cliente." } as R };
  return { user: u };
}

async function visibleSpace(spaceId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(spaceId)) return null;
  const [s] = await db
    .select({ id: spaces.id, tenantId: spaces.tenantId })
    .from(spaces)
    .innerJoin(tenants, eq(tenants.id, spaces.tenantId))
    .where(and(eq(spaces.id, spaceId), eq(spaces.status, "active"), eq(tenants.status, "active")))
    .limit(1);
  return s ?? null;
}

export async function toggleFavoriteAction(spaceId: string): Promise<R> {
  const c = await customer();
  if ("error" in c) return c.error!;
  const s = await visibleSpace(spaceId);
  if (!s) return { ok: false, error: "Espaço não encontrado." };
  const del = await db.delete(favorites).where(and(eq(favorites.userId, c.user.id), eq(favorites.spaceId, s.id))).returning({ id: favorites.id });
  if (del.length) return { ok: true, on: false, message: "Removido dos favoritos." };
  try {
    await db.insert(favorites).values({ userId: c.user.id, spaceId: s.id });
  } catch (e) {
    if (!isUniqueViolation(e)) throw e;
  }
  return { ok: true, on: true, message: "Salvo nos favoritos." };
}

export async function joinWaitlistAction(spaceId: string, day: string): Promise<R> {
  const c = await customer();
  if ("error" in c) return c.error!;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < localDateISO()) return { ok: false, error: "Escolha uma data futura." };
  if (!(await rateLimit(`waitlist:${c.user.id}`, 30, 3600))) return { ok: false, error: "Muitas tentativas. Tente mais tarde." };
  const s = await visibleSpace(spaceId);
  if (!s) return { ok: false, error: "Espaço não encontrado." };
  try {
    await db.insert(waitlist).values({ tenantId: s.tenantId, spaceId: s.id, userId: c.user.id, day });
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: true, message: "Você já está na lista de espera dessa data." };
    throw e;
  }
  return { ok: true, message: "Pronto! Avisamos você se essa data for liberada." };
}

export async function leaveWaitlistAction(id: string): Promise<R> {
  const c = await customer();
  if ("error" in c) return c.error!;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: "Não encontrado." };
  await db.delete(waitlist).where(and(eq(waitlist.id, id), eq(waitlist.userId, c.user.id)));
  return { ok: true, message: "Removido da lista de espera." };
}
