import { ExternalLink } from "lucide-react";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { WhatsappForm } from "@/components/panel/settings-forms";
import { BackToIntegrations, HowTo } from "@/components/panel/integration-ui";
import { WhatsappIcon } from "@/components/ui/whatsapp-menu";
import { whatsappHref } from "@/lib/utils";

export const metadata = { title: "WhatsApp" };

export default async function WhatsappPage() {
  const ctx = await requireTenant("configuracoes");
  const t = ctx.tenant;
  const test = whatsappHref(t.whatsapp, "Teste do Meu Cantinho");
  return (
    <>
      <PageHeader title="WhatsApp" crumbs={[{ label: "Início", href: "/painel" }, { label: "Configurações", href: "/painel/configuracoes" }, { label: "Integrações", href: "/painel/configuracoes/integracoes" }, { label: "WhatsApp" }]} />
      <BackToIntegrations />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="pb-5">
          <CardHeader title="Seu número de WhatsApp" description="Os clientes falam com você por este número." />
          <div className="space-y-4 px-5 pt-5">
            <WhatsappForm whatsapp={t.whatsapp} />
            {test && (
              <a href={test} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-[#128c4a] hover:underline">
                <WhatsappIcon className="size-4" /> Testar o número <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
        </Card>
        <HowTo
          title="Onde o número aparece"
          steps={[
            "Botão “Falar no WhatsApp” na página de cada espaço e na sua página pública.",
            "Na área do cliente, para ele tirar dúvidas sobre a reserva.",
            <>No detalhe de cada reserva, o botão <b>WhatsApp</b> abre a conversa com o cliente e uma mensagem pronta: confirmação, cobrança do sinal, lembrete e outras.</>,
          ]}
          note="As mensagens saem do seu próprio WhatsApp, abertas no celular ou no computador. Nada é enviado sem você apertar enviar."
        />
      </div>
    </>
  );
}
