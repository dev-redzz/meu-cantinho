"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Copy, ExternalLink, Link2, QrCode, Share2 } from "lucide-react";
import { WhatsappIcon } from "@/components/ui/whatsapp-menu";
import { cn } from "@/lib/utils";

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const el = document.createElement("textarea");
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    el.remove();
  }
}

export function ShareLinkCard({ url, name, active, qr }: { url: string; name: string; active: boolean; qr?: string }) {
  const [done, setDone] = useState(false);
  const wa = `https://wa.me/?text=${encodeURIComponent(`Conheça ${name}: ${url}`)}`;
  const onCopy = async () => {
    await copy(url);
    setDone(true);
    toast.success("Link copiado.");
    setTimeout(() => setDone(false), 2000);
  };
  return (
    <div className="card p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Link2 className="size-5" /></span>
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold text-ink">Link do anúncio</h2>
          <p className="text-sm text-muted">Mande para clientes, coloque na bio do Instagram ou imprima o QR Code e deixe na portaria. Quem abrir vê as fotos, o preço e já pode pedir a reserva.</p>
        </div>
      </div>
      {active ? (
        <>
          <div className="mt-4 flex items-stretch overflow-hidden rounded-xl border border-line bg-canvas">
            <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Link do anúncio" className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-ink outline-none" />
            <button type="button" onClick={onCopy} className={cn("flex shrink-0 items-center gap-1.5 border-l border-line px-4 text-sm font-semibold transition", done ? "bg-ok-bg text-ok" : "bg-white text-brand-600 hover:bg-brand-50")}>
              {done ? <Check className="size-4" /> : <Copy className="size-4" />} {done ? "Copiado" : "Copiar"}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#25d366] px-3.5 text-sm font-semibold text-white hover:bg-[#1ebe5b]">
              <WhatsappIcon className="size-4" /> Enviar no WhatsApp
            </a>
            <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3.5 text-sm font-medium text-ink hover:bg-canvas">
              <ExternalLink className="size-4" /> Abrir anúncio
            </a>
            {qr && (
              <a href={qr} download={`QR Code - ${name.replace(/[^\p{L}\p{N} _-]/gu, "")}.png`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3.5 text-sm font-medium text-ink hover:bg-canvas">
                <QrCode className="size-4" /> Baixar QR Code
              </a>
            )}
          </div>
        </>
      ) : (
        <p className="mt-4 rounded-xl bg-canvas px-4 py-3 text-sm text-muted">O espaço está inativo, então o link não abre para os clientes. Ative o espaço para divulgar.</p>
      )}
    </div>
  );
}

export function CopyLinkButton({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await copy(url);
        setDone(true);
        toast.success("Link do anúncio copiado.");
        setTimeout(() => setDone(false), 2000);
      }}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[13px] font-medium text-ink transition hover:bg-canvas"
    >
      {done ? <Check className="size-3.5 text-ok" /> : <Link2 className="size-3.5" />} {done ? "Copiado" : "Copiar link"}
    </button>
  );
}

export function ShareButton({ title }: { title: string }) {
  const onShare = async () => {
    const url = window.location.href.split("?")[0];
    if (navigator.share) {
      try {
        await navigator.share({ title, text: `Olha esse espaço: ${title}`, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    await copy(url);
    toast.success("Link copiado. Agora é só colar onde quiser.");
  };
  return (
    <button type="button" onClick={onShare} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-medium text-ink transition hover:bg-canvas">
      <Share2 className="size-4" /> Compartilhar
    </button>
  );
}
