"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { CustomerRegisterForm, OwnerRegisterForm } from "./register-forms";
import { GoogleButton } from "./google-button";

type PlanOpt = { id: string; name: string; priceCents: number; description: string; maxSpaces: number | null };
type Tab = "proprietario" | "cliente";

export function SignupTabs({
  initialTab,
  plans,
  defaults,
  next,
  google,
}: {
  initialTab: Tab;
  plans: PlanOpt[];
  defaults: { name?: string; email?: string; plan?: string };
  next?: string;
  google: boolean;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  return (
    <div>
      <div role="tablist" aria-label="Tipo de conta" className="relative grid grid-cols-2 rounded-xl bg-canvas p-1">
        {(["proprietario", "cliente"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn("relative z-10 h-10 rounded-lg text-[15px] font-medium transition-colors", tab === t ? "text-white" : "text-muted hover:text-ink")}
          >
            {tab === t && <motion.span layoutId="signup-pill" className="absolute inset-0 -z-10 rounded-lg bg-brand-600 shadow" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            {t === "proprietario" ? "Proprietário / Empresa" : "Cliente"}
          </button>
        ))}
      </div>

      <p className="mt-4 text-sm text-muted">
        {tab === "proprietario"
          ? "Anuncie seus espaços, receba pedidos e organize reservas e finanças. 14 dias grátis."
          : "Reserve chácaras, sítios e salões e acompanhe pagamentos e contratos."}
      </p>

      <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="mt-5">
        {tab === "proprietario" ? <OwnerRegisterForm plans={plans} defaults={defaults} /> : <CustomerRegisterForm next={next} />}
        {google && !(tab === "proprietario" && defaults.email) && (
          <GoogleButton tipo={tab} label={tab === "proprietario" ? "Preencher com Google" : "Continuar com Google"} />
        )}
      </motion.div>

      <p className="mt-6 text-center text-sm text-muted">
        Já tem conta?{" "}
        <Link href={`/entrar?tipo=${tab}${next ? `&next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-brand-600 hover:text-brand-700">
          Entrar
        </Link>
      </p>
    </div>
  );
}
