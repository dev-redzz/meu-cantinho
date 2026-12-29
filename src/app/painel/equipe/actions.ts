"use server";

import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users, type StaffPermissions } from "@/db/schema";
import { requireTenant, destroyUserSessions } from "@/lib/auth";
import { type ActionState, formObject, isUniqueViolation, zodErrors } from "@/lib/actions";
import { emailSchema, nameSchema, passwordSchema, checkbox } from "@/lib/validators";
import { hashPassword } from "@/lib/password";

async function requireOwnerWithStaff() {
  const ctx = await requireTenant();
  if (ctx.user.role !== "owner") throw new Error("Apenas o proprietário gerencia a equipe.");
  return ctx;
}

const permsSchema = z.object({ reservas: checkbox, espacos: checkbox, financeiro: checkbox, clientes: checkbox, configuracoes: checkbox });

export async function addStaffAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireOwnerWithStaff();
  if (!ctx.features.staff) return { ok: false, error: "Equipe e permissões fazem parte do plano Empresarial." };
  const raw = formObject(fd);
  const parsed = z.object({ name: nameSchema, email: emailSchema, password: passwordSchema }).safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error);
  const perms = permsSchema.parse(raw) as StaffPermissions;
  const [{ n }] = await db.select({ n: count() }).from(users).where(and(eq(users.tenantId, ctx.tenant.id), eq(users.role, "staff")));
  if (ctx.plan && Number(n) >= ctx.plan.maxStaff) return { ok: false, error: `Seu plano permite até ${ctx.plan.maxStaff} pessoas na equipe.` };
  try {
    await db.insert(users).values({ name: parsed.data.name, email: parsed.data.email, passwordHash: await hashPassword(parsed.data.password), role: "staff", tenantId: ctx.tenant.id, permissions: perms });
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, error: "Este e-mail já está em uso.", fieldErrors: { email: "Já existe um usuário com este e-mail." } };
    throw e;
  }
  return { ok: true, message: "Pessoa adicionada à equipe. Envie a ela o e-mail e a senha de acesso." };
}

export async function updateStaffPermsAction(userId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireOwnerWithStaff();
  const perms = permsSchema.parse(formObject(fd)) as StaffPermissions;
  await db.update(users).set({ permissions: perms }).where(and(eq(users.id, userId), eq(users.tenantId, ctx.tenant.id), eq(users.role, "staff")));
  return { ok: true, message: "Permissões atualizadas." };
}

export async function toggleStaffAction(userId: string): Promise<ActionState> {
  const ctx = await requireOwnerWithStaff();
  const [u] = await db.select({ active: users.active }).from(users).where(and(eq(users.id, userId), eq(users.tenantId, ctx.tenant.id), eq(users.role, "staff"))).limit(1);
  if (!u) return { ok: false, error: "Usuário não encontrado." };
  await db.update(users).set({ active: !u.active }).where(eq(users.id, userId));
  if (u.active) await destroyUserSessions(userId);
  return { ok: true, message: u.active ? "Acesso desativado." : "Acesso reativado." };
}

export async function removeStaffAction(userId: string): Promise<ActionState> {
  const ctx = await requireOwnerWithStaff();
  await db.delete(users).where(and(eq(users.id, userId), eq(users.tenantId, ctx.tenant.id), eq(users.role, "staff")));
  return { ok: true, message: "Pessoa removida da equipe." };
}
