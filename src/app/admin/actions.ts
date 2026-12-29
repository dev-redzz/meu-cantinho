"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tenants, plans, subscriptionPayments, spaces, users } from "@/db/schema";
import { requireSuperadmin, destroyUserSessions } from "@/lib/auth";
import { type ActionState, formObject, isUniqueViolation, zodErrors } from "@/lib/actions";
import { checkbox, dateSchema, intSchema, moneySchema, passwordSchema } from "@/lib/validators";
import { hashPassword } from "@/lib/password";
import { notifyTenant } from "@/lib/notify";
import { brl, fmtDate, fromLocal, slugify, toCents } from "@/lib/utils";

export async function setTenantStatusAction(tenantId: string, status: "active" | "suspended"): Promise<ActionState> {
  await requireSuperadmin();
  await db.update(tenants).set({ status }).where(eq(tenants.id, tenantId));
  return { ok: true, message: status === "active" ? "Conta reativada." : "Conta suspensa. Os espaços saem do catálogo." };
}

const subSchema = z.object({
  planId: z.string().uuid("Selecione o plano."),
  subscriptionStatus: z.enum(["trial", "active", "past_due", "canceled"]),
  trialEndsAt: z.string().optional(),
  currentPeriodEnd: z.string().optional(),
});

export async function updateSubscriptionAction(tenantId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireSuperadmin();
  const parsed = subSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  await db
    .update(tenants)
    .set({
      planId: d.planId,
      subscriptionStatus: d.subscriptionStatus,
      trialEndsAt: d.trialEndsAt ? fromLocal(d.trialEndsAt, "23:59") : null,
      currentPeriodEnd: d.currentPeriodEnd ? fromLocal(d.currentPeriodEnd, "23:59") : null,
    })
    .where(eq(tenants.id, tenantId));
  return { ok: true, message: "Assinatura atualizada." };
}

const planSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  name: z.string().trim().min(2, "Informe o nome.").max(40),
  description: z.string().trim().max(200).default(""),
  price: moneySchema,
  maxSpaces: z.string().trim().optional(),
  maxStaff: intSchema(0, 1000),
  sortOrder: intSchema(0, 100),
  active: checkbox,
  reports: checkbox,
  contracts: checkbox,
  publicPage: checkbox,
  staff: checkbox,
  advancedReports: checkbox,
  whatsapp: checkbox,
});

export async function savePlanAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireSuperadmin();
  const parsed = planSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const maxSpaces = d.maxSpaces ? Number(d.maxSpaces) : null;
  if (maxSpaces !== null && (!Number.isInteger(maxSpaces) || maxSpaces < 1)) return { ok: false, error: "Limite de espaços inválido.", fieldErrors: { maxSpaces: "Use um número inteiro ou deixe vazio para ilimitado." } };
  const values = {
    name: d.name,
    description: d.description,
    priceCents: toCents(d.price),
    maxSpaces,
    maxStaff: d.maxStaff,
    sortOrder: d.sortOrder,
    active: d.active,
    features: { reports: d.reports, contracts: d.contracts, publicPage: d.publicPage, staff: d.staff, advancedReports: d.advancedReports, whatsapp: d.whatsapp },
  };
  try {
    if (d.id) await db.update(plans).set(values).where(eq(plans.id, d.id));
    else await db.insert(plans).values({ ...values, slug: slugify(d.name) });
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, error: "Já existe um plano com esse nome.", fieldErrors: { name: "Nome em uso." } };
    throw e;
  }
  return { ok: true, message: d.id ? "Plano atualizado." : "Plano criado." };
}

const chargeSchema = z.object({ tenantId: z.string().uuid("Selecione a empresa."), amount: moneySchema, dueDate: dateSchema });

export async function createChargeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireSuperadmin();
  const parsed = chargeSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const [t] = await db.select({ planId: tenants.planId }).from(tenants).where(eq(tenants.id, parsed.data.tenantId)).limit(1);
  if (!t) return { ok: false, error: "Empresa não encontrada." };
  const amount = toCents(parsed.data.amount);
  await db.insert(subscriptionPayments).values({ tenantId: parsed.data.tenantId, planId: t.planId, amountCents: amount, dueDate: parsed.data.dueDate, status: "pending", gateway: "manual" });
  await notifyTenant(parsed.data.tenantId, { type: "subscription", title: "Nova mensalidade disponível", body: `${brl(amount)} com vencimento em ${fmtDate(parsed.data.dueDate)}.`, link: "/painel/assinatura" });
  return { ok: true, message: "Cobrança criada." };
}

export async function markChargePaidAction(id: string, fd?: FormData): Promise<ActionState> {
  await requireSuperadmin();
  const method = fd instanceof FormData ? String(fd.get("reason") ?? "").trim().slice(0, 40) : "";
  const [p] = await db.select().from(subscriptionPayments).where(eq(subscriptionPayments.id, id)).limit(1);
  if (!p) return { ok: false, error: "Cobrança não encontrada." };
  if (p.status === "paid") return { ok: false, error: "Esta cobrança já está paga." };
  await db.update(subscriptionPayments).set({ status: "paid", paidAt: new Date(), method: method || "manual" }).where(eq(subscriptionPayments.id, id));
  const [t] = await db.select({ end: tenants.currentPeriodEnd }).from(tenants).where(eq(tenants.id, p.tenantId)).limit(1);
  const base = t?.end && t.end > new Date() ? t.end : new Date();
  const next = new Date(base);
  next.setMonth(next.getMonth() + 1);
  await db.update(tenants).set({ subscriptionStatus: "active", currentPeriodEnd: next }).where(eq(tenants.id, p.tenantId));
  await notifyTenant(p.tenantId, { type: "subscription", title: "Mensalidade confirmada", body: `Pagamento de ${brl(p.amountCents)} recebido. Assinatura válida até ${fmtDate(next)}.`, link: "/painel/assinatura" });
  return { ok: true, message: "Pagamento confirmado e assinatura renovada." };
}

export async function cancelChargeAction(id: string): Promise<ActionState> {
  await requireSuperadmin();
  await db.update(subscriptionPayments).set({ status: "canceled" }).where(and(eq(subscriptionPayments.id, id), eq(subscriptionPayments.status, "pending")));
  return { ok: true, message: "Cobrança cancelada." };
}

export async function adminToggleSpaceAction(spaceId: string): Promise<ActionState> {
  await requireSuperadmin();
  const [s] = await db.select({ status: spaces.status }).from(spaces).where(eq(spaces.id, spaceId)).limit(1);
  if (!s) return { ok: false, error: "Espaço não encontrado." };
  await db.update(spaces).set({ status: s.status === "active" ? "inactive" : "active" }).where(eq(spaces.id, spaceId));
  return { ok: true, message: s.status === "active" ? "Espaço retirado do catálogo." : "Espaço reativado." };
}

export async function adminToggleUserAction(userId: string): Promise<ActionState> {
  const me = await requireSuperadmin();
  if (me.id === userId) return { ok: false, error: "Você não pode desativar o próprio acesso." };
  const [u] = await db.select({ active: users.active }).from(users).where(eq(users.id, userId)).limit(1);
  if (!u) return { ok: false, error: "Usuário não encontrado." };
  await db.update(users).set({ active: !u.active }).where(eq(users.id, userId));
  if (u.active) await destroyUserSessions(userId);
  return { ok: true, message: u.active ? "Usuário desativado." : "Usuário reativado." };
}

export async function adminResetPasswordAction(userId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireSuperadmin();
  const parsed = z.object({ password: passwordSchema }).safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  await db.update(users).set({ passwordHash: await hashPassword(parsed.data.password) }).where(eq(users.id, userId));
  await destroyUserSessions(userId);
  return { ok: true, message: "Senha redefinida. Informe a nova senha ao usuário." };
}
