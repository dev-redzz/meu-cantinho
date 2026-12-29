import type { Plan } from "@/db/schema";

export function planFeatureList(p: Pick<Plan, "maxSpaces" | "maxStaff" | "features">) {
  const out = [p.maxSpaces ? `Até ${p.maxSpaces} espaços` : "Espaços ilimitados", "Gestão de reservas e calendário", "Controle de pagamentos e sinais", "Catálogo público e pedidos online", "Comprovantes de reserva e pagamento"];
  if (p.features.reports) out.push("Relatórios financeiros e PDF");
  if (p.features.contracts) out.push("Contratos de locação em PDF");
  if (p.features.publicPage) out.push("Página pública personalizada");
  if (p.features.whatsapp) out.push("Avisos automáticos por WhatsApp");
  if (p.features.staff) out.push(`Equipe com permissões (até ${p.maxStaff} pessoas)`);
  if (p.features.advancedReports) out.push("Relatórios avançados de ocupação");
  return out;
}
