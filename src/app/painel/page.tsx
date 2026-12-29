import Link from "next/link";
import Image from "next/image";
import { and, asc, count, eq, gt, inArray, sql } from "drizzle-orm";
import { CalendarCheck, CalendarClock, CalendarPlus, Clock, Home, Percent, Plus, TrendingUp, Wallet, Ban, FileText, ArrowUpRight } from "lucide-react";
import { db } from "@/db";
import { reservations, spaces, customers } from "@/db/schema";
import { requireTenant, can } from "@/lib/auth";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { RevenueChart } from "@/components/panel/charts";
import { monthTotals, monthlySeries, occupancyBySpace } from "@/lib/finance";
import { runReminders } from "@/lib/reminders";
import { brl, currentYearMonth, fmtDate, MONTHS, monthRange } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ "bem-vindo"?: string; "sem-permissao"?: string }> }) {
  const ctx = await requireTenant();
  const sp = await searchParams;
  const tid = ctx.tenant.id;
  await runReminders(tid).catch(() => 0);
  const { year, month } = currentYearMonth();
  const { start, end } = monthRange(year, month);
  const finance = can(ctx, "financeiro");

  const [totals, series, occupancy, [{ spacesCount }], statusRows, upcoming] = await Promise.all([
    monthTotals(tid, year, month),
    monthlySeries(tid, 12),
    occupancyBySpace(tid, year, month),
    db.select({ spacesCount: count() }).from(spaces).where(eq(spaces.tenantId, tid)),
    db
      .select({ status: reservations.status, n: count() })
      .from(reservations)
      .where(and(eq(reservations.tenantId, tid), sql`${reservations.startAt} >= ${start} AND ${reservations.startAt} < ${end}`))
      .groupBy(reservations.status),
    db
      .select({
        id: reservations.id, startAt: reservations.startAt, endAt: reservations.endAt, total: reservations.totalCents, status: reservations.status,
        space: spaces.name, customer: customers.name,
        cover: sql<string | null>`(SELECT id FROM space_images WHERE space_id = "spaces"."id" ORDER BY position LIMIT 1)`,
      })
      .from(reservations)
      .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
      .innerJoin(customers, eq(customers.id, reservations.customerId))
      .where(and(eq(reservations.tenantId, tid), inArray(reservations.status, ["requested", "awaiting_payment", "confirmed"]), gt(reservations.endAt, new Date())))
      .orderBy(asc(reservations.startAt))
      .limit(6),
  ]);
  const byStatus = Object.fromEntries(statusRows.map((r) => [r.status, Number(r.n)]));
  const pendingAll = (byStatus.requested ?? 0) + (byStatus.awaiting_payment ?? 0);
  const monthCount = Object.entries(byStatus).filter(([k]) => k !== "canceled").reduce((a, [, n]) => a + n, 0);
  const avgOcc = occupancy.length ? Math.round(occupancy.reduce((a, o) => a + o.occupancy, 0) / occupancy.length) : 0;
  const firstName = ctx.user.name.split(" ")[0];
  const today = fmtDate(new Date(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      {sp["sem-permissao"] && <p className="mb-5 rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn">Seu usuário não tem permissão para acessar aquela área. Fale com o proprietário da conta.</p>}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-semibold tracking-tight">Olá, {firstName}! {sp["bem-vindo"] ? "Sua conta está pronta." : "Bem-vindo de volta."}</h1>
          <p className="mt-1 text-[15px] text-muted first-letter:uppercase">{today}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(ctx, "reservas") && <Link href="/painel/reservas/nova" className={buttonClass({})}><CalendarPlus className="size-4" /> Nova reserva</Link>}
          {can(ctx, "espacos") && <Link href="/painel/espacos?novo=1" className={buttonClass({ variant: "secondary" })}><Plus className="size-4" /> Novo espaço</Link>}
        </div>
      </div>

      {spacesCount === 0 && (
        <Card className="mb-6 overflow-hidden border-brand-200 bg-gradient-to-r from-brand-50 to-white p-6">
          <h2 className="text-lg font-semibold">Primeiro passo: cadastre seu espaço</h2>
          <p className="mt-1 max-w-xl text-sm text-muted">Com nome, fotos e preço, seu espaço aparece no catálogo do Meu Cantinho e os clientes já podem solicitar reservas.</p>
          <Link href="/painel/espacos?novo=1" className={buttonClass({ className: "mt-4" })}><Plus className="size-4" /> Cadastrar espaço</Link>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {finance && <StatCard label="Faturamento do mês" value={brl(totals.received)} icon={TrendingUp} hint={`Reservado para o mês: ${brl(totals.expected)}`} />}
        <StatCard label="Reservas confirmadas" value={byStatus.confirmed ?? 0} icon={CalendarCheck} hint={`${monthCount} reserva(s) no mês`} />
        <StatCard label="Reservas pendentes" value={pendingAll} icon={Clock} hint={pendingAll ? <Link href="/painel/reservas?view=lista&status=requested" className="text-brand-600">Responder solicitações</Link> : "Nada aguardando você"} iconClass="text-warn" />
        <StatCard label="Taxa de ocupação" value={`${avgOcc}%`} icon={Percent} hint={`Média de ${occupancy.length} espaço(s) em ${MONTHS[month - 1]?.toLowerCase()}`} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <MiniStat icon={Home} label="Espaços cadastrados" value={String(spacesCount)} />
        {finance && <MiniStat icon={Wallet} label="Valores recebidos no mês" value={brl(totals.received)} />}
        {finance && <MiniStat icon={CalendarClock} label="Valores pendentes no mês" value={brl(totals.pending)} />}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        {finance ? (
          <Card className="pb-4">
            <CardHeader title={`Desempenho financeiro`} description="Recebido x reservado nos últimos 12 meses" />
            <div className="px-3 pt-4">
              {series.some((s) => s.income || s.reserved) ? <RevenueChart data={series} /> : <EmptyState icon={TrendingUp} title="Ainda sem faturamento" description="O gráfico aparece quando houver reservas e pagamentos." />}
            </div>
          </Card>
        ) : <div />}
        <Card className="pb-5">
          <CardHeader title="Ocupação por espaço" description={`${MONTHS[month - 1]} de ${year}`} />
          <ul className="mt-4 space-y-4 px-5">
            {occupancy.length === 0 && <li className="py-6 text-center text-sm text-muted">Cadastre espaços para acompanhar a ocupação.</li>}
            {occupancy.map((o) => (
              <li key={o.id} className="flex items-center gap-3">
                <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-canvas">
                  {o.cover ? <Image src={`/api/img/${o.cover}`} alt="" fill sizes="40px" className="object-cover" unoptimized /> : <Home className="m-2.5 size-5 text-muted" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2 text-sm"><span className="truncate font-medium">{o.name}</span><span className="tabular-nums text-muted">{o.occupancy}%</span></div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas"><div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.max(o.occupancy, 2)}%` }} /></div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-6 pb-2">
        <CardHeader title="Próximas reservas" action={<Link href="/painel/reservas?view=lista" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600">Ver todas <ArrowUpRight className="size-4" /></Link>} />
        <div className="mt-3 overflow-x-auto px-2">
          {upcoming.length === 0 ? (
            <EmptyState icon={CalendarCheck} title="Nenhuma reserva futura" description="Quando chegarem pedidos pelo site ou você registrar reservas, elas aparecem aqui." />
          ) : (
            <>
            <ul className="divide-y divide-line px-3 md:hidden">
              {upcoming.map((u) => (
                <li key={u.id}>
                  <Link href={`/painel/reservas/${u.id}`} className="flex items-center gap-3 py-3">
                    <span className="relative h-12 w-14 shrink-0 overflow-hidden rounded-lg bg-canvas">{u.cover && <Image src={`/api/img/${u.cover}`} alt="" fill sizes="56px" className="object-cover" unoptimized />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{u.space}</span>
                      <span className="block truncate text-sm text-muted">{u.customer} · {fmtDate(u.startAt, { day: "2-digit", month: "short" })}</span>
                    </span>
                    <span className="text-right"><span className="block text-sm font-semibold">{brl(u.total)}</span><StatusBadge status={u.status} /></span>
                  </Link>
                </li>
              ))}
            </ul>
            <table className="table-base hidden min-w-[720px] md:table">
              <thead><tr><th>Espaço</th><th>Cliente</th><th>Período</th><th className="text-right">Valor total</th><th>Status</th><th className="text-right">Ações</th></tr></thead>
              <tbody>
                {upcoming.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <span className="flex items-center gap-3">
                        <span className="relative h-9 w-12 shrink-0 overflow-hidden rounded-md bg-canvas">{u.cover && <Image src={`/api/img/${u.cover}`} alt="" fill sizes="48px" className="object-cover" unoptimized />}</span>
                        <span className="font-medium">{u.space}</span>
                      </span>
                    </td>
                    <td><span className="flex items-center gap-2"><Avatar name={u.customer} className="size-7 text-[11px]" />{u.customer}</span></td>
                    <td className="whitespace-nowrap">{fmtDate(u.startAt, { day: "2-digit", month: "short" })} – {fmtDate(u.endAt, { day: "2-digit", month: "short" })}</td>
                    <td className="text-right tabular-nums">{brl(u.total)}</td>
                    <td><StatusBadge status={u.status} /></td>
                    <td className="text-right"><Link href={`/painel/reservas/${u.id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>Ver detalhes</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
            </>
          )}
        </div>
      </Card>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/painel/reservas", icon: CalendarClock, label: "Abrir calendário", show: can(ctx, "reservas") },
          { href: "/painel/reservas?view=lista&status=requested", icon: Ban, label: "Responder solicitações", show: can(ctx, "reservas") },
          { href: "/painel/financeiro", icon: FileText, label: "Contratos e financeiro", show: finance },
          { href: "/painel/configuracoes/integracoes", icon: Home, label: "Pagamentos e WhatsApp", show: can(ctx, "configuracoes") },
        ].filter((s) => s.show).map((s) => (
          <Link key={s.href} href={s.href} className="card flex items-center gap-3 p-4 text-sm font-medium transition hover:border-brand-200 hover:bg-brand-50/40">
            <s.icon className="size-5 text-brand-600" /> {s.label}
          </Link>
        ))}
      </div>
    </>
  );
}

function MiniStat({ icon: Icon, label, value }: { icon: typeof Home; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3">
      <Icon className="size-5 text-muted" strokeWidth={1.8} />
      <span className="text-sm text-muted">{label}</span>
      <span className="ml-auto font-semibold tabular-nums">{value}</span>
    </div>
  );
}
