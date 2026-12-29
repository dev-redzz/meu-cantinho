import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import { db } from "@/db";
import { customers, mpCharges, reservations } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MercadoPagoConnect } from "@/components/payments/mp-connect";
import { BackToIntegrations, HowTo } from "@/components/panel/integration-ui";
import { brl, fmtDateTime } from "@/lib/utils";

export const metadata = { title: "Mercado Pago" };

const STATUS: Record<string, { label: string; tone: "ok" | "warn" | "bad" | "neutral" }> = {
  approved: { label: "Pago", tone: "ok" },
  pending: { label: "Aguardando", tone: "warn" },
  in_process: { label: "Em análise", tone: "warn" },
  rejected: { label: "Recusado", tone: "bad" },
  cancelled: { label: "Cancelado", tone: "bad" },
  expired: { label: "Expirou", tone: "neutral" },
};

export default async function MercadoPagoPage() {
  const ctx = await requireTenant("configuracoes");
  const t = ctx.tenant;
  const recent = await db
    .select({ id: mpCharges.id, amount: mpCharges.amountCents, status: mpCharges.status, method: mpCharges.method, expiresAt: mpCharges.expiresAt, createdAt: mpCharges.createdAt, reservationId: reservations.id, code: reservations.code, customer: customers.name })
    .from(mpCharges)
    .innerJoin(reservations, eq(reservations.id, mpCharges.reservationId))
    .leftJoin(customers, eq(customers.id, reservations.customerId))
    .where(and(eq(mpCharges.tenantId, t.id), eq(mpCharges.kind, "reservation")))
    .orderBy(desc(mpCharges.createdAt))
    .limit(10);
  return (
    <>
      <PageHeader title="Mercado Pago" crumbs={[{ label: "Início", href: "/painel" }, { label: "Configurações", href: "/painel/configuracoes" }, { label: "Integrações", href: "/painel/configuracoes/integracoes" }, { label: "Mercado Pago" }]} />
      <BackToIntegrations />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="pb-5">
          <CardHeader title="Receber pelo Mercado Pago" description="O dinheiro cai direto na sua conta Mercado Pago." />
          <div className="px-5 pt-5"><MercadoPagoConnect label={t.mpAccessToken ? t.mpAccountLabel ?? "Conta conectada" : null} /></div>
        </Card>
        <HowTo
          title="Como pegar o Access Token"
          steps={[
            <>Entre em <a href="https://www.mercadopago.com.br/developers/panel/app" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-600">Suas integrações <ExternalLink className="size-3" /></a> com a conta que vai receber o dinheiro.</>,
            <>Clique em <b>Criar aplicação</b>, dê um nome (ex.: &quot;Meu Cantinho&quot;) e escolha <b>Checkout Transparente</b>.</>,
            <>No menu da aplicação, abra <b>Credenciais de produção</b> e copie o <b>Access Token</b> (começa com APP_USR-).</>,
            <>Cole no campo ao lado e clique em <b>Conectar</b>.</>,
          ]}
          note="É preciso ter uma chave Pix cadastrada na conta do Mercado Pago. O Mercado Pago cobra uma taxa por pagamento recebido; confira o valor no site deles."
        />
      </div>
      {recent.length > 0 && (
        <Card className="mt-6 overflow-hidden">
          <CardHeader title="Últimas cobranças geradas" className="pb-4" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-y border-line bg-canvas text-left text-xs text-muted">
                <tr><th className="px-5 py-2.5 font-medium">Cliente</th><th className="px-5 py-2.5 font-medium">Reserva</th><th className="px-5 py-2.5 font-medium">Forma</th><th className="px-5 py-2.5 text-right font-medium">Valor</th><th className="px-5 py-2.5 font-medium">Gerada</th><th className="px-5 py-2.5 font-medium">Situação</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recent.map((r) => {
                  const key = r.status === "pending" && r.expiresAt && r.expiresAt < new Date() ? "expired" : r.status;
                  const st = STATUS[key] ?? { label: key, tone: "neutral" as const };
                  return (
                    <tr key={r.id}>
                      <td className="px-5 py-3 text-ink">{r.customer ?? "—"}</td>
                      <td className="px-5 py-3"><Link href={`/painel/reservas/${r.reservationId}`} className="font-medium text-brand-600 hover:text-brand-700">{r.code}</Link></td>
                      <td className="px-5 py-3 text-muted">{r.method === "pix" ? "Pix" : "Cartão ou boleto"}</td>
                      <td className="px-5 py-3 text-right font-medium tabular-nums text-ink">{brl(r.amount)}</td>
                      <td className="px-5 py-3 text-muted">{fmtDateTime(r.createdAt)}</td>
                      <td className="px-5 py-3"><Badge tone={st.tone}>{st.label}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
