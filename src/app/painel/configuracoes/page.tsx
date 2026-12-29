import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { MercadoPagoConnect } from "@/components/payments/mp-connect";
import { BusinessForm, PoliciesForm, ProfileForm, PasswordForm } from "@/components/panel/settings-forms";

export const metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const ctx = await requireTenant("configuracoes");
  const t = ctx.tenant;
  return (
    <>
      <PageHeader
        title="Configurações"
        crumbs={[{ label: "Início", href: "/painel" }, { label: "Configurações" }]}
        actions={ctx.features.publicPage && <Link href={`/anfitriao/${t.slug}`} target="_blank" className={buttonClass({ variant: "secondary" })}><ExternalLink className="size-4" /> Minha página pública</Link>}
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="pb-5"><CardHeader title="Dados do negócio" description="Aparecem nos contratos, comprovantes e na página pública." /><div className="px-5 pt-5"><BusinessForm t={t} /></div></Card>
        <div className="space-y-6">
          <Card className="pb-5" id="mercado-pago"><CardHeader title="Receber pelo Mercado Pago" description="Pix com QR Code e cartão para os seus clientes" /><div className="px-5 pt-5"><MercadoPagoConnect label={t.mpAccessToken ? t.mpAccountLabel ?? "Conta conectada" : null} /></div></Card>
          <Card className="pb-5"><CardHeader title="Políticas e contrato" /><div className="px-5 pt-5"><PoliciesForm t={t} /></div></Card>
        </div>
        <Card className="pb-5"><CardHeader title="Meu perfil" /><div className="px-5 pt-5"><ProfileForm name={ctx.user.name} phone={ctx.user.phone} /></div></Card>
        <Card className="pb-5"><CardHeader title="Senha" /><div className="px-5 pt-5"><PasswordForm /></div></Card>
      </div>
    </>
  );
}
