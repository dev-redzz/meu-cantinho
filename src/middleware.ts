import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/painel", "/admin", "/minha-conta"];

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`)) && !req.cookies.get("mc_session")) {
    const url = new URL("/entrar", req.url);
    url.searchParams.set("next", pathname + search);
    if (pathname.startsWith("/minha-conta")) url.searchParams.set("tipo", "cliente");
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/painel/:path*", "/admin/:path*", "/minha-conta/:path*"] };
