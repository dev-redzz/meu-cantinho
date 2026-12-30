"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, Lock, Minus, Plus, ShieldCheck, UserRound } from "lucide-react";
import { ActionForm, Field, Input, Select, Textarea, Checkbox, SubmitButton } from "@/components/ui/form";
import { openPicker } from "./date-field";
import { requestReservationAction } from "@/app/(site)/espacos/[slug]/actions";
import { brl, cn, PRICE_KIND_LABEL } from "@/lib/utils";
import { applyFees, stayDays, FEE_CHARGE_LABEL, type FeeDef } from "@/lib/fees";
import { addDays, baseOption, daysList, describeOption, effectiveTimes, isFixedPrice, isFlexTime, isPackage, weekdayOf, type PriceOption } from "@/lib/packages";

type Opt = PriceOption;

function qty(kind: string, s: Date, e: Date) {
  const ms = e.getTime() - s.getTime();
  if (!(ms > 0)) return 0;
  if (kind === "hora") return Math.max(1, Math.ceil(ms / 3600_000));
  if (kind === "diaria") return Math.max(1, Math.ceil(ms / 86400_000 - 0.01));
  return 1;
}
const word: Record<string, [string, string]> = { diaria: ["diária", "diárias"], hora: ["hora", "horas"], periodo: ["período", "períodos"], evento: ["evento", "eventos"] };
const WEEK = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function fmtDay(v: string) {
  if (!v) return "";
  const d = new Date(`${v}T12:00:00Z`);
  return `${WEEK[d.getUTCDay()]}, ${v.slice(8, 10)}/${v.slice(5, 7)}`;
}

function PickerCell({ label, value, display, placeholder, icon: Icon, type, name, min, onChange, className, locked }: {
  label: string; value: string; display: string; placeholder: string; icon: typeof Clock; type: "date" | "time"; name: string; min?: string; onChange: (v: string) => void; className?: string; locked?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  if (locked)
    return (
      <div className={cn("relative flex items-center justify-between gap-2 bg-canvas/60 px-4 py-3", className)} title="Definido pelo proprietário">
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-muted">{label}</span>
          <span className={cn("mt-0.5 block truncate text-[15px]", value ? "font-medium text-ink" : "text-muted/70")}>{value ? display : placeholder}</span>
        </span>
        <Lock className="size-3.5 shrink-0 text-muted" aria-label="Definido pelo proprietário" />
        <input type="hidden" name={name} value={value} />
      </div>
    );
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => openPicker(ref.current)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), openPicker(ref.current))}
      className={cn("relative flex cursor-pointer items-center justify-between gap-2 px-4 py-3 transition hover:bg-canvas focus-visible:bg-brand-50", className)}
    >
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-muted">{label}</span>
        <span className={cn("mt-0.5 block truncate text-[15px]", value ? "font-medium text-ink" : "text-muted/70")}>{value ? display : placeholder}</span>
      </span>
      <Icon className="size-4 shrink-0 text-brand-600" />
      <input ref={ref} type={type} name={name} min={min} value={value} onChange={(e) => onChange(e.target.value)} required={type === "date"} tabIndex={-1} aria-label={label} className="pointer-events-none absolute bottom-0 left-4 h-0 w-0 opacity-0" />
    </div>
  );
}

export function BookingWidget({
  space, options, fees = [], busy, today, viewer, loginHref,
}: {
  space: { id: string; capacity: number; basePriceCents: number; priceKind: string; depositPercent: number; checkInTime: string; checkOutTime: string; offerBasePrice: boolean };
  options: Opt[];
  fees?: FeeDef[];
  busy: string[];
  today: string;
  viewer: "guest" | "customer" | "staff";
  loginHref: string;
}) {
  const all: Opt[] = space.offerBasePrice || options.length === 0 ? [baseOption(space), ...options] : options;
  const [opt, setOpt] = useState(all[0]!.id);
  const [sd, setSd] = useState("");
  const [edRaw, setEd] = useState("");
  const [stRaw, setSt] = useState(space.checkInTime);
  const [etRaw, setEt] = useState(space.checkOutTime);
  const [guests, setGuests] = useState(Math.min(10, space.capacity));
  const [picked, setPicked] = useState<string[]>([]);
  const [details, setDetails] = useState(false);
  const o = all.find((x) => x.id === opt)!;
  const busySet = useMemo(() => new Set(busy), [busy]);
  const flex = isFlexTime(o);
  const pkg = isPackage(o);
  const fixedT = effectiveTimes(o, space);
  const st = flex ? stRaw : fixedT.start;
  const et = flex ? etRaw : fixedT.end;
  const ed = pkg ? (sd ? addDays(sd, o.durationDays!) : "") : edRaw;
  const dayOk = !sd || !o.startDays.length || o.startDays.length === 7 || o.startDays.includes(weekdayOf(sd));

  const calc = useMemo(() => {
    if (!sd || !ed || !dayOk) return null;
    const q = qty(o.kind, new Date(`${sd}T${st}:00-03:00`), new Date(`${ed}T${et}:00-03:00`));
    if (!q) return null;
    const rent = q * o.priceCents;
    const f = applyFees(fees, picked, guests, stayDays(new Date(`${sd}T${st}:00-03:00`), new Date(`${ed}T${et}:00-03:00`)));
    const total = rent + f.totalCents;
    return { q, rent, fees: f.items, total, dep: Math.round(((total - f.refundableCents) * space.depositPercent) / 100) };
  }, [sd, ed, st, et, o, dayOk, space.depositPercent, fees, picked, guests]);

  const rangeBusy = useMemo(() => {
    if (!sd || !ed) return false;
    for (let d = new Date(`${sd}T12:00:00Z`); d <= new Date(`${ed}T12:00:00Z`); d = new Date(d.getTime() + 86400_000)) {
      if (busySet.has(d.toISOString().slice(0, 10))) return true;
    }
    return false;
  }, [sd, ed, busySet]);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-lift">
      <div className="flex items-end justify-between gap-3 border-b border-line px-5 py-4">
        <p className="text-2xl font-semibold tracking-tight">{brl(o.priceCents)} <span className="text-base font-normal text-muted">{isFixedPrice(o) ? (o.id === "base" ? `/ ${PRICE_KIND_LABEL[o.kind]}` : "valor fechado") : `/ ${PRICE_KIND_LABEL[o.kind]}`}</span></p>
        {space.depositPercent > 0 && <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">Sinal de {space.depositPercent}%</span>}
      </div>
      <ActionForm action={requestReservationAction} className="space-y-4 p-5">
        <input type="hidden" name="spaceId" value={space.id} />
        <input type="hidden" name="guests" value={guests} />
        {all.length > 1 ? (
          <Field label="Opção de preço" name="priceOption">
            <Select name="priceOption" value={opt} onChange={(e) => setOpt(e.target.value)}>
              {all.map((x) => <option key={x.id} value={x.id}>{x.label} — {brl(x.priceCents)}{isFixedPrice(x) && x.id !== "base" ? "" : ` / ${PRICE_KIND_LABEL[x.kind]}`}</option>)}
            </Select>
          </Field>
        ) : (
          <input type="hidden" name="priceOption" value={all[0]!.id} />
        )}

        <p className="-mt-1 rounded-lg bg-brand-50/70 px-3 py-2 text-[13px] text-brand-800">
          {describeOption(o, space)}{o.description ? <span className="block text-brand-700/80">{o.description}</span> : null}
        </p>
        <div className="overflow-hidden rounded-xl border border-line">
          <div className="grid grid-cols-2">
            <PickerCell className="border-r border-b border-line" label="Entrada" type="date" name="startDate" min={today} value={sd} display={fmtDay(sd)} placeholder="Selecionar" icon={CalendarDays} onChange={(v) => { setSd(v); if (!edRaw || edRaw < v) setEd(v); }} />
            <PickerCell className="border-b border-line" label="Saída" type="date" name="endDate" min={sd || today} value={ed} display={fmtDay(ed)} placeholder={pkg ? "Automática" : "Selecionar"} icon={CalendarDays} onChange={setEd} locked={pkg} />
            <PickerCell className="border-r border-line" label="Chegada" type="time" name="startTime" value={st} display={st} placeholder="--:--" icon={Clock} onChange={setSt} locked={!flex} />
            <PickerCell label="Saída às" type="time" name="endTime" value={et} display={et} placeholder="--:--" icon={Clock} onChange={setEt} locked={!flex} />
          </div>
        </div>
        {!dayOk && <p className="-mt-2 rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">“{o.label}” tem entrada só {daysList(o.startDays)}. Escolha outra data.</p>}
        <Field name="startDate">{null}</Field>
        <Field name="endDate">{null}</Field>
        {rangeBusy && <p className="-mt-2 rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">Parte desse período já está ocupada. Escolha outras datas.</p>}

        <div className="flex items-center justify-between rounded-xl border border-line px-4 py-3">
          <span>
            <span className="block text-xs font-semibold text-muted">Pessoas</span>
            <span className="text-[15px] font-medium">{guests} {guests === 1 ? "pessoa" : "pessoas"} <span className="text-sm font-normal text-muted">· máx. {space.capacity}</span></span>
          </span>
          <span className="flex items-center gap-2">
            <button type="button" onClick={() => setGuests((g) => Math.max(1, g - 1))} disabled={guests <= 1} className="grid size-9 place-items-center rounded-full border border-line text-ink transition hover:border-brand-500 disabled:opacity-40" aria-label="Menos pessoas"><Minus className="size-4" /></button>
            <button type="button" onClick={() => setGuests((g) => Math.min(space.capacity, g + 1))} disabled={guests >= space.capacity} className="grid size-9 place-items-center rounded-full border border-line text-ink transition hover:border-brand-500 disabled:opacity-40" aria-label="Mais pessoas"><Plus className="size-4" /></button>
          </span>
        </div>
        <Field name="guests">{null}</Field>

        {fees.some((f) => !f.required) && (
          <fieldset className="rounded-xl border border-line px-4 py-3">
            <legend className="px-1 text-xs font-semibold text-muted">Adicionais</legend>
            <div className="space-y-2">
              {fees.filter((f) => !f.required).map((f) => (
                <label key={f.id} className="flex cursor-pointer items-start justify-between gap-3 text-sm">
                  <span className="flex items-start gap-2.5">
                    <input type="checkbox" name="fee" value={f.id} checked={picked.includes(f.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, f.id] : p.filter((x) => x !== f.id)))} className="mt-0.5 size-4 accent-brand-600" />
                    <span><span className="font-medium text-ink">{f.label}</span>{f.description && <span className="block text-xs text-muted">{f.description}</span>}</span>
                  </span>
                  <span className="shrink-0 text-muted">+ {brl(f.amountCents)}{f.charge !== "fixa" && <span className="text-xs"> {FEE_CHARGE_LABEL[f.charge]}</span>}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div>
          <button type="button" onClick={() => setDetails((v) => !v)} className="flex w-full items-center justify-between text-sm font-medium text-ink" aria-expanded={details}>
            Tipo de evento e mensagem <span className="flex items-center gap-1 text-muted">opcional <ChevronDown className={cn("size-4 transition", details && "rotate-180")} /></span>
          </button>
          <div className={cn("space-y-3 pt-3", !details && "hidden")}>
            <Input name="eventType" placeholder="Ex.: aniversário, confraternização" aria-label="Tipo de evento" />
            <Textarea name="notes" rows={3} placeholder="Escreva uma mensagem para o proprietário" aria-label="Mensagem ao proprietário" />
          </div>
        </div>

        <div className="rounded-xl bg-canvas px-4 py-3 text-sm">
          {calc ? (
            <dl className="space-y-1.5">
              <div className="flex justify-between text-muted"><dt>{isFixedPrice(o) ? o.label : <>{brl(o.priceCents)} × {calc.q} {word[o.kind]![calc.q === 1 ? 0 : 1]}</>}</dt><dd>{brl(calc.rent)}</dd></div>
              {calc.fees.map((f) => (
                <div key={f.label} className="flex justify-between gap-3 text-muted"><dt>{f.label}{f.refundable && <span className="block text-xs text-ok">Caução, devolvida após o evento</span>}</dt><dd>{brl(f.amountCents)}</dd></div>
              ))}
              <div className="flex justify-between text-base font-semibold text-ink"><dt>Total</dt><dd>{brl(calc.total)}</dd></div>
              {space.depositPercent > 0 && <div className="flex justify-between border-t border-line pt-1.5 text-muted"><dt>Sinal para reservar</dt><dd className="font-semibold text-brand-700">{brl(calc.dep)}</dd></div>}
            </dl>
          ) : (
            <p className="text-center text-muted">Escolha as datas para ver o valor total</p>
          )}
        </div>

        {viewer === "guest" && (
          <div className="space-y-3 border-t border-line pt-4">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-semibold"><UserRound className="size-4 text-brand-600" /> Seus dados</p>
              <Link href={loginHref} className="text-sm font-medium text-brand-600 hover:text-brand-700">Já tenho conta</Link>
            </div>
            <Field name="name"><Input name="name" autoComplete="name" placeholder="Nome completo" aria-label="Nome completo" /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field name="email"><Input name="email" type="email" autoComplete="email" placeholder="E-mail" aria-label="E-mail" /></Field>
              <Field name="phone"><Input name="phone" inputMode="tel" autoComplete="tel" placeholder="WhatsApp" aria-label="WhatsApp" /></Field>
            </div>
            <Field name="password" hint="Para acompanhar a reserva na sua área do cliente."><Input name="password" type="password" autoComplete="new-password" placeholder="Crie uma senha" aria-label="Crie uma senha" /></Field>
            <Field name="terms"><Checkbox name="terms" label={<span className="text-[13px] text-muted">Aceito os <Link href="/termos" target="_blank" className="text-ink underline">termos</Link> e a <Link href="/privacidade" target="_blank" className="text-ink underline">privacidade</Link></span>} /></Field>
          </div>
        )}

        {viewer === "staff" ? (
          <p className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">Você está conectado como proprietário. Para reservar, saia e use uma conta de cliente.</p>
        ) : (
          <SubmitButton size="lg" className="w-full" pendingText="Enviando...">Solicitar reserva</SubmitButton>
        )}
        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted"><ShieldCheck className="size-3.5" /> Você não paga nada agora. O proprietário confirma a data.</p>
      </ActionForm>
    </div>
  );
}

export function AvailabilityCalendar({ busy, today }: { busy: string[]; today: string }) {
  const set = useMemo(() => new Set(busy), [busy]);
  const [offset, setOffset] = useState(0);
  const base = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
  const months = [0, 1].map((i) => new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + offset + i, 1, 12)));
  const names = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  return (
    <div className="rounded-2xl border border-line p-5">
      <div className="relative grid gap-8 sm:grid-cols-2">
        <button type="button" disabled={offset === 0} onClick={() => setOffset((o) => o - 1)} className="absolute top-0 left-0 grid size-8 place-items-center rounded-full border border-line hover:bg-canvas disabled:opacity-30" aria-label="Meses anteriores"><ChevronLeft className="size-4" /></button>
        <button type="button" disabled={offset >= 10} onClick={() => setOffset((o) => o + 1)} className="absolute top-0 right-0 grid size-8 place-items-center rounded-full border border-line hover:bg-canvas disabled:opacity-30" aria-label="Próximos meses"><ChevronRight className="size-4" /></button>
        {months.map((m) => {
          const y = m.getUTCFullYear(), mo = m.getUTCMonth();
          const first = new Date(Date.UTC(y, mo, 1, 12)).getUTCDay();
          const days = new Date(Date.UTC(y, mo + 1, 0, 12)).getUTCDate();
          return (
            <div key={`${y}-${mo}`}>
              <p className="mb-4 text-center text-[15px] font-semibold leading-8">{names[mo]} {y}</p>
              <div className="grid grid-cols-7 gap-y-1 text-center">
                {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <span key={i} className="pb-2 text-xs font-medium text-muted">{d}</span>)}
                {Array.from({ length: first }, (_, i) => <span key={`e${i}`} />)}
                {Array.from({ length: days }, (_, i) => {
                  const iso = `${y}-${String(mo + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
                  const past = iso < today;
                  const isBusy = set.has(iso);
                  const isToday = iso === today;
                  return (
                    <span key={iso} className="flex justify-center">
                      <span
                        className={cn(
                          "relative grid size-9 place-items-center rounded-full text-sm",
                          past ? "text-muted/35" : isBusy ? "bg-[#fdecea] font-medium text-[#b42318] line-through decoration-[#b42318]/40" : "font-medium text-ink",
                          isToday && "ring-1 ring-navy-900",
                        )}
                        title={past ? undefined : isBusy ? "Já reservado" : "Disponível"}
                        aria-label={past ? undefined : `${i + 1} de ${names[mo]}: ${isBusy ? "já reservado" : "disponível"}`}
                      >
                        {i + 1}
                        {isBusy && !past && (
                          <span aria-hidden className="absolute -top-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-[#d92d20] text-white ring-2 ring-white">
                            <Lock className="size-2.5" strokeWidth={3} />
                          </span>
                        )}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-line pt-3 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="font-medium text-ink">12</span> Disponível</span>
        <span className="flex items-center gap-1.5">
          <span className="relative grid size-6 place-items-center rounded-full bg-[#fdecea] text-[11px] font-medium text-[#b42318] line-through">
            12
            <span aria-hidden className="absolute -top-1 -right-1 grid size-3.5 place-items-center rounded-full bg-[#d92d20] text-white ring-2 ring-white"><Lock className="size-2" strokeWidth={3} /></span>
          </span>
          Já reservado
        </span>
        <span className="flex items-center gap-1.5"><span className="grid size-5 place-items-center rounded-full ring-1 ring-navy-900 text-[10px] text-ink">h</span> Hoje</span>
      </div>
    </div>
  );
}
