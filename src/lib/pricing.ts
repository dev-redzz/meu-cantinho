import type { PriceKind } from "@/db/schema";

export function quantityFor(kind: PriceKind, start: Date, end: Date) {
  const ms = end.getTime() - start.getTime();
  if (ms <= 0) return 0;
  if (kind === "hora") return Math.max(1, Math.ceil(ms / 3600_000));
  if (kind === "diaria") return Math.max(1, Math.ceil(ms / 86400_000 - 0.01));
  return 1;
}

export function quote(kind: PriceKind, unitPriceCents: number, start: Date, end: Date, depositPercent: number) {
  const quantity = quantityFor(kind, start, end);
  const totalCents = quantity * unitPriceCents;
  const depositCents = Math.round((totalCents * Math.min(100, Math.max(0, depositPercent))) / 100);
  return { quantity, totalCents, depositCents };
}

export function unitWord(kind: PriceKind, q: number) {
  const map: Record<PriceKind, [string, string]> = {
    diaria: ["diária", "diárias"],
    hora: ["hora", "horas"],
    periodo: ["período", "períodos"],
    evento: ["evento", "eventos"],
  };
  return map[kind][q === 1 ? 0 : 1];
}
