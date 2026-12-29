"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, MotionConfig } from "motion/react";
import { ArrowLeft, CalendarCheck, FileText, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/ui/logo";

const ease = [0.22, 1, 0.36, 1] as const;

export function AuthShell({ children, title, subtitle, wide }: { children: React.ReactNode; title: string; subtitle: string; wide?: boolean }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid min-h-dvh bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <aside className="relative hidden overflow-hidden bg-navy-950 lg:block">
          <motion.div className="absolute inset-0" initial={{ scale: 1.1, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1.6, ease }}>
            <Image src="/img/hero.jpg" alt="" fill priority sizes="50vw" className="object-cover" />
          </motion.div>
          <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/55 to-navy-950/10" />
          <svg className="pointer-events-none absolute -bottom-24 -left-24 h-[420px] w-[140%]" viewBox="0 0 800 300" fill="none" aria-hidden>
            <motion.path
              d="M20 60 C 80 300, 520 300, 790 20"
              stroke="#1a6dff"
              strokeWidth="16"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.4, ease, delay: 0.5 }}
            />
          </svg>
          <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
            <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease, delay: 0.3 }}>
              <Logo tone="light" href="/" />
            </motion.div>
            <div className="max-w-lg text-white">
              <motion.h2 className="font-display text-[44px] leading-[1.05] font-semibold tracking-tight" initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.6 }}>
                Bem-vindo ao Meu Cantinho
              </motion.h2>
              <motion.p className="mt-3 text-lg text-white/80" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.75 }}>
                Reservas, pagamentos e contratos do seu espaço em um só lugar.
              </motion.p>
              <motion.ul
                className="mt-8 grid gap-3 text-sm text-white/85"
                initial="hidden"
                animate="show"
                variants={{ hidden: {}, show: { transition: { staggerChildren: 0.1, delayChildren: 0.95 } } }}
              >
                {[
                  [CalendarCheck, "Calendário sem reservas em conflito"],
                  [FileText, "Contratos e comprovantes em PDF"],
                  [ShieldCheck, "Dados protegidos e separados por empresa"],
                ].map(([Icon, text]) => {
                  const I = Icon as typeof CalendarCheck;
                  return (
                    <motion.li key={text as string} variants={{ hidden: { opacity: 0, x: -12 }, show: { opacity: 1, x: 0, transition: { duration: 0.5, ease } } }} className="flex items-center gap-3">
                      <span className="grid size-8 place-items-center rounded-lg bg-white/10 backdrop-blur"><I className="size-4" /></span>
                      {text as string}
                    </motion.li>
                  );
                })}
              </motion.ul>
            </div>
          </div>
        </aside>

        <main className="flex min-h-dvh flex-col">
          <div className="flex items-center justify-between px-6 py-5 sm:px-10">
            <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink">
              <ArrowLeft className="size-4" /> Voltar ao site
            </Link>
            <span className="lg:hidden"><Logo size="sm" href={null} /></span>
          </div>
          <div className="flex flex-1 justify-center px-6 pb-10 sm:px-10 lg:items-center">
            <motion.div
              className={wide ? "w-full max-w-[520px]" : "w-full max-w-[420px]"}
              initial="hidden"
              animate="show"
              variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.25 } } }}
            >
              <motion.h1 variants={item} className="font-display text-[32px] leading-tight font-semibold tracking-tight text-ink">
                {title}
              </motion.h1>
              <motion.p variants={item} className="mt-2 text-[15px] text-muted">
                {subtitle}
              </motion.p>
              <motion.div variants={item} className="mt-8">
                {children}
              </motion.div>
            </motion.div>
          </div>
          <p className="px-6 pb-6 text-center text-xs text-muted sm:px-10">
            © {new Date().getFullYear()} Meu Cantinho · <Link href="/termos" className="hover:text-ink">Termos</Link> · <Link href="/privacidade" className="hover:text-ink">Privacidade</Link>
          </p>
        </main>
      </div>
    </MotionConfig>
  );
}

const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease } },
};
