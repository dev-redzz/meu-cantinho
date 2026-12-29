"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users, tenants, plans, passwordResets } from "@/db/schema";
import { createSession, destroySession, destroyUserSessions, homeFor, SESSION_COOKIE } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";
import { clientInfo } from "@/lib/request";
import { type ActionState, formObject, isUniqueViolation, zodErrors } from "@/lib/actions";
import { emailSchema, nameSchema, passwordSchema, phoneSchema } from "@/lib/validators";
import { onlyDigits, slugify, UFS } from "@/lib/utils";
import { randomSuffix } from "@/lib/codes";
import { sendEmail, mailConfigured } from "@/lib/mail";

let dummyHash: string | null = null;
async function dummy() {
  dummyHash ??= await hashPassword(randomBytes(16).toString("hex"));
  return dummyHash;
}

function safeNext(next: unknown) {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const raw = formObject(fd);
  const login = String(raw.login ?? "").trim().toLowerCase();
  const password = String(raw.password ?? "");
  const remember = raw.remember === "on";
  if (!login || !password) return { ok: false, error: "Informe seu login e senha.", fieldErrors: { ...(!login && { login: "Obrigatório." }), ...(!password && { password: "Obrigatório." }) } };

  const { ip } = await clientInfo();
  const key = `login:${ip}:${login}`;
  if (!(await rateLimit(key, 8, 15 * 60)) || !(await rateLimit(`login-ip:${ip}`, 40, 15 * 60))) {
    return { ok: false, error: "Muitas tentativas. Aguarde 15 minutos e tente novamente." };
  }

  let user: typeof users.$inferSelect | undefined;
  if (login.includes("@")) {
    [user] = await db.select().from(users).where(eq(users.email, login)).limit(1);
  } else {
    const doc = onlyDigits(login);
    if (doc.length === 11 || doc.length === 14) {
      const rows = await db
        .select({ u: users })
        .from(users)
        .leftJoin(tenants, eq(tenants.id, users.tenantId))
        .where(or(eq(users.document, doc), and(eq(tenants.document, doc), eq(users.role, "owner"))))
        .limit(1);
      user = rows[0]?.u;
    }
  }

  const valid = await verifyPassword(password, user?.passwordHash ?? (await dummy()));
  if (!user || !valid) return { ok: false, error: "Login ou senha incorretos." };
  if (!user.active) return { ok: false, error: "Este acesso está desativado. Fale com o responsável pela conta." };

  await resetRateLimit(key);
  await createSession(user.id);
  if (!remember) {
    const jar = await cookies();
    const token = jar.get(SESSION_COOKIE)?.value;
    if (token) jar.set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" });
  }
  redirect(safeNext(raw.next) ?? homeFor(user.role));
}

export async function logoutAction() {
  await destroySession();
  redirect("/entrar");
}

const ownerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  businessName: z.string().trim().min(2, "Informe o nome do negócio.").max(120),
  document: z
    .string()
    .transform(onlyDigits)
    .refine((v) => v === "" || v.length === 11 || v.length === 14, "CPF (11) ou CNPJ (14 dígitos)."),
  city: z.string().trim().min(2, "Informe a cidade.").max(80),
  state: z.enum(UFS as [string, ...string[]], { message: "Selecione o estado." }),
  planId: z.string().uuid("Escolha um plano."),
  terms: z.literal("on", { message: "É preciso aceitar os termos de uso." }),
});

export async function registerOwnerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = ownerSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const { ip } = await clientInfo();
  if (!(await rateLimit(`register:${ip}`, 6, 3600))) return { ok: false, error: "Muitos cadastros a partir desta conexão. Tente mais tarde." };

  const [plan] = await db.select().from(plans).where(and(eq(plans.id, d.planId), eq(plans.active, true))).limit(1);
  if (!plan) return { ok: false, error: "Plano indisponível.", fieldErrors: { planId: "Escolha um plano disponível." } };

  const passwordHash = await hashPassword(d.password);
  let userId = "";
  try {
    await db.transaction(async (tx) => {
      const base = slugify(d.businessName) || "espaco";
      const [tenant] = await tx
        .insert(tenants)
        .values({
          name: d.businessName,
          slug: `${base}-${randomSuffix(4)}`,
          document: d.document || null,
          email: d.email,
          phone: d.phone,
          whatsapp: d.phone,
          city: d.city,
          state: d.state,
          planId: plan.id,
          subscriptionStatus: "trial",
          trialEndsAt: new Date(Date.now() + 14 * 86400_000),
          cancelPolicy:
            "Cancelamentos com mais de 15 dias de antecedência têm o sinal devolvido integralmente. Entre 15 e 7 dias, 50% do sinal é devolvido. Com menos de 7 dias, o sinal não é devolvido.",
        })
        .returning({ id: tenants.id });
      const [u] = await tx
        .insert(users)
        .values({ name: d.name, email: d.email, phone: d.phone, passwordHash, role: "owner", tenantId: tenant!.id })
        .returning({ id: users.id });
      userId = u!.id;
    });
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, error: "Este e-mail já tem cadastro.", fieldErrors: { email: "Este e-mail já tem cadastro. Faça login." } };
    throw e;
  }
  await createSession(userId);
  redirect("/painel?bem-vindo=1");
}

const customerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  document: z
    .string()
    .optional()
    .transform((v) => onlyDigits(v))
    .refine((v) => v === "" || v.length === 11, "CPF deve ter 11 dígitos."),
  password: passwordSchema,
  terms: z.literal("on", { message: "É preciso aceitar os termos de uso." }),
});

export async function registerCustomerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const raw = formObject(fd);
  const parsed = customerSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const { ip } = await clientInfo();
  if (!(await rateLimit(`register:${ip}`, 6, 3600))) return { ok: false, error: "Muitos cadastros a partir desta conexão. Tente mais tarde." };
  try {
    const [u] = await db
      .insert(users)
      .values({ name: d.name, email: d.email, phone: d.phone, document: d.document || null, passwordHash: await hashPassword(d.password), role: "customer" })
      .returning({ id: users.id });
    await createSession(u!.id);
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, error: "Este e-mail já tem cadastro.", fieldErrors: { email: "Este e-mail já tem cadastro. Faça login." } };
    throw e;
  }
  redirect(safeNext(raw.next) ?? "/minha-conta");
}

const tokenHash = (t: string) => createHash("sha256").update(t).digest("hex");

export async function forgotPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ email: emailSchema }).safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  if (!mailConfigured()) {
    return { ok: false, error: "A recuperação por e-mail ainda não foi ativada nesta instalação. Fale com o suporte da plataforma." };
  }
  const { ip } = await clientInfo();
  if (!(await rateLimit(`forgot:${ip}`, 5, 3600))) return { ok: false, error: "Muitas solicitações. Tente mais tarde." };
  const [user] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (user) {
    const token = randomBytes(32).toString("base64url");
    await db.insert(passwordResets).values({ id: tokenHash(token), userId: user.id, expiresAt: new Date(Date.now() + 3600_000) });
    const url = `${process.env.APP_URL ?? "http://localhost:3000"}/redefinir-senha?token=${token}`;
    await sendEmail(
      parsed.data.email,
      "Redefinir sua senha — Meu Cantinho",
      `<p>Olá, ${user.name.split(" ")[0]}.</p><p>Para criar uma nova senha, acesse o link abaixo (válido por 1 hora):</p><p><a href="${url}">${url}</a></p><p>Se você não pediu, ignore este e-mail.</p>`,
    );
  }
  return { ok: true, message: "Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha." };
}

export async function resetPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({ token: z.string().min(20), password: passwordSchema, confirm: z.string() })
    .refine((d) => d.password === d.confirm, { message: "As senhas não conferem.", path: ["confirm"] })
    .safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const [row] = await db
    .select()
    .from(passwordResets)
    .where(and(eq(passwordResets.id, tokenHash(parsed.data.token)), gt(passwordResets.expiresAt, new Date()), isNull(passwordResets.usedAt)))
    .limit(1);
  if (!row) return { ok: false, error: "Este link expirou ou já foi usado. Peça um novo." };
  await db.update(users).set({ passwordHash: await hashPassword(parsed.data.password) }).where(eq(users.id, row.userId));
  await db.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, row.id));
  await destroyUserSessions(row.userId);
  redirect("/entrar?senha=redefinida");
}

export async function changePasswordAction(userId: string, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({ current: z.string().min(1, "Informe a senha atual."), password: passwordSchema, confirm: z.string() })
    .refine((d) => d.password === d.confirm, { message: "As senhas não conferem.", path: ["confirm"] })
    .safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u || !(await verifyPassword(parsed.data.current, u.passwordHash))) return { ok: false, error: "Senha atual incorreta.", fieldErrors: { current: "Senha atual incorreta." } };
  await db.update(users).set({ passwordHash: await hashPassword(parsed.data.password) }).where(eq(users.id, userId));
  return { ok: true, message: "Senha alterada." };
}

