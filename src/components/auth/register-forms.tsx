"use client";

import Link from "next/link";
import { ActionForm, Field, Input, Select, Checkbox, SubmitButton } from "@/components/ui/form";
import { registerCustomerAction, registerOwnerAction, forgotPasswordAction, resetPasswordAction } from "@/app/(auth)/actions";
import { UFS, brl, cn } from "@/lib/utils";

type PlanOpt = { id: string; name: string; priceCents: number; description: string; maxSpaces: number | null };

export function OwnerRegisterForm({ plans, defaults }: { plans: PlanOpt[]; defaults: { name?: string; email?: string; plan?: string } }) {
  const initialPlan = plans.find((p) => p.id === defaults.plan || p.name.toLowerCase() === defaults.plan)?.id ?? plans[1]?.id ?? plans[0]?.id;
  return (
    <ActionForm action={registerOwnerAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Seu nome" name="name" className="sm:col-span-2">
          <Input name="name" autoComplete="name" defaultValue={defaults.name} required />
        </Field>
        <Field label="E-mail" name="email">
          <Input name="email" type="email" autoComplete="email" defaultValue={defaults.email} required />
        </Field>
        <Field label="WhatsApp" name="phone">
          <Input name="phone" inputMode="tel" placeholder="(99) 99999-9999" required />
        </Field>
        <Field label="Nome do negócio" name="businessName" className="sm:col-span-2">
          <Input name="businessName" placeholder="Ex.: Chácara Recanto do Sol" required />
        </Field>
        <Field label="CPF ou CNPJ" name="document" hint="Opcional, aparece nos contratos.">
          <Input name="document" inputMode="numeric" />
        </Field>
        <div className="grid grid-cols-[1fr_90px] gap-3">
          <Field label="Cidade" name="city">
            <Input name="city" required />
          </Field>
          <Field label="UF" name="state">
            <Select name="state" defaultValue="" required>
              <option value="" disabled>—</option>
              {UFS.map((u) => <option key={u}>{u}</option>)}
            </Select>
          </Field>
        </div>
      </div>
      <Field label="Plano" name="planId" hint="14 dias grátis. Você pode trocar de plano depois.">
        <div className="grid gap-2">
          {plans.map((p) => (
            <label key={p.id} className={cn("flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 transition has-checked:border-brand-500 has-checked:bg-brand-50")}>
              <span className="flex items-center gap-3">
                <input type="radio" name="planId" value={p.id} defaultChecked={p.id === initialPlan} className="accent-brand-600" />
                <span>
                  <span className="block text-sm font-semibold text-ink">{p.name}</span>
                  <span className="block text-[13px] text-muted">{p.maxSpaces ? `Até ${p.maxSpaces} espaços` : "Espaços ilimitados"}</span>
                </span>
              </span>
              <span className="text-sm font-semibold text-ink">{brl(p.priceCents)}<span className="font-normal text-muted">/mês</span></span>
            </label>
          ))}
        </div>
      </Field>
      <Field label="Senha" name="password" hint="Mínimo de 8 caracteres, com letras e números.">
        <Input name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field name="terms">
        <Checkbox name="terms" label={<span>Li e aceito os <Link href="/termos" target="_blank" className="text-brand-600 underline">termos de uso</Link> e a <Link href="/privacidade" target="_blank" className="text-brand-600 underline">política de privacidade</Link>.</span>} />
      </Field>
      <SubmitButton size="lg" className="w-full" pendingText="Criando sua conta...">Criar conta e começar</SubmitButton>
      <p className="text-center text-sm text-muted">
        Já tem conta? <Link href="/entrar" className="font-medium text-brand-600">Entrar</Link>
      </p>
    </ActionForm>
  );
}

export function CustomerRegisterForm({ next }: { next?: string }) {
  return (
    <ActionForm action={registerCustomerAction} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Nome completo" name="name">
        <Input name="name" autoComplete="name" required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="E-mail" name="email">
          <Input name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label="Celular / WhatsApp" name="phone">
          <Input name="phone" inputMode="tel" placeholder="(99) 99999-9999" required />
        </Field>
      </div>
      <Field label="CPF" name="document" hint="Opcional agora; o proprietário pode pedir para o contrato.">
        <Input name="document" inputMode="numeric" />
      </Field>
      <Field label="Senha" name="password" hint="Mínimo de 8 caracteres, com letras e números.">
        <Input name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field name="terms">
        <Checkbox name="terms" label={<span>Aceito os <Link href="/termos" target="_blank" className="text-brand-600 underline">termos de uso</Link> e a <Link href="/privacidade" target="_blank" className="text-brand-600 underline">política de privacidade</Link>.</span>} />
      </Field>
      <SubmitButton size="lg" className="w-full" pendingText="Criando conta...">Criar minha conta</SubmitButton>
      <p className="text-center text-sm text-muted">
        Já tem conta? <Link href={`/entrar?tipo=cliente${next ? `&next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-brand-600">Entrar</Link>
      </p>
    </ActionForm>
  );
}

export function ForgotForm() {
  return (
    <ActionForm action={forgotPasswordAction} className="space-y-4" resetOnSuccess>
      <Field label="E-mail da conta" name="email">
        <Input name="email" type="email" autoComplete="email" required />
      </Field>
      <SubmitButton size="lg" className="w-full" pendingText="Enviando...">Enviar link de redefinição</SubmitButton>
      <p className="text-center text-sm text-muted"><Link href="/entrar" className="font-medium text-brand-600">Voltar para o login</Link></p>
    </ActionForm>
  );
}

export function ResetForm({ token }: { token: string }) {
  return (
    <ActionForm action={resetPasswordAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label="Nova senha" name="password" hint="Mínimo de 8 caracteres, com letras e números.">
        <Input name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="Confirme a nova senha" name="confirm">
        <Input name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton size="lg" className="w-full" pendingText="Salvando...">Salvar nova senha</SubmitButton>
    </ActionForm>
  );
}
