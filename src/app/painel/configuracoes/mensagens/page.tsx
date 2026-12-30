import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { SettingsTabs } from "@/components/panel/settings-tabs";
import { AutoMessageEditor } from "@/components/panel/auto-message-editor";
import { tenantMessages, VARIABLES } from "@/lib/auto-messages";
import { mailConfigured } from "@/lib/mail";

export const metadata = { title: "Mensagens automáticas" };

export default async function AutoMessagesPage() {
  const ctx = await requireTenant("configuracoes");
  const msgs = await tenantMessages(ctx.tenant.id);
  return (
    <>
      <PageHeader title="Configurações" crumbs={[{ label: "Início", href: "/painel" }, { label: "Configurações", href: "/painel/configuracoes" }, { label: "Mensagens automáticas" }]} />
      <SettingsTabs active="mensagens" />
      <p className="mb-6 max-w-3xl text-[15px] text-muted">
        O Meu Cantinho envia estas mensagens sozinho para o cliente, por e-mail e na área do cliente. Edite o texto do seu jeito, use as variáveis para preencher os dados de cada reserva, ou desligue a que não quiser.
        {!mailConfigured() && " O envio por e-mail ainda não está configurado na plataforma; por enquanto elas chegam só na área do cliente."}
      </p>
      <div className="space-y-6">
        {msgs.map((m) => <AutoMessageEditor key={m.event} msg={m} variables={VARIABLES} />)}
      </div>
    </>
  );
}
