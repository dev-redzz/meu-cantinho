import { cn, initials } from "@/lib/utils";

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-navy-900 text-[13px] font-semibold text-white", className)} aria-hidden>
      {initials(name)}
    </span>
  );
}
