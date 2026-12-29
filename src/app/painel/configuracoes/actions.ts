"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tenants, users } from "@/db/schema";
import { requireTenant, getCurrentUser } from "@/lib/auth";
import { type ActionState, formObject, zodErrors } from "@/lib/actions";
import { checkbox, nameSchema, optionalPhone, optionalText } from "@/lib/validators";
import { changePasswordAction } from "@/app/(auth)/actions";
import { onlyDigits, UFS } from "@/lib/utils";

const businessSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do negócio.").max(120),
  document: z.string().optional().transform((v) => onlyDigits(v)).refine((v) => v === "" || v.length === 11 || v.length === 14, "CPF (11) ou CNPJ (14 dígitos)."),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  phone: optionalPhone,
  whatsapp: optionalPhone,
  address: optionalText(200),
  city: z.string().trim().min(2, "Informe a cidade.").max(80),
  state: z.enum(UFS as [string, ...string[]], { message: "Selecione o estado." }),
  about: optionalText(2000),
  pixKey: optionalText(120),
});

export async function saveBusinessAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("configuracoes");
  const parsed = businessSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  await db.update(tenants).set({ ...d, document: d.document || null, phone: d.phone || null, whatsapp: d.whatsapp || null }).where(eq(tenants.id, ctx.tenant.id));
  return { ok: true, message: "Dados do negócio salvos." };
}

const policySchema = z.object({ cancelPolicy: optionalText(3000), contractTerms: optionalText(6000) });

export async function savePoliciesAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("configuracoes");
  const parsed = policySchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  await db.update(tenants).set(parsed.data).where(eq(tenants.id, ctx.tenant.id));
  return { ok: true, message: "Políticas salvas." };
}

const waSchema = z.object({ whatsappEnabled: checkbox, whatsappPhoneId: optionalText(60), whatsappToken: z.string().trim().max(600).optional() });

export async function saveWhatsappAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("configuracoes");
  if (!ctx.features.whatsapp) return { ok: false, error: "Mensagens automáticas por WhatsApp não fazem parte do seu plano." };
  const parsed = waSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const patch: Partial<typeof tenants.$inferInsert> = { whatsappEnabled: parsed.data.whatsappEnabled, whatsappPhoneId: parsed.data.whatsappPhoneId };
  if (parsed.data.whatsappToken) patch.whatsappToken = parsed.data.whatsappToken;
  await db.update(tenants).set(patch).where(eq(tenants.id, ctx.tenant.id));
  return { ok: true, message: "Configuração do WhatsApp salva." };
}

const profileSchema = z.object({ name: nameSchema, phone: optionalPhone });

export async function saveProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sessão expirada." };
  const parsed = profileSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  await db.update(users).set({ name: parsed.data.name, phone: parsed.data.phone || null }).where(eq(users.id, user.id));
  return { ok: true, message: "Perfil atualizado." };
}

export async function changeMyPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sessão expirada." };
  return changePasswordAction(user.id, fd);
}
