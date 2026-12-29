import { QrCode } from "lucide-react";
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
  return (
    <>
      <PageHeader title="Configurações" crumbs={[{ label: "Início", href: "/painel" }, { label: "Configurações", href: "/painel/configuracoes" }, { label: "Integrações" }]} />
      <SettingsTabs active="integracoes" />
      <p className="mb-5 max-w-2xl text-[15px] text-muted">Cadastre como você recebe e como os clientes falam com você. Tudo o que você cadastra aqui fica só na sua empresa.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <IntegrationCard
          href="/painel/configuracoes/integracoes/pix"
          name="Chave Pix"
          desc="QR Code Pix da sua conta, com envio de comprovante pelo cliente."
          accent="teal"
          icon={<QrCode className="size-7" />}
          on={!!t.pixKey}
          status={t.pixKey ? "Ativa" : "Sem chave cadastrada"}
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
