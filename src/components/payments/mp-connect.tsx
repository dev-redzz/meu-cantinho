"use client";

import { CheckCircle2, ExternalLink } from "lucide-react";
import { ActionForm, Field, Input, SubmitButton } from "@/components/ui/form";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { connectMercadoPagoAction, disconnectMercadoPagoAction } from "@/app/pagamento-actions";

export function MercadoPagoConnect({ label }: { label: string | null }) {
  if (label) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl bg-ok-bg px-4 py-3">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok" />
          <div className="text-sm">
            <p className="font-medium text-ok">Conectado</p>
            <p className="text-ok/80">{label}</p>
          </div>
        </div>
        <p className="text-sm text-muted">Seus clientes pagam sinal e saldo por Pix (QR Code) ou cartão, e a reserva é confirmada automaticamente quando o pagamento cai na sua conta Mercado Pago.</p>
        <div className="flex flex-wrap gap-2">
          <ConfirmAction action={disconnectMercadoPagoAction} size="md" variant="danger-ghost" label="Desconectar" title="Desconectar o Mercado Pago?" description="Os clientes voltam a pagar pela sua chave Pix e a enviar comprovantes para você aprovar." confirmLabel="Desconectar" />
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-brand-600">Trocar o token</summary>
          <TokenForm />
        </details>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Conecte sua conta para receber por Pix com QR Code e por cartão. O dinheiro cai direto na sua conta Mercado Pago e a reserva é confirmada sozinha.</p>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-ink">
        <li>Acesse <a href="https://www.mercadopago.com.br/developers/panel/app" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-600">Suas integrações <ExternalLink className="size-3" /></a> e crie uma aplicação.</li>
        <li>Abra <b>Credenciais de produção</b> e copie o <b>Access Token</b> (começa com APP_USR-).</li>
        <li>Cole abaixo e salve.</li>
      </ol>
      <TokenForm />
    </div>
  );
}

function TokenForm() {
  return (
    <ActionForm action={connectMercadoPagoAction} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end" resetOnSuccess>
      <Field label="Access Token" name="token" className="flex-1" hint="Guardado criptografado. Ninguém da plataforma consegue lê-lo.">
        <Input name="token" type="password" autoComplete="off" placeholder="APP_USR-..." />
      </Field>
      <SubmitButton pendingText="Validando..." className="sm:mb-6">Conectar</SubmitButton>
    </ActionForm>
  );
}
