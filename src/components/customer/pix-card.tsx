"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";

export function PixCopy({ payload }: { payload: string }) {
  return (
    <div className="flex items-center gap-2">
      <input readOnly value={payload} className="input h-9 flex-1 truncate font-mono text-xs" aria-label="Pix copia e cola" onFocus={(e) => e.target.select()} />
      <button
        type="button"
        onClick={async () => { await navigator.clipboard.writeText(payload); toast.success("Código Pix copiado."); }}
        className="grid size-9 place-items-center rounded-lg border border-line text-muted hover:bg-canvas hover:text-ink"
        aria-label="Copiar código Pix"
      >
        <Copy className="size-4" />
      </button>
    </div>
  );
}
