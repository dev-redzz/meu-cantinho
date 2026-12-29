"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonClass } from "./button";

export function WhatsappIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.05-.17-.3-.02-.46.13-.6.13-.14.3-.35.44-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.6-.91-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.48.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.4 9.4 0 0 1-1.45-5.02c0-5.2 4.24-9.43 9.45-9.43a9.4 9.4 0 0 1 9.43 9.44c0 5.2-4.24 9.43-9.44 9.43m8.04-17.47A11.3 11.3 0 0 0 12.04.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.6 23.6l6-1.57a11.3 11.3 0 0 0 5.43 1.38h.01c6.26 0 11.36-5.1 11.36-11.36 0-3.03-1.18-5.89-3.32-8.03" />
    </svg>
  );
}

export function WhatsappMenu({ options, label = "Enviar no WhatsApp", className }: { options: { key: string; label: string; href: string; suggested?: boolean }[]; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  if (!options.length) return null;
  const suggested = options.find((o) => o.suggested);
  return (
    <div className={cn("relative", className)} ref={ref}>
      <div className="flex">
        {suggested ? (
          <a href={suggested.href} target="_blank" rel="noopener noreferrer" className={cn(buttonClass({ className: "rounded-r-none bg-[#1fa855] hover:bg-[#178a45]" }), "flex-1")}>
            <WhatsappIcon className="size-4" /> {suggested.label}
          </a>
        ) : (
          <button onClick={() => setOpen((v) => !v)} className={cn(buttonClass({ className: "rounded-r-none bg-[#1fa855] hover:bg-[#178a45]" }), "flex-1")}>
            <WhatsappIcon className="size-4" /> {label}
          </button>
        )}
        <button onClick={() => setOpen((v) => !v)} className={buttonClass({ className: "rounded-l-none border-l border-white/25 bg-[#1fa855] px-2.5 hover:bg-[#178a45]" })} aria-label="Outras mensagens" aria-expanded={open}>
          <ChevronDown className="size-4" />
        </button>
      </div>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-72 rounded-xl border border-line bg-white p-1.5 shadow-lift">
          <p className="px-3 py-1.5 text-xs text-muted">Escolha a mensagem pronta</p>
          {options.map((o) => (
            <a key={o.key} href={o.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-canvas">
              <MessageCircle className="size-4 text-[#1fa855]" /> {o.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
