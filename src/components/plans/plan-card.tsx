import { Check, Minus, Sparkles } from "lucide-react";
import type { Plan } from "@/db/schema";
import { planFeatureRows, perDay } from "@/lib/plans";
import { brl, cn } from "@/lib/utils";

export function PlanCard({ plan, popular, current, children }: { plan: Pick<Plan, "name" | "description" | "priceCents" | "maxSpaces" | "maxStaff" | "features">; popular?: boolean; current?: boolean; children?: React.ReactNode }) {
  const rows = planFeatureRows(plan);
  return (
    <div className={cn("relative flex flex-col rounded-3xl border bg-white p-6 sm:p-7", popular ? "border-2 border-brand-500 shadow-lift" : "border-line shadow-soft")}>
      {popular && (
        <span className="absolute -top-3.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-brand-600 px-3.5 py-1 text-xs font-semibold whitespace-nowrap text-white shadow">
          <Sparkles className="size-3.5" /> Mais escolhido
        </span>
      )}
      {current && <span className="absolute -top-3.5 left-6 rounded-full bg-navy-900 px-3 py-1 text-xs font-semibold text-white">Seu plano</span>}
      <h3 className="font-display text-xl font-semibold text-navy-900">{plan.name}</h3>
      <p className="mt-1 min-h-[2.5em] text-sm text-muted">{plan.description}</p>
      <p className="mt-5 font-display text-4xl font-semibold tracking-tight text-navy-900">
        {brl(plan.priceCents)}<span className="text-base font-normal text-muted"> / mês</span>
      </p>
      <p className="mt-1 text-[13px] text-muted">Menos de {brl(Math.round(perDay(plan.priceCents) * 100))} por dia</p>
      <ul className="mt-6 flex-1 space-y-2.5 border-t border-line pt-5 text-sm">
        {rows.map((r) => (
          <li key={r.label} className={cn("flex items-start gap-2.5", !r.included && "text-muted/70")}>
            {r.included ? (
              <span className="mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full bg-ok-bg text-ok"><Check className="size-3" strokeWidth={3} /></span>
            ) : (
              <span className="mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full bg-canvas"><Minus className="size-3" /></span>
            )}
            <span className={cn(r.highlight && "font-semibold text-ink", !r.included && "line-through decoration-muted/40")}>{r.label}</span>
          </li>
        ))}
      </ul>
      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}
