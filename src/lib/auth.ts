import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users, tenants, plans, type StaffPermissions, type PlanFeatures } from "@/db/schema";
import { clientInfo } from "./request";

export const SESSION_COOKIE = "mc_session";
const SESSION_DAYS = 30;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string, opts: { setCookie?: boolean } = {}) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  const { ip, userAgent } = await clientInfo();
  await db.insert(sessions).values({ id: hashToken(token), userId, expiresAt, ip, userAgent });
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userId));
  if (opts.setCookie !== false) {
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
  }
  return { token, expiresAt };
}

export function sessionCookieOptions(expires?: Date) {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", ...(expires && { expires }) };
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
  jar.delete(SESSION_COOKIE);
}

export async function destroyUserSessions(userId: string) {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  document: string | null;
  role: "superadmin" | "owner" | "staff" | "customer";
  tenantId: string | null;
  permissions: StaffPermissions | null;
};

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      document: users.document,
      role: users.role,
      tenantId: users.tenantId,
      permissions: users.permissions,
      active: users.active,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  const u = rows[0];
  if (!u || !u.active) return null;
  const { active: _a, ...rest } = u;
  return rest;
});

export function homeFor(role: SessionUser["role"]) {
  if (role === "superadmin") return "/admin";
  if (role === "customer") return "/minha-conta";
  return "/painel";
}

export async function requireUser(roles?: SessionUser["role"][]) {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar");
  if (roles && !roles.includes(user.role)) redirect(homeFor(user.role));
  return user;
}

export async function requireSuperadmin() {
  return requireUser(["superadmin"]);
}

export async function requireCustomer() {
  return requireUser(["customer"]);
}

export type PermissionKey = keyof StaffPermissions;

export const FULL_FEATURES: PlanFeatures = {
  reports: true,
  contracts: true,
  publicPage: true,
  staff: true,
  advancedReports: true,
  whatsapp: true,
  featured: true,
};

export const getTenantContext = cache(async () => {
  const user = await getCurrentUser();
  if (!user || (user.role !== "owner" && user.role !== "staff") || !user.tenantId) return null;
  const rows = await db
    .select({ tenant: tenants, plan: plans })
    .from(tenants)
    .leftJoin(plans, eq(plans.id, tenants.planId))
    .where(eq(tenants.id, user.tenantId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const trialActive =
    row.tenant.subscriptionStatus === "trial" && row.tenant.trialEndsAt && row.tenant.trialEndsAt > new Date();
  // Durante o período de teste o proprietário experimenta todos os recursos do plano escolhido.
  const features: PlanFeatures = row.plan?.features ?? FULL_FEATURES;
  return { user, tenant: row.tenant, plan: row.plan, features, trialActive: Boolean(trialActive) };
});

export type TenantContext = NonNullable<Awaited<ReturnType<typeof getTenantContext>>>;

export function can(ctx: TenantContext, perm: PermissionKey) {
  if (ctx.user.role === "owner") return true;
  return Boolean(ctx.user.permissions?.[perm]);
}

/** Garante usuário do painel (dono ou funcionário) e retorna o contexto isolado da empresa. */
export async function requireTenant(perm?: PermissionKey) {
  const user = await requireUser(["owner", "staff"]);
  const ctx = await getTenantContext();
  if (!ctx) redirect("/entrar");
  if (ctx.tenant.status === "suspended") redirect("/conta-suspensa");
  if (perm && !can(ctx, perm)) redirect("/painel?sem-permissao=1");
  void user;
  return ctx;
}

export async function requireFeature(ctx: TenantContext, feature: keyof PlanFeatures) {
  if (!ctx.features[feature]) redirect(`/painel/assinatura?recurso=${feature}`);
}
