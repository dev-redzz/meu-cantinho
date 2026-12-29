"use client";

import { useState } from "react";
import { Pencil, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/overlay";
import { ActionForm, Field, Input, Textarea, SubmitButton } from "@/components/ui/form";
import { saveCustomerAction } from "@/app/painel/clientes/actions";

type C = { id?: string; name?: string; phone?: string | null; email?: string | null; document?: string | null; notes?: string | null };

export function CustomerButton({ customer }: { customer?: C }) {
  const [open, setOpen] = useState(false);
  const c = customer ?? {};
  return (
    <>
      {customer ? (
        <Button variant="secondary" onClick={() => setOpen(true)}><Pencil className="size-4" /> Editar</Button>
      ) : (
        <Button onClick={() => setOpen(true)}><UserPlus className="size-4" /> Novo cliente</Button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={customer ? "Editar cliente" : "Novo cliente"}>
        <ActionForm action={saveCustomerAction} className="space-y-4" onSuccess={() => setOpen(false)} resetOnSuccess={!customer}>
          {c.id && <input type="hidden" name="id" value={c.id} />}
          <Field label="Nome completo" name="name"><Input name="name" defaultValue={c.name} required /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Telefone" name="phone"><Input name="phone" inputMode="tel" defaultValue={c.phone ?? ""} /></Field>
            <Field label="CPF / CNPJ" name="document"><Input name="document" inputMode="numeric" defaultValue={c.document ?? ""} /></Field>
          </div>
          <Field label="E-mail" name="email"><Input name="email" type="email" defaultValue={c.email ?? ""} /></Field>
          <Field label="Observações" name="notes"><Textarea name="notes" rows={3} defaultValue={c.notes ?? ""} /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <SubmitButton>Salvar</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
