"use server";

import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { plans, spaces, tenants, users } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import type { ActionState } from "@/lib/actions";

export async function changePlanAction(planId: string): Promise<ActionState> {
  const ctx = await requireTenant();
  if (ctx.user.role !== "owner") return { ok: false, error: "Apenas o proprietário altera o plano." };
  const [plan] = await db.select().from(plans).where(and(eq(plans.id, planId), eq(plans.active, true))).limit(1);
  if (!plan) return { ok: false, error: "Plano indisponível." };
  const [{ n }] = await db.select({ n: count() }).from(spaces).where(eq(spaces.tenantId, ctx.tenant.id));
  if (plan.maxSpaces && Number(n) > plan.maxSpaces) return { ok: false, error: `Você tem ${n} espaços e o plano ${plan.name} permite ${plan.maxSpaces}. Desative ou exclua espaços antes.` };
  const [{ s }] = await db.select({ s: count() }).from(users).where(and(eq(users.tenantId, ctx.tenant.id), eq(users.role, "staff")));
  if (Number(s) > plan.maxStaff) return { ok: false, error: `O plano ${plan.name} permite ${plan.maxStaff} pessoas na equipe. Remova pessoas antes.` };
  await db.update(tenants).set({ planId: plan.id }).where(eq(tenants.id, ctx.tenant.id));
  return { ok: true, message: `Plano alterado para ${plan.name}.` };
}
