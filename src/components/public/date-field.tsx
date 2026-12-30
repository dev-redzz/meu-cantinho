"use client";

import { useRef, useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

function fmt(v: string) {
  if (!v) return "";
  const [y, m, d] = v.split("-");
  return `${d}/${m}/${y}`;
}

export function openPicker(el: HTMLInputElement | null) {
  if (!el) return;
  try {
    el.showPicker();
  } catch {
    el.focus();
  }
}

/** Campo de data em que o bloco inteiro abre o calendário nativo. */
export function SearchDateField({ name, defaultValue, className }: { name: string; defaultValue?: string; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(defaultValue ?? "");
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => openPicker(ref.current)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), openPicker(ref.current))}
      className={cn("relative flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 hover:bg-canvas", className)}
      aria-label="Escolher data"
    >
      <CalendarDays className="size-5 shrink-0 text-brand-600" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">Data</span>
        <span className={cn("block truncate text-sm", value ? "text-ink" : "text-muted/70")}>{value ? fmt(value) : "Selecionar data"}</span>
      </span>
      <ChevronDown className="size-4 shrink-0 text-muted" />
      <input
        ref={ref}
        type="date"
        name={name}
        min={today}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-3 h-0 w-0 opacity-0"
      />
    </div>
  );
}

/** Campo de data no estilo dos inputs, em português, com o bloco todo clicável. */
export function FilterDateField({ id, name, defaultValue, placeholder = "Qualquer data", onChange }: { id: string; name: string; defaultValue?: string; placeholder?: string; onChange?: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(defaultValue ?? "");
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="relative">
      <button
        type="button"
        id={id}
        onClick={() => openPicker(ref.current)}
        className="input flex w-full items-center justify-between gap-2 text-left"
      >
        <span className={cn(value ? "text-ink" : "text-muted/80")}>{value ? fmt(value) : placeholder}</span>
        <CalendarDays className="size-4 shrink-0 text-muted" />
      </button>
      {value && (
        <button type="button" onClick={() => { setValue(""); onChange?.(""); }} aria-label="Limpar data" className="absolute top-1/2 right-9 -translate-y-1/2 rounded px-1.5 text-xs font-medium text-muted hover:text-ink">
          Limpar
        </button>
      )}
      <input ref={ref} type="date" name={name} value={value} min={today} onChange={(e) => { setValue(e.target.value); onChange?.(e.target.value); }} tabIndex={-1} aria-hidden className="pointer-events-none absolute inset-0 opacity-0" />
    </div>
  );
}
