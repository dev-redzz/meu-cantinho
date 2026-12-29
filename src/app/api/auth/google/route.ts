import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";

export async function GET(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const appUrl = process.env.APP_URL ?? req.nextUrl.origin;
  if (!clientId) return NextResponse.redirect(new URL("/entrar", appUrl));
  const tipo = req.nextUrl.searchParams.get("tipo") === "cliente" ? "cliente" : "proprietario";
  const state = randomBytes(24).toString("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${appUrl}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set("mc_oauth", `${state}.${tipo}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
