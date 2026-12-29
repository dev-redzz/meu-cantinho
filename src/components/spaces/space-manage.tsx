"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImagePlus, Loader2, Pencil, Plus, Star, Trash2, UploadCloud, X } from "lucide-react";
import { ActionForm, Checkbox, Field, Input, Select, SubmitButton } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import type { ActionState } from "@/lib/actions";
import { WEEKDAYS, describeOption, isFixedPrice, type PriceOption } from "@/lib/packages";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { uploadPhotosAction, deletePhotoAction, makeCoverAction, addPriceRuleAction, updatePriceRuleAction, deletePriceRuleAction, setOfferBasePriceAction } from "@/app/painel/espacos/actions";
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

type Rule = PriceOption;

export function PriceRules({ spaceId, base, rules }: { spaceId: string; base: { priceCents: number; kind: string; checkInTime: string; checkOutTime: string; offer: boolean }; rules: Rule[] }) {
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<Rule | "new" | null>(null);
  const router = useRouter();
  const times = { checkInTime: base.checkInTime, checkOutTime: base.checkOutTime };
  const baseOpt = { id: "base", label: "Valor base", kind: base.kind, priceCents: base.priceCents, startDays: [], startTime: null, endTime: null, durationDays: null, flexTime: false };
  return (
    <div>
      <ul className="divide-y divide-line rounded-xl border border-line">
        <li className={cn("flex items-center justify-between gap-3 px-4 py-3", !base.offer && "bg-canvas/60")}>
          <span className="min-w-0">
            <span className={cn("block text-sm font-medium", base.offer ? "text-ink" : "text-muted line-through")}>Valor base <span className="font-normal text-muted no-underline">· por {PRICE_KIND_LABEL[base.kind]}</span></span>
            <span className="block text-xs text-muted">{base.offer ? `${describeOption(baseOpt, times)} · muda em “Dados do espaço”` : "Escondido: o cliente só vê as opções abaixo"}</span>
          </span>
          <span className="flex shrink-0 items-center gap-3">
            <span className="font-semibold">{brl(base.priceCents)}</span>
            {rules.length > 0 && (
              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted" title="Mostrar o valor base como opção na reserva">
                <input
                  type="checkbox"
                  checked={base.offer}
                  disabled={pending}
                  onChange={(e) => { const v = e.target.checked; start(async () => { const x = await setOfferBasePriceAction(spaceId, v); if (x?.ok) toast.success(x.message); else if (x?.error) toast.error(x.error); router.refresh(); }); }}
                  className="size-4 accent-brand-600"
                />
                Oferecer
              </label>
            )}
          </span>
        </li>
        {rules.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-ink">{r.label} <span className="font-normal text-muted">· {isFixedPrice(r) ? "valor fechado" : `por ${PRICE_KIND_LABEL[r.kind]}`}</span></span>
              <span className="block text-xs text-muted">{describeOption(r, times)}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              <span className="mr-1.5 font-semibold">{brl(r.priceCents)}</span>
              <button type="button" onClick={() => setEditing(r)} className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink" aria-label={`Editar ${r.label}`}>
                <Pencil className="size-4" />
              </button>
              <button
                type="button"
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
      <Button type="button" variant="outline" className="mt-4" onClick={() => setEditing("new")}>
        <Plus className="size-4" /> Nova opção de preço
      </Button>
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Nova opção de preço" : "Editar opção de preço"} size="max-w-xl">
        {editing && (
          <RuleForm
            key={editing === "new" ? "new" : editing.id}
            rule={editing === "new" ? null : editing}
            times={times}
            action={editing === "new" ? addPriceRuleAction.bind(null, spaceId) : updatePriceRuleAction.bind(null, editing.id)}
            onDone={() => { setEditing(null); router.refresh(); }}
          />
        )}
      </Modal>
    </div>
  );
}

function RuleForm({ rule, times, action, onDone }: { rule: Rule | null; times: { checkInTime: string; checkOutTime: string }; action: (s: ActionState, fd: FormData) => Promise<ActionState>; onDone: () => void }) {
  const [kind, setKind] = useState(rule?.kind ?? "periodo");
  const [days, setDays] = useState<number[]>(rule?.startDays?.length ? rule.startDays : [0, 1, 2, 3, 4, 5, 6]);
  const [flex, setFlex] = useState(rule?.flexTime ?? false);
  const [startTime, setStartTime] = useState(rule?.startTime ?? "");
  const [endTime, setEndTime] = useState(rule?.endTime ?? "");
  const [duration, setDuration] = useState(rule?.durationDays != null ? String(rule.durationDays) : "1");
  const [label, setLabel] = useState(rule?.label ?? "");
  const fixed = kind === "periodo" || kind === "evento";
  const hourly = kind === "hora";
  const preview: Rule = {
    id: "x", label, kind, priceCents: 0,
    startDays: days.length === 7 ? [] : days,
    startTime: startTime || null, endTime: endTime || null,
    durationDays: fixed ? (duration === "" ? null : Number(duration)) : null,
    flexTime: hourly || flex,
  };
  const toggle = (d: number) => setDays((list) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d].sort()));
  return (
    <ActionForm action={action} onSuccess={() => onDone()} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[1fr_150px]">
        <Field label="Nome da opção" name="label"><Input name="label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex.: Sábado e domingo" /></Field>
        <Field label="Valor (R$)" name="price"><Input name="price" inputMode="decimal" defaultValue={rule ? (rule.priceCents / 100).toFixed(2).replace(".", ",") : ""} placeholder="0,00" /></Field>
      </div>
      <Field label="Como cobra" name="kind">
        <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="periodo">Pacote com valor fechado</option>
          <option value="diaria">Por dia (diária)</option>
          <option value="hora">Por hora</option>
          <option value="evento">Por evento (valor fechado)</option>
        </Select>
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">Dias em que o cliente pode entrar</legend>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((w, i) => (
            <label key={w} className={cn("cursor-pointer rounded-lg border px-3 py-2 text-sm font-medium transition select-none", days.includes(i) ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line text-muted hover:border-brand-300")}>
              <input type="checkbox" name="startDays" value={i} checked={days.includes(i)} onChange={() => toggle(i)} className="sr-only" />
              {w.slice(0, 3)}
            </label>
          ))}
        </div>
        {days.length === 0 && <p className="mt-1.5 text-xs text-bad">Marque pelo menos um dia.</p>}
      </fieldset>

      {!hourly && (
        <Checkbox name="flexTime" checked={flex} onChange={(e) => setFlex(e.target.checked)} label="Deixar o cliente escolher os horários" />
      )}

      {!(hourly || flex) && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Entrada às" name="startTime" hint={`Vazio = ${times.checkInTime}`}><Input name="startTime" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} /></Field>
          {fixed && (
            <Field label="Saída" name="durationDays">
              <Select name="durationDays" value={duration} onChange={(e) => setDuration(e.target.value)}>
                <option value="0">No mesmo dia</option>
                <option value="1">No dia seguinte</option>
                {[2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n} dias depois</option>)}
                <option value="">O cliente escolhe</option>
              </Select>
            </Field>
          )}
          <Field label="Saída às" name="endTime" hint={`Vazio = ${times.checkOutTime}`}><Input name="endTime" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} /></Field>
        </div>
      )}
      {(hourly || flex) && fixed && <input type="hidden" name="durationDays" value="" />}

      <Field label="Observação para o cliente" name="description" hint="Opcional. Ex.: inclui roupa de cama, máximo de 30 pessoas.">
        <Input name="description" defaultValue={rule?.description ?? ""} maxLength={160} />
      </Field>

      <div className="rounded-xl bg-canvas px-4 py-3 text-sm">
        <span className="block text-xs font-semibold text-muted">Como o cliente vai ver</span>
        <span className="mt-0.5 block font-medium text-ink">{label || "Nome da opção"}</span>
        <span className="block text-muted">{describeOption(preview, times)}</span>
      </div>

      <div className="flex justify-end"><SubmitButton>{rule ? "Salvar alterações" : "Adicionar opção"}</SubmitButton></div>
    </ActionForm>
  );
}
