import { CheckCircle2, Info } from "lucide-react";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { PixKeyForm } from "@/components/panel/settings-forms";
import { BackToIntegrations, HowTo } from "@/components/panel/integration-ui";

export const metadata = { title: "Chave Pix" };

export default async function PixPage() {
  const ctx = await requireTenant("configuracoes");
  const t = ctx.tenant;
  return (
    <>
      <PageHeader title="Chave Pix" crumbs={[{ label: "Início", href: "/painel" }, { label: "Configurações", href: "/painel/configuracoes" }, { label: "Integrações", href: "/painel/configuracoes/integracoes" }, { label: "Chave Pix" }]} />
      <BackToIntegrations />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="pb-5">
          <CardHeader title="Receber pela sua chave Pix" description="Funciona com qualquer banco, sem cadastro extra." />
          <div className="space-y-4 px-5 pt-5">
            {t.mpAccessToken ? (
              <p className="flex gap-2 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-700"><Info className="mt-0.5 size-4 shrink-0" /> Seu Mercado Pago está conectado, então os clientes pagam por ele. A chave Pix fica de reserva e aparece nas mensagens de WhatsApp e no contrato.</p>
            ) : t.pixKey ? (
              <p className="flex gap-2 rounded-xl bg-ok-bg px-4 py-3 text-sm text-ok"><CheckCircle2 className="mt-0.5 size-4 shrink-0" /> Os clientes já veem o QR Code Pix na área deles.</p>
            ) : null}
            <PixKeyForm pixKey={t.pixKey} />
          </div>
        </Card>
        <HowTo
          title="Como funciona"
          steps={[
            "Você cadastra a chave Pix da conta que vai receber.",
            "Na área do cliente aparece um QR Code e o Pix copia e cola com o valor certo do sinal ou do saldo.",
            "O cliente paga no app do banco e envia o comprovante pelo site.",
            <>Você confere em <b>Reservas</b> e aprova com um clique. A reserva é confirmada e o pagamento entra no financeiro.</>,
          ]}
          note="Quer confirmação automática, sem conferir comprovante? Conecte o Mercado Pago."
        />
      </div>
    </>
  );
}
