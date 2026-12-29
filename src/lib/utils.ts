import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const TZ = "America/Sao_Paulo";

export function brl(cents: number | null | undefined) {
  return ((cents ?? 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function toCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  if (typeof value === "number") return Math.round(value * 100);
  const clean = value.replace(/[^\d,.-]/g, "");
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const n = Number(normalized);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function centsToInput(cents: number | null | undefined) {
  return ((cents ?? 0) / 100).toFixed(2).replace(".", ",");
}

export function fmtDate(d: Date | string | null | undefined, opts: Intl.DateTimeFormatOptions = { dateStyle: "short" }) {
  if (!d) return "—";
  const date = typeof d === "string" ? (d.length === 10 ? new Date(`${d}T12:00:00-03:00`) : new Date(d)) : d;
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, ...opts }).format(date);
}

export function fmtDateTime(d: Date | string | null | undefined) {
  return fmtDate(d, { dateStyle: "short", timeStyle: "short" });
}

export function fmtTime(d: Date | string) {
  return fmtDate(d, { hour: "2-digit", minute: "2-digit" });
}

export function localDateISO(d: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return parts;
}

export function fromLocal(date: string, time: string) {
  return new Date(`${date}T${time}:00-03:00`);
}

export function monthRange(year: number, month: number) {
  const start = new Date(`${year}-${String(month).padStart(2, "0")}-01T00:00:00-03:00`);
  const ny = month === 12 ? year + 1 : year;
  const nm = month === 12 ? 1 : month + 1;
  const end = new Date(`${ny}-${String(nm).padStart(2, "0")}-01T00:00:00-03:00`);
  return { start, end };
}

export function currentYearMonth() {
  const [y, m] = localDateISO().split("-").map(Number);
  return { year: y, month: m };
}

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function onlyDigits(v: string | null | undefined) {
  return (v ?? "").replace(/\D/g, "");
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export const CATEGORIES = [
  "Chácara",
  "Sítio",
  "Salão de festas",
  "Casa de temporada",
  "Espaço para eventos",
  "Quadra esportiva",
  "Área de lazer",
  "Outro",
];

export const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];

export const PRICE_KIND_LABEL: Record<string, string> = {
  diaria: "diária",
  periodo: "período",
  hora: "hora",
  evento: "evento",
};

export const STATUS_LABEL: Record<string, string> = {
  requested: "Solicitação recebida",
  awaiting_payment: "Aguardando pagamento",
  confirmed: "Reserva confirmada",
  completed: "Reserva concluída",
  canceled: "Reserva cancelada",
};

export const METHOD_LABEL: Record<string, string> = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  cartao: "Cartão",
  transferencia: "Transferência",
  outro: "Outro",
};

export const KIND_LABEL: Record<string, string> = {
  sinal: "Sinal",
  restante: "Restante",
  integral: "Integral",
  outro: "Outro",
};

export function whatsappHref(phone: string | null | undefined, text?: string) {
  const p = onlyDigits(phone);
  if (!p) return null;
  const n = p.length <= 11 ? `55${p}` : p;
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function fmtPhone(phone: string | null | undefined) {
  let p = onlyDigits(phone);
  if (p.length > 11 && p.startsWith("55")) p = p.slice(2);
  if (p.length === 11) return `(${p.slice(0, 2)}) ${p.slice(2, 7)}-${p.slice(7)}`;
  if (p.length === 10) return `(${p.slice(0, 2)}) ${p.slice(2, 6)}-${p.slice(6)}`;
  return phone ?? "";
}
