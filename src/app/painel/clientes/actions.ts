"use server";

import { and, count, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { customers, reservations } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { type ActionState, formObject, zodErrors } from "@/lib/actions";
import { nameSchema, optionalPhone, optionalText } from "@/lib/validators";
import { onlyDigits } from "@/lib/utils";

const schema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  name: nameSchema,
  phone: optionalPhone,
  email: z.string().trim().toLowerCase().email("E-mail inválido.").optional().or(z.literal("")),
  document: z.string().optional().transform((v) => onlyDigits(v)).refine((v) => v === "" || v.length === 11 || v.length === 14, "CPF ou CNPJ inválido."),
  notes: optionalText(1000),
});

export async function saveCustomerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("clientes");
  const parsed = schema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const values = { name: d.name, phone: d.phone || null, email: d.email || null, document: d.document || null, notes: d.notes };
  if (d.id) {
    await db.update(customers).set(values).where(and(eq(customers.id, d.id), eq(customers.tenantId, ctx.tenant.id)));
    return { ok: true, message: "Cliente atualizado." };
  }
  await db.insert(customers).values({ ...values, tenantId: ctx.tenant.id });
  return { ok: true, message: "Cliente cadastrado." };
}

export async function deleteCustomerAction(id: string): Promise<ActionState> {
  const ctx = await requireTenant("clientes");
  const [{ n }] = await db.select({ n: count() }).from(reservations).where(and(eq(reservations.customerId, id), eq(reservations.tenantId, ctx.tenant.id)));
  if (Number(n) > 0) return { ok: false, error: "Este cliente tem reservas no histórico e não pode ser excluído." };
  await db.delete(customers).where(and(eq(customers.id, id), eq(customers.tenantId, ctx.tenant.id)));
  redirect("/painel/clientes");
}
