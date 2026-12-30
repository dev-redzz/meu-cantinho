"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Heart } from "lucide-react";
import { toggleFavoriteAction } from "@/app/extras-actions";
import { cn } from "@/lib/utils";

export function FavoriteButton({ spaceId, initial, loginHref, variant = "pill", className }: { spaceId: string; initial: boolean; loginHref: string; variant?: "pill" | "icon"; className?: string }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  const click = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const prev = on;
    setOn(!prev);
    start(async () => {
      const r = await toggleFavoriteAction(spaceId);
      if (!r.ok) {
        setOn(prev);
        if (r.login) router.push(loginHref);
        else toast.error(r.error);
        return;
      }
      setOn(Boolean(r.on));
      toast.success(r.message);
      router.refresh();
    });
  };
  if (variant === "icon")
    return (
      <button type="button" onClick={click} disabled={pending} aria-pressed={on} aria-label={on ? "Remover dos favoritos" : "Salvar nos favoritos"} className={cn("grid size-9 place-items-center rounded-full bg-white/95 shadow-sm transition hover:scale-105", className)}>
        <Heart className={cn("size-[18px]", on ? "fill-[#e5484d] text-[#e5484d]" : "text-navy-900")} />
      </button>
    );
  return (
    <button type="button" onClick={click} disabled={pending} aria-pressed={on} className={cn("inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-medium text-ink transition hover:bg-canvas", className)}>
      <Heart className={cn("size-4", on && "fill-[#e5484d] text-[#e5484d]")} /> {on ? "Salvo" : "Salvar"}
    </button>
  );
}
