"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { Lock, Mail } from "lucide-react";
import { ActionForm, Field, Checkbox, Input, SubmitButton } from "@/components/ui/form";
import { loginAction } from "@/app/(auth)/actions";
import { cn } from "@/lib/utils";
import { GoogleButton } from "./google-button";

export function LoginForm({ initialTab, next, google, notice }: { initialTab: "proprietario" | "cliente"; next?: string; google: boolean; notice?: string }) {
  const [tab, setTab] = useState(initialTab);
  return (
    <div>
      <div role="tablist" aria-label="Tipo de acesso" className="relative grid grid-cols-2 rounded-xl bg-canvas p-1">
        {(["proprietario", "cliente"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn("relative z-10 h-10 rounded-lg text-[15px] font-medium transition-colors", tab === t ? "text-white" : "text-muted hover:text-ink")}
          >
            {tab === t && <motion.span layoutId="tab-pill" className="absolute inset-0 -z-10 rounded-lg bg-brand-600 shadow" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            {t === "proprietario" ? "Proprietário / Empresa" : "Cliente"}
          </button>
        ))}
      </div>

      {notice && <p className="mt-5 rounded-lg bg-ok-bg px-3 py-2 text-sm text-ok">{notice}</p>}

      <ActionForm action={loginAction} className="mt-6 space-y-4">
        {next && <input type="hidden" name="next" value={next} />}
        <Field label={tab === "proprietario" ? "E-mail ou CPF / CNPJ" : "E-mail ou CPF"} name="login">
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted" />
            <input id="login" name="login" autoComplete="username" required className="input pl-10" placeholder="Digite seu e-mail ou documento" />
          </div>
        </Field>
        <Field label="Senha" name="password">
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-4.5 -translate-y-1/2 text-muted" />
            <Input id="password" name="password" type="password" autoComplete="current-password" required className="pl-10" placeholder="Sua senha" />
          </div>
        </Field>
        <div className="flex items-center justify-between gap-3">
          <Checkbox name="remember" label="Lembrar-me" defaultChecked />
          <Link href="/esqueci-senha" className="text-sm font-medium text-brand-600 hover:text-brand-700">
            Esqueceu a senha?
          </Link>
        </div>
        <SubmitButton size="lg" className="w-full" pendingText="Entrando...">
          Entrar
        </SubmitButton>
      </ActionForm>

      {google && <GoogleButton tipo={tab} />}

      <p className="mt-6 text-center text-sm text-muted">
        Não tem uma conta?{" "}
        {tab === "proprietario" ? (
          <Link href="/cadastro" className="font-medium text-brand-600 hover:text-brand-700">
            Cadastre seu espaço
          </Link>
        ) : (
          <Link href={`/criar-conta?tipo=cliente${next ? `&next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-brand-600 hover:text-brand-700">
            Crie sua conta de cliente
          </Link>
        )}
      </p>
    </div>
  );
}
