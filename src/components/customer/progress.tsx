import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = ["Pedido enviado", "Aprovada", "Sinal pago", "Confirmada", "Concluída"];

export function reservationStep(status: string, paid: number, deposit: number) {
  if (status === "completed") return 5;
  if (status === "confirmed") return paid >= deposit ? 4 : 3;
  if (status === "awaiting_payment") return paid >= deposit && deposit > 0 ? 3 : 2;
  return 1;
}

export function ReservationProgress({ status, paid, deposit, compact }: { status: string; paid: number; deposit: number; compact?: boolean }) {
  if (status === "canceled") {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-bad-bg px-4 py-3 text-sm text-bad">
        <X className="size-4" /> Esta reserva foi cancelada
      </div>
    );
  }
  const step = reservationStep(status, paid, deposit);
  return (
    <ol className="flex items-start" aria-label="Andamento da reserva">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n <= step;
        const current = n === step + 1;
        return (
          <li key={label} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && <span className={cn("absolute top-3.5 right-1/2 h-0.5 w-full -translate-y-1/2", n <= step ? "bg-brand-600" : "bg-line")} aria-hidden />}
            <span className={cn("relative z-10 grid size-7 place-items-center rounded-full border-2 text-xs font-semibold", done ? "border-brand-600 bg-brand-600 text-white" : current ? "border-brand-600 bg-white text-brand-700" : "border-line bg-white text-muted")}>
              {done ? <Check className="size-3.5" strokeWidth={3} /> : n}
            </span>
            {!compact && <span className={cn("mt-2 text-[11px] leading-tight sm:text-xs", done || current ? "font-medium text-ink" : "text-muted")}>{label}</span>}
          </li>
        );
      })}
    </ol>
  );
}
