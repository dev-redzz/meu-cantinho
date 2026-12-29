import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, homeFor, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { hashPassword } from "@/lib/password";

export async function GET(req: NextRequest) {
  const appUrl = process.env.APP_URL ?? req.nextUrl.origin;
  const fail = () => NextResponse.redirect(new URL("/entrar?erro=google", appUrl));
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const [savedState, tipo] = (req.cookies.get("mc_oauth")?.value ?? "").split(".");
  if (!code || !state || !savedState || state !== savedState) return fail();

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${appUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!tokenRes.ok) return fail();
    const { access_token } = (await tokenRes.json()) as { access_token: string };
    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${access_token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!infoRes.ok) return fail();
    const info = (await infoRes.json()) as { email?: string; email_verified?: boolean; name?: string };
    if (!info.email || !info.email_verified) return fail();
    const email = info.email.toLowerCase();

    let [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user) {
      if (tipo !== "cliente") {
        const url = new URL("/cadastro", appUrl);
        url.searchParams.set("email", email);
        if (info.name) url.searchParams.set("nome", info.name);
        return NextResponse.redirect(url);
      }
      [user] = await db
        .insert(users)
        .values({ name: info.name || email.split("@")[0]!, email, role: "customer", passwordHash: await hashPassword(randomBytes(24).toString("hex")) })
        .returning();
    }
    if (!user!.active) return fail();
    const { token, expiresAt } = await createSession(user!.id, { setCookie: false });
    const res = NextResponse.redirect(new URL(homeFor(user!.role), appUrl));
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
    res.cookies.delete("mc_oauth");
    return res;
  } catch {
    return fail();
  }
}
