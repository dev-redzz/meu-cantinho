"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { autoMessages } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { type ActionState, formObject, zodErrors } from "@/lib/actions";
import { checkbox } from "@/lib/validators";

const schema = z.object({
  subject: z.string().trim().min(3, "Escreva o assunto.").max(150),
  body: z.string().trim().min(10, "Escreva a mensagem.").max(3000),
  enabled: checkbox,
});
const EVENTS = ["confirmacao", "vespera", "pos"];

export async function saveAutoMessageAction(event: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("configuracoes");
  if (!EVENTS.includes(event)) return { ok: false, error: "Mensagem inválida." };
  const parsed = schema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const v = { ...parsed.data, updatedAt: new Date() };
  await db.insert(autoMessages).values({ tenantId: ctx.tenant.id, event, ...v }).onConflictDoUpdate({ target: [autoMessages.tenantId, autoMessages.event], set: v });
  return { ok: true, message: parsed.data.enabled ? "Mensagem salva e ativada." : "Mensagem salva (desligada)." };
}

export async function resetAutoMessageAction(event: string): Promise<ActionState> {
  const ctx = await requireTenant("configuracoes");
  await db.delete(autoMessages).where(and(eq(autoMessages.tenantId, ctx.tenant.id), eq(autoMessages.event, event)));
  return { ok: true, message: "Texto padrão restaurado." };
}
