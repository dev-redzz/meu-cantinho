import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({ label, value, icon: Icon, hint, highlight, iconClass }: {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  hint?: React.ReactNode;
  highlight?: boolean;
  iconClass?: string;
}) {
  return (
    <div className={cn("card p-5", highlight && "border-brand-200 bg-brand-50/60")}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        <Icon className={cn("size-5 text-brand-600", iconClass)} strokeWidth={1.8} />
      </div>
      <p className="mt-2 text-[26px] font-semibold tracking-tight text-ink tabular-nums">{value}</p>
      {hint && <div className="mt-1.5 text-[13px] text-muted">{hint}</div>}
    </div>
  );
}
