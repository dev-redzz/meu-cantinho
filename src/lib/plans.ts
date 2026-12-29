import type { Plan } from "@/db/schema";

type P = Pick<Plan, "maxSpaces" | "maxStaff" | "features">;
export type PlanRow = { label: string; included: boolean; highlight?: boolean };

/** Lista completa de recursos, com o que o plano inclui e o que fica de fora. */
export function planFeatureRows(p: P): PlanRow[] {
  const f = p.features;
  return [
    { label: p.maxSpaces ? `Até ${p.maxSpaces} ${p.maxSpaces === 1 ? "espaço" : "espaços"}` : "Espaços ilimitados", included: true, highlight: true },
    { label: "Anúncio com fotos, preços e calendário", included: true },
    { label: "Link do anúncio e QR Code para divulgar", included: true },
    { label: "Reservas sem conflito de datas", included: true },
    { label: "Pix com QR Code e envio de comprovante", included: true },
    { label: "Mensagens prontas de WhatsApp", included: true },
    { label: "Lembretes automáticos de reserva", included: true },
    { label: "Financeiro com gráficos e relatório em PDF", included: f.reports },
    { label: "Contratos de locação em PDF", included: f.contracts },
    { label: "Página do anfitrião com todos os seus espaços", included: f.publicPage },
    { label: "Selo Destaque e prioridade no catálogo", included: Boolean(f.featured) },
    { label: "Exportar reservas e clientes em planilha", included: f.advancedReports },
    { label: p.maxStaff ? `Equipe com permissões (até ${p.maxStaff} pessoas)` : "Equipe com permissões", included: f.staff },
  ];
}

/** Só o que o plano inclui (usado em listas curtas). */
export function planFeatureList(p: P) {
  return planFeatureRows(p).filter((r) => r.included).map((r) => r.label);
}

export function perDay(priceCents: number) {
  return Math.ceil(priceCents / 30) / 100;
}
