"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bell, Building2, CalendarDays, ChevronDown, CreditCard, FileText, Home, LayoutGrid, LogOut, Menu, Receipt, Search,
  Settings, ShieldCheck, Users, UserCog, Wallet, X, Layers3, MapPinned,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const ICONS = {
  dashboard: LayoutGrid, spaces: Home, calendar: CalendarDays, clients: Users, finance: Wallet, contracts: FileText,
  subscription: CreditCard, settings: Settings, team: UserCog, bell: Bell, building: Building2, plans: Layers3,
  receipt: Receipt, shield: ShieldCheck, map: MapPinned,
};
export type IconKey = keyof typeof ICONS;
export type NavItem = { href: string; label: string; icon: IconKey; exact?: boolean; badge?: number };
export type NotificationItem = { id: string; title: string; body: string; link: string | null; createdAt: string; read: boolean };

export function Shell({
  nav, subtitle, user, roleLabel, notifications, unread, logoutAction, searchAction, searchPlaceholder, children, banner, notificationsHref,
}: {
  nav: NavItem[];
  subtitle: string;
  user: { name: string; email: string };
  roleLabel: string;
  notifications: NotificationItem[];
  unread: number;
  logoutAction: () => Promise<void>;
  searchAction?: string;
  searchPlaceholder?: string;
  children: React.ReactNode;
  banner?: React.ReactNode;
  notificationsHref: string;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => setMobileOpen(false), [pathname]);

  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-5 py-5">
        <Logo href={nav[0]?.href ?? "/"} subtitle={subtitle} />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menu principal">
        {nav.map((item) => {
          const Icon = ICONS[item.icon];
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition",
                active ? "bg-brand-600 font-medium text-white shadow-[0_8px_18px_-10px_rgb(11_95_232/0.8)]" : "text-ink/80 hover:bg-canvas hover:text-ink",
              )}
            >
              <Icon className="size-[19px]" strokeWidth={1.8} />
              <span className="flex-1">{item.label}</span>
              {item.badge ? (
                <span className={cn("rounded-full px-1.5 text-xs font-semibold", active ? "bg-white/25" : "bg-brand-600 text-white")}>{item.badge}</span>
              ) : null}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
          <Avatar name={user.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
            <p className="truncate text-xs text-muted">{roleLabel}</p>
          </div>
          <form action={logoutAction}>
            <button className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink" aria-label="Sair" title="Sair">
              <LogOut className="size-[18px]" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] border-r border-line bg-white lg:block">{sidebar}</aside>
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div className="absolute inset-0 bg-navy-950/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
            <motion.aside className="absolute inset-y-0 left-0 w-[280px] bg-white" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", damping: 30, stiffness: 300 }}>
              <button onClick={() => setMobileOpen(false)} className="absolute top-4 right-3 rounded-lg p-1.5 text-muted" aria-label="Fechar menu">
                <X className="size-5" />
              </button>
              {sidebar}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
          <button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-ink lg:hidden" aria-label="Abrir menu">
            <Menu className="size-5" />
          </button>
          {searchAction ? (
            <form action={searchAction} className="relative hidden max-w-sm flex-1 sm:block" role="search">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
              <input name="q" placeholder={searchPlaceholder} className="input h-10 pl-9 text-sm" aria-label="Buscar" />
            </form>
          ) : <div className="flex-1" />}
          <div className="ml-auto flex items-center gap-2">
            <NotificationsMenu items={notifications} unread={unread} href={notificationsHref} />
            <UserMenu user={user} roleLabel={roleLabel} logoutAction={logoutAction} settingsHref={nav.find((n) => n.icon === "settings")?.href} />
          </div>
        </header>
        {banner}
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

function useClickOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [open, close]);
  return ref;
}

function NotificationsMenu({ items, unread, href }: { items: NotificationItem[]; unread: number; href: string }) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} className="relative rounded-lg p-2 text-muted hover:bg-canvas hover:text-ink" aria-label={`Notificações${unread ? `, ${unread} não lidas` : ""}`} aria-expanded={open}>
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-brand-600 ring-2 ring-white" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }} className="absolute right-0 mt-2 w-[340px] overflow-hidden rounded-xl border border-line bg-white shadow-lift">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="font-semibold text-ink">Notificações</p>
              {unread > 0 && <span className="text-xs text-muted">{unread} não lidas</span>}
            </div>
            <ul className="max-h-[360px] overflow-y-auto">
              {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">Nenhuma notificação por enquanto.</li>}
              {items.map((n) => (
                <li key={n.id} className="border-b border-line last:border-0">
                  <Link href={n.link ?? href} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-3 hover:bg-canvas">
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-brand-600")} />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink">{n.title}</span>
                      {n.body && <span className="block truncate text-[13px] text-muted">{n.body}</span>}
                      <span className="mt-0.5 block text-xs text-muted/80">{n.createdAt}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href={href} onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-sm font-medium text-brand-600 hover:bg-canvas">
              Ver todas
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function UserMenu({ user, roleLabel, logoutAction, settingsHref }: { user: { name: string; email: string }; roleLabel: string; logoutAction: () => Promise<void>; settingsHref?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-2.5 rounded-lg py-1 pr-1.5 pl-1 hover:bg-canvas" aria-expanded={open} aria-haspopup="menu">
        <Avatar name={user.name} className="size-8 text-xs" />
        <span className="hidden text-left sm:block">
          <span className="block max-w-40 truncate text-sm font-semibold text-ink">{user.name}</span>
          <span className="block text-xs text-muted">{roleLabel}</span>
        </span>
        <ChevronDown className="size-4 text-muted" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }} className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-lift">
            <div className="px-3 py-2">
              <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <div className="my-1 h-px bg-line" />
            {settingsHref && (
              <Link href={settingsHref} onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-canvas">
                <Settings className="size-4" /> Configurações
              </Link>
            )}
            <Link href="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-canvas">
              <Home className="size-4" /> Ver site público
            </Link>
            <form action={logoutAction}>
              <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-bad hover:bg-bad-bg">
                <LogOut className="size-4" /> Sair
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
