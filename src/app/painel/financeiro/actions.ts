"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { expenses, spaces } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { type ActionState, formObject, zodErrors } from "@/lib/actions";
import { dateSchema, moneySchema } from "@/lib/validators";
import { toCents } from "@/lib/utils";

const schema = z.object({
  description: z.string().trim().min(2, "Descreva a despesa.").max(160),
  category: z.string().trim().min(2, "Informe a categoria.").max(60),
  amount: moneySchema,
  date: dateSchema,
  spaceId: z.string().optional(),
});

export async function addExpenseAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("financeiro");
  const parsed = schema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const amount = toCents(parsed.data.amount);
  if (amount <= 0) return { ok: false, error: "Informe um valor maior que zero.", fieldErrors: { amount: "Valor inválido." } };
  let spaceId: string | null = null;
  if (parsed.data.spaceId) {
    const [s] = await db.select({ id: spaces.id }).from(spaces).where(and(eq(spaces.id, parsed.data.spaceId), eq(spaces.tenantId, ctx.tenant.id))).limit(1);
    spaceId = s?.id ?? null;
  }
  await db.insert(expenses).values({ tenantId: ctx.tenant.id, spaceId, description: parsed.data.description, category: parsed.data.category, amountCents: amount, date: parsed.data.date });
  return { ok: true, message: "Despesa registrada." };
}

export async function deleteExpenseAction(id: string): Promise<ActionState> {
  const ctx = await requireTenant("financeiro");
  await db.delete(expenses).where(and(eq(expenses.id, id), eq(expenses.tenantId, ctx.tenant.id)));
  return { ok: true, message: "Despesa excluída." };
}
