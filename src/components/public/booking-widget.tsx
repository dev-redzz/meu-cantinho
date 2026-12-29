"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { ActionForm, Field, Input, Select, Textarea, Checkbox, SubmitButton } from "@/components/ui/form";
import { openPicker } from "./date-field";
import { requestReservationAction } from "@/app/(site)/espacos/[slug]/actions";
import { brl, cn, PRICE_KIND_LABEL } from "@/lib/utils";

type Opt = { id: string; label: string; kind: string; priceCents: number };

function qty(kind: string, s: Date, e: Date) {
  const ms = e.getTime() - s.getTime();
  if (!(ms > 0)) return 0;
  if (kind === "hora") return Math.max(1, Math.ceil(ms / 3600_000));
  if (kind === "diaria") return Math.max(1, Math.ceil(ms / 86400_000 - 0.01));
  return 1;
}
const word: Record<string, [string, string]> = { diaria: ["diária", "diárias"], hora: ["hora", "horas"], periodo: ["período", "períodos"], evento: ["evento", "eventos"] };

export function BookingWidget({
  space, options, busy, today, viewer, loginHref,
}: {
  space: { id: string; capacity: number; basePriceCents: number; priceKind: string; depositPercent: number; checkInTime: string; checkOutTime: string };
  options: Opt[];
  busy: string[];
  today: string;
  viewer: "guest" | "customer" | "staff";
  loginHref: string;
}) {
  const all: Opt[] = [{ id: "base", label: "Valor base", kind: space.priceKind, priceCents: space.basePriceCents }, ...options];
  const [opt, setOpt] = useState("base");
  const [sd, setSd] = useState("");
  const [ed, setEd] = useState("");
  const [st, setSt] = useState(space.checkInTime);
  const [et, setEt] = useState(space.checkOutTime);
  const o = all.find((x) => x.id === opt)!;
  const busySet = useMemo(() => new Set(busy), [busy]);

  const calc = useMemo(() => {
    if (!sd || !ed) return null;
    const q = qty(o.kind, new Date(`${sd}T${st}:00-03:00`), new Date(`${ed}T${et}:00-03:00`));
    if (!q) return null;
    const total = q * o.priceCents;
    return { q, total, dep: Math.round((total * space.depositPercent) / 100) };
  }, [sd, ed, st, et, o, space.depositPercent]);

  const rangeBusy = useMemo(() => {
    if (!sd || !ed) return false;
    for (let d = new Date(`${sd}T12:00:00Z`); d <= new Date(`${ed}T12:00:00Z`); d = new Date(d.getTime() + 86400_000)) {
      if (busySet.has(d.toISOString().slice(0, 10))) return true;
    }
    return false;
  }, [sd, ed, busySet]);

  return (
    <div className="card p-5 shadow-lift">
      <p className="text-2xl font-semibold">{brl(o.priceCents)} <span className="text-base font-normal text-muted">/ {PRICE_KIND_LABEL[o.kind]}</span></p>
      <ActionForm action={requestReservationAction} className="mt-4 space-y-3">
        <input type="hidden" name="spaceId" value={space.id} />
        {all.length > 1 && (
          <Field label="Opção de preço" name="priceOption">
            <Select name="priceOption" value={opt} onChange={(e) => setOpt(e.target.value)}>
              {all.map((x) => <option key={x.id} value={x.id}>{x.label} — {brl(x.priceCents)} / {PRICE_KIND_LABEL[x.kind]}</option>)}
            </Select>
          </Field>
        )}
        {all.length === 1 && <input type="hidden" name="priceOption" value="base" />}
        <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-line">
          <label className="cursor-pointer border-r border-b border-line px-3 py-2 hover:bg-canvas" onClick={(e) => openPicker(e.currentTarget.querySelector("input"))}>
            <span className="block text-[11px] font-semibold text-muted">ENTRADA</span>
            <input type="date" name="startDate" min={today} value={sd} onChange={(e) => { setSd(e.target.value); if (!ed || ed < e.target.value) setEd(e.target.value); }} className="w-full bg-transparent text-sm outline-none" required />
          </label>
          <label className="cursor-pointer border-b border-line px-3 py-2 hover:bg-canvas" onClick={(e) => openPicker(e.currentTarget.querySelector("input"))}>
            <span className="block text-[11px] font-semibold text-muted">SAÍDA</span>
            <input type="date" name="endDate" min={sd || today} value={ed} onChange={(e) => setEd(e.target.value)} className="w-full bg-transparent text-sm outline-none" required />
          </label>
          <label className="cursor-pointer border-r border-line px-3 py-2 hover:bg-canvas" onClick={(e) => openPicker(e.currentTarget.querySelector("input"))}>
            <span className="block text-[11px] font-semibold text-muted">HORÁRIO</span>
            <input type="time" name="startTime" value={st} onChange={(e) => setSt(e.target.value)} className="w-full bg-transparent text-sm outline-none" />
          </label>
          <label className="cursor-pointer px-3 py-2 hover:bg-canvas" onClick={(e) => openPicker(e.currentTarget.querySelector("input"))}>
            <span className="block text-[11px] font-semibold text-muted">HORÁRIO</span>
            <input type="time" name="endTime" value={et} onChange={(e) => setEt(e.target.value)} className="w-full bg-transparent text-sm outline-none" />
          </label>
        </div>
        <Field name="startDate">{null}</Field>
        <Field name="endDate">{null}</Field>
        <Field label="Pessoas" name="guests" hint={`Máximo de ${space.capacity}`}>
          <Input name="guests" type="number" min={1} max={space.capacity} defaultValue={Math.min(10, space.capacity)} required />
        </Field>
        <Field label="Tipo de evento (opcional)" name="eventType"><Input name="eventType" placeholder="Aniversário, confraternização..." /></Field>
        <Field label="Mensagem ao proprietário (opcional)" name="notes"><Textarea name="notes" rows={2} /></Field>

        {rangeBusy && <p className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">Parte desse período já está ocupada. Escolha outras datas.</p>}

        {viewer === "guest" && (
          <div className="space-y-3 rounded-xl bg-canvas p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Seus dados</p>
              <Link href={loginHref} className="text-sm font-medium text-brand-600">Já tenho conta</Link>
            </div>
            <Field label="Nome completo" name="name"><Input name="name" autoComplete="name" /></Field>
            <Field label="E-mail" name="email"><Input name="email" type="email" autoComplete="email" /></Field>
            <Field label="WhatsApp" name="phone"><Input name="phone" inputMode="tel" autoComplete="tel" /></Field>
            <Field label="Crie uma senha" name="password" hint="Para acompanhar a reserva na sua área do cliente."><Input name="password" type="password" autoComplete="new-password" /></Field>
            <Field name="terms"><Checkbox name="terms" label={<span>Aceito os <Link href="/termos" target="_blank" className="text-brand-600 underline">termos</Link> e a <Link href="/privacidade" target="_blank" className="text-brand-600 underline">privacidade</Link>.</span>} /></Field>
          </div>
        )}
        {viewer === "staff" ? (
          <p className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">Você está conectado como proprietário. Para reservar, saia e use uma conta de cliente.</p>
        ) : (
          <SubmitButton size="lg" className="w-full" pendingText="Enviando...">Solicitar reserva</SubmitButton>
        )}
        <p className="text-center text-xs text-muted">Você não paga nada agora. O proprietário confirma a disponibilidade.</p>
      </ActionForm>
      {calc && (
        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt>{brl(o.priceCents)} × {calc.q} {word[o.kind]![calc.q === 1 ? 0 : 1]}</dt><dd>{brl(calc.total)}</dd></div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Total</dt><dd>{brl(calc.total)}</dd></div>
          <div className="flex justify-between text-muted"><dt>Sinal para reservar ({space.depositPercent}%)</dt><dd className="font-medium text-ink">{brl(calc.dep)}</dd></div>
        </dl>
      )}
      <p className="mt-4 flex items-center justify-center gap-1.5 rounded-lg bg-canvas px-3 py-2 text-xs text-muted"><ShieldCheck className="size-4" /> Contrato e comprovantes ficam na sua área do cliente</p>
    </div>
  );
}

export function AvailabilityCalendar({ busy, today }: { busy: string[]; today: string }) {
  const set = useMemo(() => new Set(busy), [busy]);
  const [offset, setOffset] = useState(0);
  const base = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
  const months = [0, 1].map((i) => {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + offset + i, 1, 12));
    return d;
  });
  const names = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  return (
    <div>
      <div className="mb-3 flex items-center justify-end gap-1">
        <button type="button" disabled={offset === 0} onClick={() => setOffset((o) => o - 1)} className="rounded-lg border border-line p-1.5 disabled:opacity-40" aria-label="Meses anteriores"><ChevronLeft className="size-4" /></button>
        <button type="button" disabled={offset >= 10} onClick={() => setOffset((o) => o + 1)} className="rounded-lg border border-line p-1.5 disabled:opacity-40" aria-label="Próximos meses"><ChevronRight className="size-4" /></button>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        {months.map((m) => {
          const y = m.getUTCFullYear(), mo = m.getUTCMonth();
          const first = new Date(Date.UTC(y, mo, 1, 12)).getUTCDay();
          const days = new Date(Date.UTC(y, mo + 1, 0, 12)).getUTCDate();
          return (
            <div key={`${y}-${mo}`}>
              <p className="mb-2 text-center text-sm font-semibold">{names[mo]} {y}</p>
              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <span key={i} className="py-1 text-muted">{d}</span>)}
                {Array.from({ length: first }, (_, i) => <span key={`e${i}`} />)}
                {Array.from({ length: days }, (_, i) => {
                  const iso = `${y}-${String(mo + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
                  const past = iso < today;
                  const isBusy = set.has(iso);
                  return (
                    <span key={iso} className={cn("grid aspect-square place-items-center rounded-lg text-[13px]", past ? "text-muted/40" : isBusy ? "bg-[#eceff4] text-muted line-through" : "bg-brand-50 font-medium text-navy-800")} title={isBusy ? "Indisponível" : past ? undefined : "Disponível"}>
                      {i + 1}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-brand-50 ring-1 ring-brand-200" /> Disponível</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-[#eceff4]" /> Indisponível</span>
      </div>
    </div>
  );
}
