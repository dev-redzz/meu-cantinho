"use client";

import { useState } from "react";
import { UserPlus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/overlay";
import { ActionForm, Field, Input, Checkbox, SubmitButton } from "@/components/ui/form";
import { addStaffAction, updateStaffPermsAction } from "@/app/painel/equipe/actions";
import type { StaffPermissions } from "@/db/schema";

const PERMS: [keyof StaffPermissions, string][] = [
  ["reservas", "Reservas e calendário"],
  ["espacos", "Espaços"],
  ["clientes", "Clientes"],
  ["financeiro", "Financeiro e pagamentos"],
  ["configuracoes", "Configurações do negócio"],
];

function PermChecks({ value }: { value?: StaffPermissions | null }) {
  return (
    <fieldset className="grid gap-2.5 rounded-xl border border-line p-4">
      <legend className="px-1 text-sm font-medium">Pode acessar</legend>
      {PERMS.map(([k, l]) => <Checkbox key={k} name={k} label={l} defaultChecked={value ? value[k] : k === "reservas" || k === "clientes"} />)}
    </fieldset>
  );
}

export function AddStaffButton({ disabled }: { disabled?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={Boolean(disabled)} title={disabled}><UserPlus className="size-4" /> Adicionar pessoa</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Adicionar à equipe">
        <ActionForm action={addStaffAction} className="space-y-4" onSuccess={() => setOpen(false)}>
          <Field label="Nome" name="name"><Input name="name" required /></Field>
          <Field label="E-mail de acesso" name="email"><Input name="email" type="email" required /></Field>
          <Field label="Senha inicial" name="password" hint="Combine com a pessoa e peça para trocar no primeiro acesso."><Input name="password" type="text" autoComplete="off" required /></Field>
          <PermChecks />
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><SubmitButton>Adicionar</SubmitButton></div>
        </ActionForm>
      </Modal>
    </>
  );
}

export function EditPermsButton({ userId, value }: { userId: string; value: StaffPermissions | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}><ShieldCheck className="size-4" /> Permissões</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Permissões">
        <ActionForm action={updateStaffPermsAction.bind(null, userId)} className="space-y-4" onSuccess={() => setOpen(false)}>
          <PermChecks value={value} />
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><SubmitButton>Salvar</SubmitButton></div>
        </ActionForm>
      </Modal>
    </>
  );
}
