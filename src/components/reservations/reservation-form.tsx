"use client";

import { useMemo, useState } from "react";
import { ActionForm, Field, Input, Select, Textarea, SubmitButton } from "@/components/ui/form";
import { createManualReservationAction } from "@/app/painel/reservas/actions";
import { brl, PRICE_KIND_LABEL } from "@/lib/utils";

type SpaceOpt = { id: string; name: string; capacity: number; basePriceCents: number; priceKind: string; depositPercent: number; checkInTime: string; checkOutTime: string; rules: { id: string; label: string; kind: string; priceCents: number }[] };

function qty(kind: string, s: Date, e: Date) {
  const ms = e.getTime() - s.getTime();
  if (!(ms > 0)) return 0;
  if (kind === "hora") return Math.max(1, Math.ceil(ms / 3600_000));
  if (kind === "diaria") return Math.max(1, Math.ceil(ms / 86400_000 - 0.01));
  return 1;
}

export function ManualReservationForm({ spaces, customers, defaultSpace }: { spaces: SpaceOpt[]; customers: { id: string; name: string; phone: string | null }[]; defaultSpace?: string }) {
  const [spaceId, setSpaceId] = useState(defaultSpace ?? spaces[0]?.id ?? "");
  const space = spaces.find((s) => s.id === spaceId);
  const [opt, setOpt] = useState("base");
  const [customer, setCustomer] = useState(customers.length ? "" : "new");
  const [dates, setDates] = useState({ sd: "", st: space?.checkInTime ?? "08:00", ed: "", et: space?.checkOutTime ?? "18:00" });

  const price = useMemo(() => {
    if (!space) return null;
    const r = space.rules.find((x) => x.id === opt);
    const kind = r?.kind ?? space.priceKind;
    const unit = r?.priceCents ?? space.basePriceCents;
    if (!dates.sd || !dates.ed) return { kind, unit, q: 0, total: 0, dep: 0 };
    const q = qty(kind, new Date(`${dates.sd}T${dates.st}:00-03:00`), new Date(`${dates.ed}T${dates.et}:00-03:00`));
    const total = q * unit;
    return { kind, unit, q, total, dep: Math.round((total * space.depositPercent) / 100) };
  }, [space, opt, dates]);

  return (
    <ActionForm action={createManualReservationAction} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="card space-y-5 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Espaço" name="spaceId">
            <Select name="spaceId" value={spaceId} onChange={(e) => { setSpaceId(e.target.value); setOpt("base"); }}>
              {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Preço" name="priceOption">
            <Select name="priceOption" value={opt} onChange={(e) => setOpt(e.target.value)}>
              <option value="base">Valor base — {space && `${brl(space.basePriceCents)} / ${PRICE_KIND_LABEL[space.priceKind]}`}</option>
              {space?.rules.map((r) => <option key={r.id} value={r.id}>{r.label} — {brl(r.priceCents)} / {PRICE_KIND_LABEL[r.kind]}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Cliente" name="customerId">
          <Select name="customerId" value={customer} onChange={(e) => setCustomer(e.target.value)}>
            <option value="" disabled>Selecione…</option>
            <option value="new">+ Novo cliente</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ""}</option>)}
          </Select>
        </Field>
        {customer === "new" && (
          <div className="grid gap-4 rounded-xl bg-canvas p-4 sm:grid-cols-3">
            <Field label="Nome" name="newName" className="sm:col-span-3"><Input name="newName" /></Field>
            <Field label="Telefone" name="newPhone" className="sm:col-span-1"><Input name="newPhone" inputMode="tel" /></Field>
            <Field label="E-mail" name="newEmail" className="sm:col-span-2"><Input name="newEmail" type="email" /></Field>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Entrada" name="startDate" className="sm:col-span-1"><Input name="startDate" type="date" value={dates.sd} onChange={(e) => setDates({ ...dates, sd: e.target.value, ed: dates.ed || e.target.value })} required /></Field>
          <Field label="Horário" name="startTime"><Input name="startTime" type="time" value={dates.st} onChange={(e) => setDates({ ...dates, st: e.target.value })} /></Field>
          <Field label="Saída" name="endDate"><Input name="endDate" type="date" value={dates.ed} onChange={(e) => setDates({ ...dates, ed: e.target.value })} required /></Field>
          <Field label="Horário" name="endTime"><Input name="endTime" type="time" value={dates.et} onChange={(e) => setDates({ ...dates, et: e.target.value })} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Pessoas" name="guests" hint={space ? `Máximo ${space.capacity}` : undefined}><Input name="guests" type="number" min={1} max={space?.capacity} defaultValue={1} /></Field>
          <Field label="Tipo de evento" name="eventType" className="sm:col-span-2"><Input name="eventType" placeholder="Ex.: Aniversário, Confraternização" /></Field>
        </div>
        <Field label="Status inicial" name="status">
          <Select name="status" defaultValue="awaiting_payment">
            <option value="requested">Solicitação recebida</option>
            <option value="awaiting_payment">Aguardando pagamento</option>
            <option value="confirmed">Reserva confirmada</option>
          </Select>
        </Field>
        <Field label="Observações" name="notes"><Textarea name="notes" rows={3} /></Field>
      </div>
      <aside className="card h-fit p-5 lg:sticky lg:top-24">
        <h2 className="font-semibold">Resumo</h2>
        {price && price.q > 0 ? (
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">{brl(price.unit)} × {price.q}</dt><dd>{brl(price.total)}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Total</dt><dd>{brl(price.total)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Sinal ({space?.depositPercent}%)</dt><dd>{brl(price.dep)}</dd></div>
          </dl>
        ) : (
          <p className="mt-3 text-sm text-muted">Escolha as datas para calcular o valor.</p>
        )}
        <SubmitButton className="mt-5 w-full" pendingText="Salvando...">Registrar reserva</SubmitButton>
      </aside>
    </ActionForm>
  );
}
