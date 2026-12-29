import { cn, STATUS_LABEL } from "@/lib/utils";

const tones = {
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  bad: "bg-bad-bg text-bad",
  info: "bg-brand-50 text-brand-700",
  neutral: "bg-canvas text-muted border border-line",
  navy: "bg-navy-900 text-white",
};
export type Tone = keyof typeof tones;

export function Badge({ tone = "neutral", children, className, dot }: { tone?: Tone; children: React.ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const statusTone: Record<string, Tone> = {
  requested: "info",
  awaiting_payment: "warn",
  confirmed: "ok",
  completed: "neutral",
  canceled: "bad",
};

const shortLabel: Record<string, string> = {
  requested: "Solicitada",
  awaiting_payment: "Aguardando pagamento",
  confirmed: "Confirmada",
  completed: "Concluída",
  canceled: "Cancelada",
};

export function StatusBadge({ status, long }: { status: string; long?: boolean }) {
  return <Badge tone={statusTone[status] ?? "neutral"}>{long ? STATUS_LABEL[status] : shortLabel[status]}</Badge>;
}
