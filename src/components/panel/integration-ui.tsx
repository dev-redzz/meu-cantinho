import Link from "next/link";
import { Check, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export type Accent = "blue" | "green" | "teal";

const accents: Record<Accent, string> = {
  blue: "bg-brand-50 text-brand-600",
  green: "bg-[#e7f8ee] text-[#128c4a]",
  teal: "bg-[#e6f7f5] text-[#0d8a7c]",
};

export function IntegrationCard({ href, name, desc, status, on, accent, icon }: { href: string; name: string; desc: string; status: string; on: boolean; accent: Accent; icon: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        "relative flex flex-col items-center gap-1.5 rounded-2xl border-[1.5px] bg-white px-5 pt-7 pb-5 text-center transition hover:-translate-y-0.5 hover:shadow-soft",
        on ? "border-[#47cd89] ring-3 ring-[#12b76a]/10" : "border-line hover:border-brand-500",
      )}
    >
      {on && (
        <span aria-hidden className="absolute top-3 right-3 grid size-6 place-items-center rounded-full border-2 border-[#17b26a] text-[#079455]">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
      <span className={cn("mb-1.5 grid size-14 place-items-center rounded-2xl", accents[accent])}>{icon}</span>
      <span className="text-[16px] font-semibold text-ink">{name}</span>
      <span className="min-h-[2.6em] text-[13px] leading-snug text-muted">{desc}</span>
      <span className={cn("mt-1.5 max-w-full truncate rounded-full px-3 py-1 text-xs font-semibold", on ? "bg-[#dcfae6] text-[#067647]" : "bg-canvas text-muted")}>
        <span className="sr-only">{on ? "Ativo: " : "Pendente: "}</span>
        {status}
      </span>
    </Link>
  );
}

export function BackToIntegrations() {
  return (
    <Link href="/painel/configuracoes/integracoes" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700">
      <ChevronLeft className="size-4" /> Integrações
    </Link>
  );
}

export function HowTo({ title, steps, note }: { title: string; steps: React.ReactNode[]; note?: React.ReactNode }) {
  return (
    <div className="card p-5">
      <h2 className="text-[17px] font-semibold text-ink">{title}</h2>
      <ol className="mt-4 space-y-3">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3 text-sm text-ink">
            <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-canvas text-xs font-bold text-muted">{i + 1}</span>
            <span className="pt-0.5">{s}</span>
          </li>
        ))}
      </ol>
      {note && <p className="mt-4 text-[13px] text-muted">{note}</p>}
    </div>
  );
}
