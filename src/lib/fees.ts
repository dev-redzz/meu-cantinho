export type FeeDef = { id: string; label: string; amountCents: number; charge: string; required: boolean; refundable: boolean; description?: string | null };

export const FEE_CHARGE_LABEL: Record<string, string> = { fixa: "valor único", pessoa: "por pessoa", dia: "por dia" };

export function stayDays(start: Date, end: Date) {
  return Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86400_000));
}

export function feeAmount(f: Pick<FeeDef, "amountCents" | "charge">, guests: number, days: number) {
  if (f.charge === "pessoa") return f.amountCents * Math.max(1, guests);
  if (f.charge === "dia") return f.amountCents * Math.max(1, days);
  return f.amountCents;
}

/** Taxas que entram na reserva: as obrigatórias e as opcionais escolhidas. */
export function applyFees(defs: FeeDef[], selected: string[], guests: number, days: number) {
  const chosen = new Set(selected);
  const items = defs
    .filter((f) => f.required || chosen.has(f.id))
    .map((f) => {
      const amountCents = feeAmount(f, guests, days);
      const mult = f.charge === "pessoa" ? ` (${guests} ${guests === 1 ? "pessoa" : "pessoas"})` : f.charge === "dia" && days > 1 ? ` (${days} dias)` : "";
      return { label: `${f.label}${mult}`, amountCents, refundable: f.refundable };
    });
  const totalCents = items.reduce((s, i) => s + i.amountCents, 0);
  const refundableCents = items.filter((i) => i.refundable).reduce((s, i) => s + i.amountCents, 0);
  return { items, totalCents, refundableCents };
}
