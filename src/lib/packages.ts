export type PriceOption = {
  id: string;
  label: string;
  kind: string;
  priceCents: number;
  startDays: number[];
  startTime: string | null;
  endTime: string | null;
  durationDays: number | null;
  flexTime: boolean;
  description?: string | null;
};

export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const WEEKDAYS_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

type SpaceTimes = { checkInTime: string; checkOutTime: string };

/** Valor base do espaço tratado como uma opção, com os horários do espaço. */
export function baseOption(space: SpaceTimes & { priceKind: string; basePriceCents: number }, label = "Valor base"): PriceOption {
  return { id: "base", label, kind: space.priceKind, priceCents: space.basePriceCents, startDays: [], startTime: null, endTime: null, durationDays: null, flexTime: false };
}

export const isFixedPrice = (o: Pick<PriceOption, "kind">) => o.kind === "periodo" || o.kind === "evento";
export const isFlexTime = (o: Pick<PriceOption, "kind" | "flexTime">) => o.kind === "hora" || o.flexTime;
export const isPackage = (o: Pick<PriceOption, "durationDays">) => o.durationDays != null;

export function effectiveTimes(o: PriceOption, space: SpaceTimes) {
  return { start: o.startTime || space.checkInTime, end: o.endTime || space.checkOutTime };
}

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function weekdayOf(iso: string) {
  return new Date(`${iso}T12:00:00Z`).getUTCDay();
}

export function daysList(days: number[]) {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 0 || sorted.length === 7) return "qualquer dia";
  const names = sorted.map((d) => WEEKDAYS[d]!.toLowerCase());
  if (names.length === 1) return names[0]!;
  return `${names.slice(0, -1).join(", ")} ou ${names.at(-1)}`;
}

const h = (t: string) => t.replace(":00", "h").replace(/^0/, "");

/** Texto curto que explica a regra da opção, ex.: "Entrada sexta às 8h · saída domingo às 19h". */
export function describeOption(o: PriceOption, space: SpaceTimes) {
  if (isFlexTime(o)) {
    return o.startDays.length && o.startDays.length < 7 ? `Só ${daysList(o.startDays)} · você escolhe o horário` : "Você escolhe o horário";
  }
  const t = effectiveTimes(o, space);
  if (isPackage(o)) {
    const n = o.durationDays!;
    const one = o.startDays.length === 1 ? o.startDays[0]! : null;
    const entra = one != null ? `Entrada ${WEEKDAYS[one]!.toLowerCase()} às ${h(t.start)}` : `Entrada às ${h(t.start)}${o.startDays.length && o.startDays.length < 7 ? ` (${daysList(o.startDays)})` : ""}`;
    const sai = n === 0 ? `saída às ${h(t.end)} do mesmo dia` : one != null ? `saída ${WEEKDAYS[(one + n) % 7]!.toLowerCase()} às ${h(t.end)}` : `saída ${n === 1 ? "no dia seguinte" : `${n} dias depois`} às ${h(t.end)}`;
    return `${entra} · ${sai}`;
  }
  const dias = o.startDays.length && o.startDays.length < 7 ? ` · entrada ${daysList(o.startDays)}` : "";
  return `Das ${h(t.start)} às ${h(t.end)}${dias}`;
}
