"use client";

import { useState } from "react";
import { KeyRound, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/overlay";
import { ActionForm, Field, Input, Select, Textarea, Checkbox, SubmitButton } from "@/components/ui/form";
import { savePlanAction, createChargeAction, updateSubscriptionAction, adminResetPasswordAction } from "@/app/admin/actions";
import { centsToInput } from "@/lib/utils";
import type { Plan } from "@/db/schema";

export function PlanButton({ plan }: { plan?: Plan }) {
  const [open, setOpen] = useState(false);
  const f = plan?.features;
  return (
    <>
      {plan ? <Button variant="secondary" className="w-full" onClick={() => setOpen(true)}><Pencil className="size-4" /> Editar plano</Button> : <Button variant="secondary" onClick={() => setOpen(true)}><Plus className="size-4" /> Novo plano</Button>}
      <Modal open={open} onClose={() => setOpen(false)} title={plan ? `Editar plano ${plan.name}` : "Novo plano"} size="max-w-xl">
        <ActionForm action={savePlanAction} className="space-y-4" onSuccess={() => setOpen(false)}>
          {plan && <input type="hidden" name="id" value={plan.id} />}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nome" name="name"><Input name="name" defaultValue={plan?.name} required /></Field>
            <Field label="Mensalidade (R$)" name="price"><Input name="price" inputMode="decimal" defaultValue={plan ? centsToInput(plan.priceCents) : ""} required /></Field>
          </div>
          <Field label="Descrição" name="description"><Textarea name="description" rows={2} defaultValue={plan?.description} /></Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Máx. espaços" name="maxSpaces" hint="Vazio = ilimitado"><Input name="maxSpaces" type="number" min={1} defaultValue={plan?.maxSpaces ?? ""} /></Field>
            <Field label="Máx. equipe" name="maxStaff"><Input name="maxStaff" type="number" min={0} defaultValue={plan?.maxStaff ?? 0} /></Field>
            <Field label="Ordem" name="sortOrder"><Input name="sortOrder" type="number" min={0} defaultValue={plan?.sortOrder ?? 0} /></Field>
          </div>
          <fieldset className="grid grid-cols-2 gap-2.5 rounded-xl border border-line p-4">
            <legend className="px-1 text-sm font-medium">Recursos incluídos</legend>
            <Checkbox name="reports" label="Relatórios financeiros" defaultChecked={f?.reports} />
            <Checkbox name="contracts" label="Contratos em PDF" defaultChecked={f?.contracts} />
            <Checkbox name="publicPage" label="Página do anfitrião" defaultChecked={f?.publicPage} />
            <Checkbox name="staff" label="Equipe e permissões" defaultChecked={f?.staff} />
            <Checkbox name="advancedReports" label="Exportar planilhas" defaultChecked={f?.advancedReports} />
            <Checkbox name="featured" label="Destaque no catálogo" defaultChecked={f?.featured} />
          </fieldset>
          <Checkbox name="active" label="Disponível para novos cadastros" defaultChecked={plan?.active ?? true} />
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><SubmitButton>Salvar plano</SubmitButton></div>
        </ActionForm>
      </Modal>
    </>
  );
}

export function ChargeButton({ tenants, defaultTenant, today }: { tenants: { id: string; name: string; price: number }[]; defaultTenant?: string; today: string }) {
  const [open, setOpen] = useState(false);
  const [tid, setTid] = useState(defaultTenant ?? tenants[0]?.id ?? "");
  const price = tenants.find((t) => t.id === tid)?.price ?? 0;
  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={!tenants.length}><Plus className="size-4" /> Nova cobrança</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nova cobrança de mensalidade">
        <ActionForm action={createChargeAction} className="space-y-4" onSuccess={() => setOpen(false)}>
          <Field label="Empresa" name="tenantId">
            <Select name="tenantId" value={tid} onChange={(e) => setTid(e.target.value)}>{tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Valor (R$)" name="amount"><Input key={tid} name="amount" inputMode="decimal" defaultValue={centsToInput(price)} /></Field>
            <Field label="Vencimento" name="dueDate"><Input name="dueDate" type="date" defaultValue={today} /></Field>
          </div>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><SubmitButton>Criar cobrança</SubmitButton></div>
        </ActionForm>
      </Modal>
    </>
  );
}

export function SubscriptionForm({ tenantId, plans, values }: { tenantId: string; plans: { id: string; name: string }[]; values: { planId: string | null; status: string; trialEndsAt: string; currentPeriodEnd: string } }) {
  return (
    <ActionForm action={updateSubscriptionAction.bind(null, tenantId)} className="grid gap-4 sm:grid-cols-2">
      <Field label="Plano" name="planId"><Select name="planId" defaultValue={values.planId ?? ""}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
      <Field label="Situação" name="subscriptionStatus">
        <Select name="subscriptionStatus" defaultValue={values.status}>
          <option value="trial">Período de teste</option><option value="active">Ativa</option><option value="past_due">Em atraso</option><option value="canceled">Cancelada</option>
        </Select>
      </Field>
      <Field label="Fim do teste" name="trialEndsAt"><Input name="trialEndsAt" type="date" defaultValue={values.trialEndsAt} /></Field>
      <Field label="Vigência até" name="currentPeriodEnd"><Input name="currentPeriodEnd" type="date" defaultValue={values.currentPeriodEnd} /></Field>
      <div className="sm:col-span-2 flex justify-end"><SubmitButton>Salvar assinatura</SubmitButton></div>
    </ActionForm>
  );
}

export function ResetPasswordButton({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}><KeyRound className="size-4" /> Senha</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Redefinir senha">
        <ActionForm action={adminResetPasswordAction.bind(null, userId)} className="space-y-4" onSuccess={() => setOpen(false)}>
          <Field label="Nova senha" name="password" hint="O usuário é desconectado de todos os dispositivos."><Input name="password" type="text" autoComplete="off" /></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><SubmitButton>Redefinir</SubmitButton></div>
        </ActionForm>
      </Modal>
    </>
  );
}
