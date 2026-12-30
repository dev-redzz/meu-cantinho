"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { Bell, ChevronDown, Home, LogOut, Menu, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { NotificationItem } from "@/components/panel/shell";

const NAV = [
  { href: "/minha-conta", label: "Início", exact: true },
  { href: "/minha-conta/reservas", label: "Minhas reservas" },
  { href: "/minha-conta/favoritos", label: "Favoritos" },
  { href: "/minha-conta/pagamentos", label: "Pagamentos" },
  { href: "/minha-conta/contratos", label: "Contratos" },
  { href: "/minha-conta/dados", label: "Meus dados" },
];

export function CustomerShell({ user, notifications, unread, logoutAction, children }: { user: { name: string; email: string }; notifications: NotificationItem[]; unread: number; logoutAction: () => Promise<void>; children: React.ReactNode }) {
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const [bell, setBell] = useState(false);
  const [mobile, setMobile] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { setMobile(false); setMenu(false); setBell(false); }, [pathname]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) { setMenu(false); setBell(false); } };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const active = (n: (typeof NAV)[number]) => (n.exact ? pathname === n.href : pathname.startsWith(n.href) && !(n.href === "/minha-conta/reservas" && false));
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-4 px-4 sm:px-6">
          <Logo size="sm" />
          <span className="hidden rounded-md border border-line px-2 py-0.5 text-xs font-medium text-ink sm:inline">Área do Cliente</span>
          <nav className="mx-auto hidden items-center gap-1 lg:flex" aria-label="Área do cliente">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={active(n) ? "page" : undefined} className={cn("rounded-lg px-3.5 py-2 text-[15px]", active(n) ? "bg-brand-50 font-medium text-brand-700" : "text-ink/80 hover:bg-canvas")}>{n.label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1" ref={ref}>
            <div className="relative">
              <button onClick={() => { setBell((v) => !v); setMenu(false); }} className="relative rounded-lg p-2 text-muted hover:bg-canvas" aria-label="Notificações" aria-expanded={bell}>
                <Bell className="size-5" />
                {unread > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-brand-600 ring-2 ring-white" />}
              </button>
              {bell && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-line bg-white shadow-lift">
                  <p className="border-b border-line px-4 py-3 font-semibold">Notificações</p>
                  <ul className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">Nada por aqui ainda.</li>}
                    {notifications.map((n) => (
                      <li key={n.id} className="border-b border-line last:border-0">
                        <Link href={n.link ?? "/minha-conta/notificacoes"} className="block px-4 py-3 hover:bg-canvas">
                          <span className={cn("block text-sm", !n.read && "font-semibold")}>{n.title}</span>
                          <span className="block truncate text-xs text-muted">{n.body}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link href="/minha-conta/notificacoes" className="block border-t border-line py-2.5 text-center text-sm font-medium text-brand-600">Ver todas</Link>
                </div>
              )}
            </div>
            <div className="relative">
              <button onClick={() => { setMenu((v) => !v); setBell(false); }} className="flex items-center gap-2 rounded-lg p-1 hover:bg-canvas" aria-expanded={menu}>
                <Avatar name={user.name} className="size-8 text-xs" />
                <span className="hidden text-left sm:block"><span className="block max-w-36 truncate text-sm font-semibold">{user.name}</span><span className="block text-xs text-muted">Cliente</span></span>
                <ChevronDown className="size-4 text-muted" />
              </button>
              {menu && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-line bg-white p-1.5 shadow-lift">
                  <p className="truncate px-3 py-2 text-xs text-muted">{user.email}</p>
                  <Link href="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-canvas"><Home className="size-4" /> Explorar espaços</Link>
                  <form action={logoutAction}><button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-bad hover:bg-bad-bg"><LogOut className="size-4" /> Sair</button></form>
                </div>
              )}
            </div>
            <button className="rounded-lg p-2 lg:hidden" onClick={() => setMobile((v) => !v)} aria-label="Menu">{mobile ? <X className="size-5" /> : <Menu className="size-5" />}</button>
          </div>
        </div>
        {mobile && (
          <nav className="flex flex-col border-t border-line px-4 py-2 lg:hidden">
            {NAV.map((n) => <Link key={n.href} href={n.href} className={cn("rounded-lg px-3 py-2.5", active(n) ? "font-medium text-brand-700" : "text-ink")}>{n.label}</Link>)}
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
