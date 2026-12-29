"use client";

import { ActionForm, Field, Input, Select, Textarea, Checkbox, SubmitButton } from "@/components/ui/form";
import { saveBusinessAction, savePoliciesAction, saveWhatsappAction, saveProfileAction, changeMyPasswordAction } from "@/app/painel/configuracoes/actions";
import { UFS } from "@/lib/utils";
import type { Tenant } from "@/db/schema";

export function BusinessForm({ t }: { t: Tenant }) {
  return (
    <ActionForm action={saveBusinessAction} className="grid gap-4 sm:grid-cols-2">
      <Field label="Nome do negócio" name="name" className="sm:col-span-2"><Input name="name" defaultValue={t.name} /></Field>
      <Field label="CPF ou CNPJ" name="document"><Input name="document" defaultValue={t.document ?? ""} /></Field>
      <Field label="E-mail de contato" name="email"><Input name="email" type="email" defaultValue={t.email} /></Field>
      <Field label="Telefone" name="phone"><Input name="phone" defaultValue={t.phone ?? ""} /></Field>
      <Field label="WhatsApp" name="whatsapp" hint="Recebe avisos de novas solicitações."><Input name="whatsapp" defaultValue={t.whatsapp ?? ""} /></Field>
      <Field label="Endereço" name="address" className="sm:col-span-2"><Input name="address" defaultValue={t.address ?? ""} /></Field>
      <Field label="Cidade" name="city"><Input name="city" defaultValue={t.city ?? ""} /></Field>
      <Field label="UF" name="state"><Select name="state" defaultValue={t.state ?? ""}><option value="" disabled>—</option>{UFS.map((u) => <option key={u}>{u}</option>)}</Select></Field>
      <Field label="Chave Pix" name="pixKey" className="sm:col-span-2" hint="Usada para gerar o QR Code Pix na área do cliente."><Input name="pixKey" defaultValue={t.pixKey ?? ""} placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória" /></Field>
      <Field label="Sobre você" name="about" className="sm:col-span-2" hint="Aparece na sua página pública."><Textarea name="about" rows={4} defaultValue={t.about ?? ""} /></Field>
      <div className="sm:col-span-2 flex justify-end"><SubmitButton>Salvar dados</SubmitButton></div>
    </ActionForm>
  );
}

export function PoliciesForm({ t }: { t: Tenant }) {
  return (
    <ActionForm action={savePoliciesAction} className="space-y-4">
      <Field label="Política de cancelamento" name="cancelPolicy" hint="Entra no contrato e aparece para o cliente antes de reservar."><Textarea name="cancelPolicy" rows={4} defaultValue={t.cancelPolicy ?? ""} /></Field>
      <Field label="Condições adicionais do contrato" name="contractTerms" hint="Ex.: caução, limpeza, responsabilidade por som e decoração."><Textarea name="contractTerms" rows={5} defaultValue={t.contractTerms ?? ""} /></Field>
      <div className="flex justify-end"><SubmitButton>Salvar políticas</SubmitButton></div>
    </ActionForm>
  );
}

export function WhatsappForm({ t, allowed }: { t: Tenant; allowed: boolean }) {
  return (
    <ActionForm action={saveWhatsappAction} className="space-y-4">
      <Checkbox name="whatsappEnabled" label="Enviar mensagens automáticas por WhatsApp" defaultChecked={t.whatsappEnabled} disabled={!allowed} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ID do número (Phone Number ID)" name="whatsappPhoneId" hint="Opcional. Sem ele, usamos o número da plataforma."><Input name="whatsappPhoneId" defaultValue={t.whatsappPhoneId ?? ""} disabled={!allowed} /></Field>
        <Field label="Token de acesso" name="whatsappToken" hint={t.whatsappToken ? "Token salvo. Preencha só para trocar." : "Gerado no painel da Meta (WhatsApp Cloud API)."}><Input name="whatsappToken" type="password" autoComplete="off" disabled={!allowed} /></Field>
      </div>
      <div className="flex justify-end"><SubmitButton>Salvar WhatsApp</SubmitButton></div>
    </ActionForm>
  );
}

export function ProfileForm({ name, phone }: { name: string; phone: string | null }) {
  return (
    <ActionForm action={saveProfileAction} className="grid gap-4 sm:grid-cols-2">
      <Field label="Seu nome" name="name"><Input name="name" defaultValue={name} /></Field>
      <Field label="Telefone" name="phone"><Input name="phone" defaultValue={phone ?? ""} /></Field>
      <div className="sm:col-span-2 flex justify-end"><SubmitButton>Salvar perfil</SubmitButton></div>
    </ActionForm>
  );
}

export function PasswordForm() {
  return (
    <ActionForm action={changeMyPasswordAction} className="grid gap-4 sm:grid-cols-3" resetOnSuccess>
      <Field label="Senha atual" name="current"><Input name="current" type="password" autoComplete="current-password" /></Field>
      <Field label="Nova senha" name="password"><Input name="password" type="password" autoComplete="new-password" /></Field>
      <Field label="Confirmar" name="confirm"><Input name="confirm" type="password" autoComplete="new-password" /></Field>
      <div className="sm:col-span-3 flex justify-end"><SubmitButton>Alterar senha</SubmitButton></div>
    </ActionForm>
  );
}
