import Link from "next/link";
import Image from "next/image";
import { and, asc, desc, eq, gte, ilike, inArray, lt, gt, lte, ne, or, sql } from "drizzle-orm";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, X, Trash2 } from "lucide-react";
import { db } from "@/db";
import { reservations, spaces, customers, blockedDates } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { ExportButton } from "@/components/panel/export-button";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { QuerySelect, BlockDatesButton } from "@/components/reservations/controls";
import { deleteBlockAction } from "@/app/painel/espacos/actions";
import { brl, cn, fmtDate, fmtDateTime, fmtTime, localDateISO, MONTHS, monthRange, currentYearMonth, STATUS_LABEL, PRICE_KIND_LABEL } from "@/lib/utils";
import { unitWord } from "@/lib/pricing";

export const metadata = { title: "Calendário e reservas" };

type SP = { m?: string; espaco?: string; r?: string; view?: string; status?: string; q?: string };

const chipClass: Record<string, string> = {
  confirmed: "bg-brand-600 text-white",
  requested: "bg-[#fde9a8] text-[#6b4b00]",
  awaiting_payment: "bg-[#fde9a8] text-[#6b4b00]",
  completed: "bg-brand-100 text-navy-800",
  blocked: "bg-[#e6e9ef] text-muted",
};

export default async function ReservationsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const ctx = await requireTenant("reservas");
  const sp = await searchParams;
  const cur = currentYearMonth();
  const [year, month] = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m.split("-").map(Number) : [cur.year, cur.month];
  const { start, end } = monthRange(year!, month!);
  const tenantSpaces = await db.select({ id: spaces.id, name: spaces.name }).from(spaces).where(eq(spaces.tenantId, ctx.tenant.id)).orderBy(asc(spaces.name));
  const spaceFilter = tenantSpaces.find((s) => s.id === sp.espaco)?.id;
  const view = sp.view === "lista" ? "lista" : "mes";

  const qs = (patch: Partial<SP>) => {
    const p = new URLSearchParams();
    const merged = { ...sp, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return `/painel/reservas?${p.toString()}`;
  };
  const prevM = month === 1 ? `${year! - 1}-12` : `${year}-${String(month! - 1).padStart(2, "0")}`;
  const nextM = month === 12 ? `${year! + 1}-01` : `${year}-${String(month! + 1).padStart(2, "0")}`;

  const header = (
    <PageHeader
      title="Calendário e reservas"
      crumbs={[{ label: "Início", href: "/painel" }, { label: "Calendário e reservas" }]}
      actions={
        <>
          <ExportButton tipo="reservas" enabled={ctx.features.advancedReports} />
          <BlockDatesButton spaces={tenantSpaces} defaultSpace={spaceFilter} />
          <ButtonLink href={`/painel/reservas/nova${spaceFilter ? `?espaco=${spaceFilter}` : ""}`}><Plus className="size-4" /> Nova reserva</ButtonLink>
        </>
      }
    />
  );

  const toolbar = (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <QuerySelect name="espaco" value={spaceFilter} placeholder="Todos os espaços" options={tenantSpaces.map((s) => ({ value: s.id, label: s.name }))} />
      {view === "mes" && (
        <div className="flex h-10 items-center rounded-lg border border-line bg-white">
          <span className="flex items-center gap-2 px-3 text-sm font-medium"><CalendarDays className="size-4 text-muted" /> {MONTHS[month! - 1]} {year}</span>
          <Link href={qs({ m: prevM, r: undefined })} className="grid h-full w-9 place-items-center border-l border-line text-muted hover:text-ink" aria-label="Mês anterior"><ChevronLeft className="size-4" /></Link>
          <Link href={qs({ m: nextM, r: undefined })} className="grid h-full w-9 place-items-center border-l border-line text-muted hover:text-ink" aria-label="Próximo mês"><ChevronRight className="size-4" /></Link>
        </div>
      )}
      <div className="flex h-10 rounded-lg border border-line bg-white p-1">
        <Link href={qs({ view: undefined })} className={cn("rounded-md px-4 py-1 text-sm", view === "mes" ? "bg-brand-600 text-white" : "text-muted hover:text-ink")}>Mês</Link>
        <Link href={qs({ view: "lista", r: undefined })} className={cn("rounded-md px-4 py-1 text-sm", view === "lista" ? "bg-brand-600 text-white" : "text-muted hover:text-ink")}>Lista</Link>
      </div>
      {view === "mes" && (
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <Badge tone="info" dot>Confirmada</Badge>
          <Badge tone="warn" dot>Pendente</Badge>
          <Badge tone="neutral" dot>Bloqueado</Badge>
        </div>
      )}
    </div>
  );

  if (view === "lista") {
    const conds = [eq(reservations.tenantId, ctx.tenant.id)];
    if (spaceFilter) conds.push(eq(reservations.spaceId, spaceFilter));
    if (sp.status && STATUS_LABEL[sp.status]) conds.push(eq(reservations.status, sp.status as never));
    if (sp.q) conds.push(or(ilike(customers.name, `%${sp.q}%`), ilike(reservations.code, `%${sp.q}%`))!);
    const rows = await db
      .select({ id: reservations.id, code: reservations.code, startAt: reservations.startAt, endAt: reservations.endAt, status: reservations.status, total: reservations.totalCents, cancelRequested: reservations.cancelRequested, customer: customers.name, space: spaces.name })
      .from(reservations)
      .innerJoin(customers, eq(customers.id, reservations.customerId))
      .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
      .where(and(...conds))
      .orderBy(desc(reservations.startAt))
      .limit(200);
    return (
      <>
        {header}
        {toolbar}
        <div className="mb-4 flex flex-wrap gap-2">
          {["", "requested", "awaiting_payment", "confirmed", "completed", "canceled"].map((s) => (
            <Link key={s} href={qs({ status: s || undefined })} className={cn("rounded-full border px-3 py-1 text-sm", (sp.status ?? "") === s ? "border-brand-200 bg-brand-50 text-brand-700" : "border-line bg-white text-muted hover:text-ink")}>
              {s ? STATUS_LABEL[s] : "Todas"}
            </Link>
          ))}
        </div>
        <div className="card overflow-x-auto p-2">
          {rows.length === 0 ? (
            <EmptyState icon={CalendarDays} title="Nenhuma reserva encontrada" description="Ajuste os filtros ou registre uma reserva." />
          ) : (
            <table className="table-base min-w-[760px]">
              <thead><tr><th>Código</th><th>Espaço</th><th>Cliente</th><th>Período</th><th className="text-right">Valor</th><th>Status</th><th /></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="font-medium">{r.code}</td>
                    <td>{r.space}</td>
                    <td>{r.customer}</td>
                    <td className="whitespace-nowrap">{fmtDate(r.startAt)} – {fmtDate(r.endAt)}</td>
                    <td className="text-right tabular-nums">{brl(r.total)}</td>
                    <td><span className="flex items-center gap-1.5"><StatusBadge status={r.status} />{r.cancelRequested && <Badge tone="bad">Pediu cancelamento</Badge>}</span></td>
                    <td className="text-right"><Link href={`/painel/reservas/${r.id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>Ver detalhes</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </>
    );
  }

  // visão mensal
  const resConds = [eq(reservations.tenantId, ctx.tenant.id), ne(reservations.status, "canceled"), lt(reservations.startAt, end), gt(reservations.endAt, start)];
  if (spaceFilter) resConds.push(eq(reservations.spaceId, spaceFilter));
  const monthRes = await db
    .select({ id: reservations.id, startAt: reservations.startAt, endAt: reservations.endAt, status: reservations.status, space: spaces.name, customer: customers.name })
    .from(reservations)
    .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .where(and(...resConds))
    .orderBy(asc(reservations.startAt));
  const startISO = localDateISO(start);
  const endISO = localDateISO(new Date(end.getTime() - 1));
  const blkConds = [eq(blockedDates.tenantId, ctx.tenant.id), lte(blockedDates.startDate, endISO), gte(blockedDates.endDate, startISO)];
  if (spaceFilter) blkConds.push(eq(blockedDates.spaceId, spaceFilter));
  const blocks = await db
    .select({ id: blockedDates.id, s: blockedDates.startDate, e: blockedDates.endDate, reason: blockedDates.reason, space: spaces.name })
    .from(blockedDates)
    .innerJoin(spaces, eq(spaces.id, blockedDates.spaceId))
    .where(and(...blkConds));

  const firstDow = new Date(`${startISO}T12:00:00-03:00`).getUTCDay();
  const daysInMonth = Number(endISO.slice(8, 10));
  const cells: { iso: string; day: number; inMonth: boolean }[] = [];
  for (let i = 0; i < firstDow; i++) {
    const d = new Date(new Date(`${startISO}T12:00:00-03:00`).getTime() - (firstDow - i) * 86400_000);
    cells.push({ iso: localDateISO(d), day: Number(localDateISO(d).slice(8)), inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) cells.push({ iso: `${startISO.slice(0, 8)}${String(d).padStart(2, "0")}`, day: d, inMonth: true });
  while (cells.length % 7) {
    const last = cells[cells.length - 1]!.iso;
    const d = new Date(new Date(`${last}T12:00:00-03:00`).getTime() + 86400_000);
    cells.push({ iso: localDateISO(d), day: Number(localDateISO(d).slice(8)), inMonth: false });
  }
  const today = localDateISO();
  const itemsFor = (iso: string) => {
    const dayStart = new Date(`${iso}T00:00:00-03:00`);
    const dayEnd = new Date(dayStart.getTime() + 86400_000);
    const res = monthRes.filter((r) => r.startAt < dayEnd && r.endAt > dayStart).map((r) => ({ kind: "res" as const, ...r, first: localDateISO(r.startAt) === iso }));
    const blk = blocks.filter((b) => b.s <= iso && b.e >= iso).map((b) => ({ kind: "blk" as const, ...b, first: b.s === iso }));
    return { res, blk };
  };

  let detail: null | {
    id: string; code: string; status: string; startAt: Date; endAt: Date; guests: number; total: number; deposit: number; unit: number; qty: number; kind: string;
    space: string; customer: string; cover: string | null; paid: number;
  } = null;
  if (sp.r && /^[0-9a-f-]{36}$/i.test(sp.r)) {
    const [d] = await db
      .select({
        id: reservations.id, code: reservations.code, status: reservations.status, startAt: reservations.startAt, endAt: reservations.endAt, guests: reservations.guests,
        total: reservations.totalCents, deposit: reservations.depositCents, unit: reservations.unitPriceCents, qty: reservations.quantity, kind: reservations.priceKind,
        space: spaces.name, customer: customers.name,
        cover: sql<string | null>`(SELECT id FROM space_images WHERE space_id = "spaces"."id" ORDER BY position LIMIT 1)`,
        paid: sql<number>`COALESCE((SELECT sum(amount_cents)::int FROM payments WHERE reservation_id = "reservations"."id" AND status = 'confirmed'), 0)`,
      })
      .from(reservations)
      .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
      .innerJoin(customers, eq(customers.id, reservations.customerId))
      .where(and(eq(reservations.id, sp.r), eq(reservations.tenantId, ctx.tenant.id)))
      .limit(1);
    detail = d ?? null;
  }

  return (
    <>
      {header}
      {toolbar}
      {tenantSpaces.length === 0 && (
        <p className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm text-navy-800">Cadastre um espaço para começar a receber e registrar reservas. <Link href="/painel/espacos?novo=1" className="font-semibold underline">Cadastrar espaço</Link></p>
      )}
      <div className={cn("grid gap-5", detail && "xl:grid-cols-[1fr_340px]")}>
        <div className="card overflow-x-auto">
          <div className="grid min-w-[720px] grid-cols-7 border-b border-line text-center text-sm font-medium text-muted">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => <div key={d} className="py-2.5">{d}</div>)}
          </div>
          <div className="grid min-w-[720px] grid-cols-7">
            {cells.map((c, i) => {
              const { res, blk } = itemsFor(c.iso);
              const all = [...res, ...blk];
              return (
                <div key={c.iso} className={cn("min-h-[108px] border-line p-1.5", i % 7 !== 6 && "border-r", i < cells.length - 7 && "border-b", !c.inMonth && "bg-canvas/60", c.iso === today && "bg-brand-50/70")}>
                  <div className={cn("mb-1 px-1 text-sm", c.inMonth ? "text-ink" : "text-muted/60", c.iso === today && "font-semibold text-brand-700")}>{c.day}</div>
                  <div className="space-y-1">
                    {all.slice(0, 3).map((it) =>
                      it.kind === "res" ? (
                        <Link key={it.id} href={qs({ r: it.id })} className={cn("block truncate rounded-md px-1.5 py-1 text-xs font-medium", chipClass[it.status], sp.r === it.id && "ring-2 ring-navy-900")} title={`${it.space} · ${it.customer}`}>
                          {it.first ? `${fmtTime(it.startAt)} ` : ""}{it.space} · {STATUS_LABEL[it.status]?.replace("Reserva ", "").replace("Solicitação recebida", "Pendente")}
                        </Link>
                      ) : (
                        <div key={it.id} className={cn("truncate rounded-md px-1.5 py-1 text-xs", chipClass.blocked)} title={it.reason ?? "Bloqueado"}>
                          {it.space} · Bloqueado
                        </div>
                      ),
                    )}
                    {all.length > 3 && <p className="px-1 text-xs text-muted">+{all.length - 3} mais</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {detail && (
          <aside className="card h-fit overflow-hidden xl:sticky xl:top-24">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="font-semibold">Detalhes da reserva</h2>
              <Link href={qs({ r: undefined })} className="rounded-lg p-1 text-muted hover:bg-canvas" aria-label="Fechar detalhes"><X className="size-5" /></Link>
            </div>
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <div>
                <p className="text-lg font-semibold">{detail.space}</p>
                <p className="text-sm text-muted">{detail.code}</p>
              </div>
              {detail.cover && <Image src={`/api/img/${detail.cover}`} alt="" width={84} height={56} className="h-14 w-20 rounded-lg object-cover" unoptimized />}
            </div>
            <dl className="space-y-2.5 border-t border-line px-5 py-4 text-sm">
              <Row k="Cliente" v={detail.customer} />
              <Row k="Entrada" v={fmtDateTime(detail.startAt)} />
              <Row k="Saída" v={fmtDateTime(detail.endAt)} />
              <Row k="Pessoas" v={`${detail.guests}`} />
              <Row k="Duração" v={`${detail.qty} ${unitWord(detail.kind as never, detail.qty)}`} />
              <Row k="Valor" v={<span>{brl(detail.unit)} / {PRICE_KIND_LABEL[detail.kind]} → <b>{brl(detail.total)}</b></span>} />
              <Row k="Status" v={<StatusBadge status={detail.status} />} />
              <Row k="Pago" v={`${brl(detail.paid)} de ${brl(detail.total)}`} />
            </dl>
            <div className="grid grid-cols-2 gap-2 border-t border-line px-5 py-4">
              <Link href={`/painel/reservas/${detail.id}#documentos`} className={buttonClass({ variant: "outline" })}>Ver contrato</Link>
              <Link href={`/painel/reservas/${detail.id}`} className={buttonClass({})}>Gerenciar</Link>
            </div>
          </aside>
        )}
      </div>

      {blocks.length > 0 && (
        <div className="card mt-6 p-5">
          <h2 className="mb-3 font-semibold">Bloqueios neste mês</h2>
          <ul className="divide-y divide-line">
            {blocks.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span><b>{b.space}</b> · {fmtDate(b.s)} a {fmtDate(b.e)}{b.reason ? ` · ${b.reason}` : ""}</span>
                <ConfirmAction action={deleteBlockAction.bind(null, b.id)} variant="ghost" icon={<Trash2 className="size-4" />} label="Remover" title="Remover bloqueio?" description="As datas voltam a ficar disponíveis para reserva." confirmLabel="Remover bloqueio" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{k}</dt>
      <dd className="text-right font-medium text-ink">{v}</dd>
    </div>
  );
}
