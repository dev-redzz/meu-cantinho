"use server";

import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { plans, spaces, subscriptionPayments, tenants, users } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import type { ActionState } from "@/lib/actions";
import { fmtDate } from "@/lib/utils";

export async function changePlanAction(planId: string): Promise<ActionState> {
  const ctx = await requireTenant();
  if (ctx.user.role !== "owner") return { ok: false, error: "Apenas o proprietário altera o plano." };
  const [plan] = await db.select().from(plans).where(and(eq(plans.id, planId), eq(plans.active, true))).limit(1);
  if (!plan) return { ok: false, error: "Plano indisponível." };
  const t = ctx.tenant;
  if (plan.id === t.planId) {
    if (t.pendingPlanId) return cancelPlanChangeAction();
    return { ok: false, error: "Esse já é o seu plano." };
  }
  const [{ s }] = await db.select({ s: count() }).from(users).where(and(eq(users.tenantId, t.id), eq(users.role, "staff")));
  if (Number(s) > plan.maxStaff) return { ok: false, error: `O plano ${plan.name} permite ${plan.maxStaff} ${plan.maxStaff === 1 ? "pessoa" : "pessoas"} na equipe. Remova pessoas em Equipe antes.` };
  const [{ n }] = await db.select({ n: count() }).from(spaces).where(and(eq(spaces.tenantId, t.id), eq(spaces.status, "active")));

  const current = ctx.plan;
  const paidUntil = t.subscriptionStatus === "active" && t.currentPeriodEnd && t.currentPeriodEnd > new Date() ? t.currentPeriodEnd : null;
  const downgrade = Boolean(current && plan.priceCents < current.priceCents);

  // Plano menor com período já pago: a troca vale só no vencimento.
  if (downgrade && paidUntil) {
    await db.update(tenants).set({ pendingPlanId: plan.id, pendingPlanAt: paidUntil }).where(eq(tenants.id, t.id));
    await db
      .update(subscriptionPayments)
      .set({ planId: plan.id, amountCents: plan.priceCents })
      .where(and(eq(subscriptionPayments.tenantId, t.id), eq(subscriptionPayments.status, "pending")));
    const extra = plan.maxSpaces && Number(n) > plan.maxSpaces ? ` Você tem ${n} espaços ativos e o ${plan.name} permite ${plan.maxSpaces}: escolha até lá quais ficam ativos, senão os mais novos saem do ar.` : "";
    return { ok: true, message: `Troca agendada: você continua no ${current!.name} até ${fmtDate(paidUntil)} e depois passa para o ${plan.name}.${extra}` };
  }

  if (plan.maxSpaces && Number(n) > plan.maxSpaces) return { ok: false, error: `Você tem ${n} espaços ativos e o plano ${plan.name} permite ${plan.maxSpaces}. Desative espaços em Meus espaços antes.` };
  await db.update(tenants).set({ planId: plan.id, pendingPlanId: null, pendingPlanAt: null }).where(eq(tenants.id, t.id));
  await db
    .update(subscriptionPayments)
    .set({ planId: plan.id, amountCents: plan.priceCents })
    .where(and(eq(subscriptionPayments.tenantId, t.id), eq(subscriptionPayments.status, "pending")));
  return { ok: true, message: `Plano alterado para ${plan.name}.` };
}

export async function cancelPlanChangeAction(): Promise<ActionState> {
  const ctx = await requireTenant();
  if (ctx.user.role !== "owner") return { ok: false, error: "Apenas o proprietário altera o plano." };
  if (!ctx.tenant.pendingPlanId) return { ok: false, error: "Não há troca agendada." };
  await db.update(tenants).set({ pendingPlanId: null, pendingPlanAt: null }).where(eq(tenants.id, ctx.tenant.id));
  if (ctx.plan)
    await db
      .update(subscriptionPayments)
      .set({ planId: ctx.plan.id, amountCents: ctx.plan.priceCents })
      .where(and(eq(subscriptionPayments.tenantId, ctx.tenant.id), eq(subscriptionPayments.status, "pending")));
  return { ok: true, message: `Troca cancelada. Você continua no ${ctx.plan?.name ?? "plano atual"}.` };
}
