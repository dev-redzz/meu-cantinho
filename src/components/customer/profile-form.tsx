"use client";

import { ActionForm, Field, Input, SubmitButton } from "@/components/ui/form";
import { saveCustomerProfileAction } from "@/app/minha-conta/actions";

export function CustomerProfileForm({ name, phone, document, email }: { name: string; phone: string | null; document: string | null; email: string }) {
  return (
    <ActionForm action={saveCustomerProfileAction} className="grid gap-4 sm:grid-cols-2">
      <Field label="Nome completo" name="name" className="sm:col-span-2"><Input name="name" defaultValue={name} /></Field>
      <Field label="E-mail" hint="Para trocar o e-mail, fale com o suporte."><Input value={email} disabled readOnly /></Field>
      <Field label="Celular / WhatsApp" name="phone"><Input name="phone" defaultValue={phone ?? ""} /></Field>
      <Field label="CPF" name="document" hint="Usado nos contratos de locação."><Input name="document" defaultValue={document ?? ""} inputMode="numeric" /></Field>
      <div className="sm:col-span-2 flex justify-end"><SubmitButton>Salvar dados</SubmitButton></div>
    </ActionForm>
  );
}
