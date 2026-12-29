"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, PlusCircle, User, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Início" },
  { href: "/espacos", label: "Espaços" },
  { href: "/como-funciona", label: "Como funciona" },
  { href: "/para-proprietarios", label: "Para proprietários" },
  { href: "/contato", label: "Contato" },
];

export function SiteHeader({ account }: { account: { href: string; label: string } | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Logo size="md" />
        <nav className="mx-auto hidden items-center gap-1 lg:flex" aria-label="Principal">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={cn("rounded-full px-4 py-2 text-[15px] font-medium transition", active(l.href) ? "bg-brand-600 text-white" : "text-ink hover:bg-canvas")}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          {account ? (
            <Link href={account.href} className={buttonClass({ variant: "outline", className: "rounded-full" })}><User className="size-4" /> {account.label}</Link>
          ) : (
            <>
              <Link href="/entrar" className={buttonClass({ variant: "outline", className: "rounded-full px-5" })}><User className="size-4" /> Entrar</Link>
              <Link href="/cadastro" className={buttonClass({ className: "rounded-full px-5" })}><PlusCircle className="size-4" /> Cadastrar seu espaço</Link>
            </>
          )}
        </div>
        <button className="ml-auto rounded-lg p-2 lg:hidden" onClick={() => setOpen((v) => !v)} aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open}>
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-line bg-white px-4 pb-5 lg:hidden">
          <nav className="flex flex-col py-2" aria-label="Principal">
            {LINKS.map((l) => <Link key={l.href} href={l.href} className={cn("rounded-lg px-3 py-3 font-medium", active(l.href) ? "text-brand-600" : "text-ink")}>{l.label}</Link>)}
          </nav>
          <div className="grid gap-2">
            {account ? (
              <Link href={account.href} className={buttonClass({ variant: "outline" })}>{account.label}</Link>
            ) : (
              <>
                <Link href="/entrar" className={buttonClass({ variant: "outline" })}>Entrar</Link>
                <Link href="/cadastro" className={buttonClass({})}>Cadastrar seu espaço</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
