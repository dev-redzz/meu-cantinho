"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, MotionConfig } from "motion/react";
import { Headset, Layers, Lock } from "lucide-react";
import { Logo } from "@/components/ui/logo";

const ease = [0.22, 1, 0.36, 1] as const;

export function AuthShell({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle: string }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid min-h-dvh lg:grid-cols-[1fr_1fr]">
        <aside className="relative hidden overflow-hidden lg:block">
          <motion.div className="absolute inset-0" initial={{ scale: 1.12, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1.4, ease }}>
            <Image src="/img/hero.jpg" alt="Área de piscina de uma chácara" fill priority sizes="50vw" className="object-cover" />
          </motion.div>
          <div className="absolute inset-0 bg-gradient-to-b from-navy-950/55 via-navy-900/45 to-navy-950/80" />
          <motion.div
            className="absolute inset-0 bg-navy-900"
            initial={{ clipPath: "circle(150% at 0% 100%)" }}
            animate={{ clipPath: "circle(0% at 0% 100%)" }}
            transition={{ duration: 1.1, ease, delay: 0.15 }}
          />
          <svg className="pointer-events-none absolute -bottom-10 -left-10 h-[60%] w-[120%]" viewBox="0 0 800 300" fill="none" aria-hidden>
            <motion.path
              d="M20 120 C 60 300, 520 300, 790 40"
              stroke="url(#sw)"
              strokeWidth="22"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.9 }}
              transition={{ duration: 1.3, ease, delay: 0.7 }}
            />
            <defs>
              <linearGradient id="sw" x1="0" x2="1">
                <stop offset="0" stopColor="#1a6dff" />
                <stop offset="1" stopColor="#4d8fff" stopOpacity="0.3" />
              </linearGradient>
            </defs>
          </svg>
          <div className="relative flex h-full flex-col items-center justify-center px-12 text-center text-white">
            <motion.div initial={{ opacity: 0, y: 24, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.8, ease, delay: 0.9 }}>
              <Logo tone="light" size="lg" href={null} />
            </motion.div>
            <motion.h2
              className="mt-8 max-w-md font-display text-5xl leading-[1.05] font-semibold tracking-tight"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease, delay: 1.1 }}
            >
              Bem-vindo ao Meu Cantinho
            </motion.h2>
            <motion.p className="mt-4 text-lg text-white/85" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 1.35 }}>
              Gerencie seus espaços e reservas com segurança.
            </motion.p>
            <motion.ul
              className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-white/80"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 1.55 }}
            >
              <li className="flex items-center gap-1.5"><Lock className="size-4" /> Acesso seguro</li>
              <li className="flex items-center gap-1.5"><Layers className="size-4" /> Gestão unificada</li>
              <li className="flex items-center gap-1.5"><Headset className="size-4" /> Suporte dedicado</li>
            </motion.ul>
          </div>
        </aside>

        <main className="relative flex flex-col bg-white">
          <div className="flex justify-end p-5">
            <Link href="/" className="rounded-lg border border-line px-3 py-1.5 text-sm text-muted transition hover:text-ink">
              Voltar ao site
            </Link>
          </div>
          <div className="flex flex-1 items-start justify-center px-6 pb-12 sm:items-center">
            <motion.div
              className="w-full max-w-[420px]"
              initial="hidden"
              animate="show"
              variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.35 } } }}
            >
              <motion.div variants={item} className="flex justify-center">
                <Logo size="md" />
              </motion.div>
              <motion.h1 variants={item} className="mt-7 text-center font-display text-[30px] font-semibold tracking-tight text-ink">
                {title}
              </motion.h1>
              <motion.p variants={item} className="mt-1.5 text-center text-[15px] text-muted">
                {subtitle}
              </motion.p>
              <motion.div variants={item} className="mt-7">
                {children}
              </motion.div>
            </motion.div>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}

const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease } },
};
