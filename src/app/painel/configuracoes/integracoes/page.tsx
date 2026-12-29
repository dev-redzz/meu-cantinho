import { QrCode, Wallet } from "lucide-react";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { SettingsTabs } from "@/components/panel/settings-tabs";
import { IntegrationCard } from "@/components/panel/integration-ui";
import { WhatsappIcon } from "@/components/ui/whatsapp-menu";
import { fmtPhone } from "@/lib/utils";

export const metadata = { title: "Integrações" };

export default async function IntegrationsPage() {
  const ctx = await requireTenant("configuracoes");
  const t = ctx.tenant;
  const mp = !!t.mpAccessToken;
  return (
    <>
      <PageHeader title="Configurações" crumbs={[{ label: "Início", href: "/painel" }, { label: "Configurações", href: "/painel/configuracoes" }, { label: "Integrações" }]} />
      <SettingsTabs active="integracoes" />
      <p className="mb-5 max-w-2xl text-[15px] text-muted">Conecte suas contas para receber pagamentos e falar com os clientes. Tudo o que você cadastra aqui fica só na sua empresa.</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <IntegrationCard
          href="/painel/configuracoes/integracoes/mercado-pago"
          name="Mercado Pago"
          desc="Pix com QR Code e cartão, com confirmação automática da reserva."
          accent="blue"
          icon={<Wallet className="size-7" />}
          on={mp}
          status={mp ? t.mpAccountLabel ?? "Conectado" : "Precisa do Access Token"}
        />
        <IntegrationCard
          href="/painel/configuracoes/integracoes/pix"
          name="Chave Pix"
          desc="QR Code Pix da sua conta, com envio de comprovante pelo cliente."
          accent="teal"
          icon={<QrCode className="size-7" />}
          on={!!t.pixKey}
          status={t.pixKey ? (mp ? "Reserva, se o Mercado Pago cair" : "Ativa") : "Sem chave cadastrada"}
        />
        <IntegrationCard
          href="/painel/configuracoes/integracoes/whatsapp"
          name="WhatsApp"
          desc="Botão de conversa nos seus anúncios e mensagens prontas para os clientes."
          accent="green"
          icon={<WhatsappIcon className="size-7" />}
          on={!!t.whatsapp}
          status={t.whatsapp ? fmtPhone(t.whatsapp) : "Falta o número"}
        />
      </div>
    </>
  );
}
