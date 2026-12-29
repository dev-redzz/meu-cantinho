"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImagePlus, Loader2, Star, Trash2, UploadCloud, X } from "lucide-react";
import { ActionForm, Field, Input, Select, SubmitButton } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { uploadPhotosAction, deletePhotoAction, makeCoverAction, addPriceRuleAction, deletePriceRuleAction } from "@/app/painel/espacos/actions";
import { brl, cn, PRICE_KIND_LABEL } from "@/lib/utils";

export function PhotosManager({ spaceId, photos }: { spaceId: string; photos: { id: string }[] }) {
  const [files, setFiles] = useState<File[]>([]);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const add = (list: FileList | null) => {
    if (!list) return;
    setFiles((f) => [...f, ...Array.from(list).filter((x) => x.type.startsWith("image/"))].slice(0, 30));
  };

  const upload = () =>
    start(async () => {
      let sent = 0;
      for (const f of files) {
        const fd = new FormData();
        fd.append("photos", f);
        const res = await uploadPhotosAction(spaceId, null, fd);
        if (!res?.ok) {
          toast.error(`${f.name}: ${res?.error ?? "falha no envio."}`);
          break;
        }
        sent++;
      }
      if (sent) toast.success(sent === 1 ? "Foto enviada." : `${sent} fotos enviadas.`);
      setFiles((list) => list.slice(sent));
      router.refresh();
    });

  const act = (fn: () => Promise<{ ok?: boolean; message?: string; error?: string } | null>) =>
    start(async () => {
      const r = await fn();
      if (r?.ok) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r?.error ?? "Erro");
    });

  return (
    <div>
      {photos.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p, i) => (
            <div key={p.id} className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-canvas">
              <Image src={`/api/img/${p.id}`} alt={`Foto ${i + 1}`} fill sizes="300px" className="object-cover" unoptimized />
              {i === 0 && <Badge tone="navy" className="absolute top-2 left-2">Capa</Badge>}
              <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                {i !== 0 && (
                  <button disabled={pending} onClick={() => act(() => makeCoverAction(p.id))} className="rounded-lg bg-white/95 px-2 py-1 text-xs font-medium text-ink shadow" title="Usar como capa">
                    <Star className="inline size-3.5" /> Capa
                  </button>
                )}
                <button disabled={pending} onClick={() => act(() => deletePhotoAction(p.id))} className="rounded-lg bg-white/95 p-1.5 text-bad shadow" aria-label="Remover foto">
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="mb-4 rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">Espaços com fotos recebem muito mais pedidos. Envie ao menos 4 fotos.</p>
      )}

      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
        className={cn("mt-4 rounded-xl border-2 border-dashed border-line p-6 text-center transition", drag && "border-brand-500 bg-brand-50")}
      >
        <UploadCloud className="mx-auto size-7 text-muted" />
        <p className="mt-2 text-sm text-ink">Arraste fotos aqui ou</p>
        <Button variant="outline" size="sm" className="mt-2" onClick={() => inputRef.current?.click()}>
          <ImagePlus className="size-4" /> Escolher fotos
        </Button>
        <p className="mt-2 text-xs text-muted">JPG, PNG ou WEBP, até 10 MB cada. Para ficar nítida, use fotos com pelo menos 1600 px de largura.</p>
        <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      </div>
      {files.length > 0 && (
        <div className="mt-4">
          <div className="flex flex-wrap gap-2">
            {files.map((f, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 rounded-lg bg-canvas px-2.5 py-1 text-xs text-ink">
                {f.name.slice(0, 28)}
                <button onClick={() => setFiles((l) => l.filter((_, j) => j !== i))} aria-label="Remover da lista"><X className="size-3" /></button>
              </span>
            ))}
          </div>
          <Button className="mt-3" onClick={upload} disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            Enviar {files.length} {files.length === 1 ? "foto" : "fotos"}
          </Button>
        </div>
      )}
    </div>
  );
}

export function PriceRules({ spaceId, base, rules }: { spaceId: string; base: { priceCents: number; kind: string }; rules: { id: string; label: string; kind: string; priceCents: number }[] }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div>
      <ul className="divide-y divide-line rounded-xl border border-line">
        <li className="flex items-center justify-between px-4 py-3">
          <span className="text-sm text-ink">Valor base <span className="text-muted">· por {PRICE_KIND_LABEL[base.kind]}</span></span>
          <span className="font-semibold">{brl(base.priceCents)}</span>
        </li>
        {rules.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm text-ink">{r.label} <span className="text-muted">· por {PRICE_KIND_LABEL[r.kind]}</span></span>
            <span className="flex items-center gap-3">
              <span className="font-semibold">{brl(r.priceCents)}</span>
              <button
                disabled={pending}
                onClick={() => start(async () => { const x = await deletePriceRuleAction(r.id); if (x?.ok) { toast.success(x.message); router.refresh(); } })}
                className="rounded-lg p-1.5 text-muted hover:bg-bad-bg hover:text-bad"
                aria-label={`Remover ${r.label}`}
              >
                <Trash2 className="size-4" />
              </button>
            </span>
          </li>
        ))}
      </ul>
      <ActionForm action={addPriceRuleAction.bind(null, spaceId)} resetOnSuccess className="mt-4 grid gap-3 sm:grid-cols-[1fr_160px_140px_auto] sm:items-end">
        <Field label="Nome da opção" name="label"><Input name="label" placeholder="Ex.: Fim de semana, Casamento" /></Field>
        <Field label="Cobrado por" name="kind">
          <Select name="kind" defaultValue="diaria">
            <option value="diaria">Diária</option>
            <option value="periodo">Período</option>
            <option value="hora">Hora</option>
            <option value="evento">Evento</option>
          </Select>
        </Field>
        <Field label="Valor (R$)" name="price"><Input name="price" inputMode="decimal" placeholder="0,00" /></Field>
        <SubmitButton variant="outline">Adicionar</SubmitButton>
      </ActionForm>
    </div>
  );
}
