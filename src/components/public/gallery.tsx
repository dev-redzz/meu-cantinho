"use client";

import Image from "next/image";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Images, X } from "lucide-react";
import { Modal } from "@/components/ui/overlay";
import { cn } from "@/lib/utils";

export function Gallery({ photos, name }: { photos: string[]; name: string }) {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  if (!photos.length) {
    return <div className="grid aspect-[21/9] place-items-center rounded-2xl bg-canvas text-muted"><Images className="size-10" /></div>;
  }
  const show = (n: number) => { setI(n); setOpen(true); };
  const side = photos.slice(1, 5);
  return (
    <>
      <div className={cn("grid gap-2 overflow-hidden rounded-2xl", side.length ? "md:grid-cols-[1.6fr_1fr] md:grid-rows-1" : "")}>
        <button onClick={() => show(0)} className="relative aspect-[4/3] md:aspect-auto md:h-[420px]" aria-label="Abrir galeria">
          <Image src={`/api/img/${photos[0]}`} alt={name} fill priority sizes="(min-width:768px) 60vw, 100vw" className="object-cover" unoptimized />
        </button>
        {side.length > 0 && (
          <div className={cn("hidden gap-2 md:grid md:h-[420px]", side.length >= 3 ? "grid-cols-2 grid-rows-2" : side.length === 2 ? "grid-cols-1 grid-rows-2" : "grid-cols-1 grid-rows-1")}>
            {side.map((p, k) => (
              <button key={p} onClick={() => show(k + 1)} className={cn("relative overflow-hidden", side.length === 3 && k === 0 && "row-span-2")} aria-label={`Foto ${k + 2}`}>
                <Image src={`/api/img/${p}`} alt="" fill sizes="20vw" className="object-cover transition hover:scale-105" unoptimized />
                {k === side.length - 1 && photos.length > 5 && <span className="absolute right-3 bottom-3 rounded-lg bg-white px-3 py-1.5 text-sm font-medium shadow">+{photos.length - 5} fotos</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      <button onClick={() => show(0)} className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-brand-600 md:hidden"><Images className="size-4" /> Ver as {photos.length} fotos</button>
      <Modal open={open} onClose={() => setOpen(false)} title={`${name} · ${i + 1} de ${photos.length}`} size="max-w-5xl">
        <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-navy-950">
          <Image src={`/api/img/${photos[i]}`} alt={`${name} foto ${i + 1}`} fill sizes="90vw" className="object-contain" unoptimized />
          {photos.length > 1 && (
            <>
              <button onClick={() => setI((i - 1 + photos.length) % photos.length)} className="absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow" aria-label="Anterior"><ChevronLeft className="size-5" /></button>
              <button onClick={() => setI((i + 1) % photos.length)} className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow" aria-label="Próxima"><ChevronRight className="size-5" /></button>
            </>
          )}
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {photos.map((p, k) => (
            <button key={p} onClick={() => setI(k)} className={cn("relative h-16 w-24 shrink-0 overflow-hidden rounded-lg", k === i && "ring-2 ring-brand-600")}>
              <Image src={`/api/img/${p}`} alt="" fill sizes="96px" className="object-cover" unoptimized />
            </button>
          ))}
        </div>
      </Modal>
    </>
  );
}
