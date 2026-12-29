import Link from "next/link";
import { and, asc, desc, eq, gte, lt, sql } from "drizzle-orm";
import { CalendarDays, Download, FileText, Lock, Paperclip, Trash2, TrendingDown, Wallet, CircleDollarSign, ChevronLeft, ChevronRight } from "lucide-react";
import { db } from "@/db";
import { payments, reservations, spaces, customers, expenses } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { EmptyState } from "@/components/ui/empty-state";
import { IncomeExpenseChart } from "@/components/panel/charts";
import { ExpenseButton } from "@/components/panel/expense-button";
import { deleteExpenseAction } from "./actions";
import { reviewPaymentAction } from "../reservas/actions";
import { monthTotals, monthlySeries, occupancyBySpace } from "@/lib/finance";
import { brl, cn, currentYearMonth, fmtDate, localDateISO, METHOD_LABEL, MONTHS, monthRange } from "@/lib/utils";

export const metadata = { title: "Financeiro e contratos" };

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ m?: string; tipo?: string }> }) {
  const ctx = await requireTenant("financeiro");
  const sp = await searchParams;
  const cur = currentYearMonth();
  const [year, month] = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m.split("-").map(Number) as [number, number] : [cur.year, cur.month];
  const { start, end } = monthRange(year, month);
  const tid = ctx.tenant.id;
  const tipo = sp.tipo === "entradas" || sp.tipo === "saidas" ? sp.tipo : "todos";
  const mStr = `${year}-${String(month).padStart(2, "0")}`;
  const prevM = month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
  const nextM = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;

  const [totals, series, pendingReceipts, recentContracts, payRows, expRows, tenantSpaces, bySpace] = await Promise.all([
    monthTotals(tid, year, month),
    ctx.features.reports ? monthlySeries(tid, 6, year, month) : Promise.resolve([]),
    db
      .select({ id: payments.id, amount: payments.amountCents, fileId: payments.receiptFileId, createdAt: payments.createdAt, code: reservations.code, rid: reservations.id, customer: customers.name })
      .from(payments)
      .innerJoin(reservations, eq(reservations.id, payments.reservationId))
      .innerJoin(customers, eq(customers.id, reservations.customerId))
      .where(and(eq(payments.tenantId, tid), eq(payments.status, "pending_review")))
      .orderBy(asc(payments.createdAt)),
    db
      .select({ id: reservations.id, code: reservations.code, total: reservations.totalCents, status: reservations.status, space: spaces.name, createdAt: reservations.createdAt })
      .from(reservations)
      .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
      .where(and(eq(reservations.tenantId, tid), sql`${reservations.status} IN ('awaiting_payment','confirmed','completed')`))
      .orderBy(desc(reservations.createdAt))
      .limit(5),
    db
      .select({ id: payments.id, date: payments.paidAt, amount: payments.amountCents, method: payments.method, code: reservations.code, rid: reservations.id, space: spaces.name })
      .from(payments)
      .innerJoin(reservations, eq(reservations.id, payments.reservationId))
      .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
      .where(and(eq(payments.tenantId, tid), eq(payments.status, "confirmed"), gte(payments.paidAt, start), lt(payments.paidAt, end))),
    db
      .select({ id: expenses.id, date: expenses.date, amount: expenses.amountCents, description: expenses.description, category: expenses.category, space: spaces.name })
      .from(expenses)
      .leftJoin(spaces, eq(spaces.id, expenses.spaceId))
      .where(and(eq(expenses.tenantId, tid), gte(expenses.date, localDateISO(start)), lt(expenses.date, localDateISO(end)))),
    db.select({ id: spaces.id, name: spaces.name }).from(spaces).where(eq(spaces.tenantId, tid)).orderBy(asc(spaces.name)),
    ctx.features.reports ? occupancyBySpace(tid, year, month) : Promise.resolve([]),
  ]);

  type Tx = { id: string; date: string; ts: number; desc: string; space: string; kind: "in" | "out"; amount: number; href?: string; method?: string };
  const txs: Tx[] = [
    ...(tipo !== "saidas" ? payRows.map((p) => ({ id: p.id, date: fmtDate(p.date), ts: p.date.getTime(), desc: `Reserva ${p.code}`, space: p.space, kind: "in" as const, amount: p.amount, href: `/painel/reservas/${p.rid}`, method: METHOD_LABEL[p.method] })) : []),
    ...(tipo !== "entradas" ? expRows.map((e) => ({ id: e.id, date: fmtDate(e.date), ts: new Date(`${e.date}T12:00:00-03:00`).getTime(), desc: `${e.description} · ${e.category}`, space: e.space ?? "Geral", kind: "out" as const, amount: e.amount })) : []),
  ].sort((a, b) => b.ts - a.ts);

  const balance = totals.received - totals.expenses;

  return (
    <>
      <PageHeader
        title="Financeiro e contratos"
        description="Ganhos, despesas e contratos de locação"
        crumbs={[{ label: "Início", href: "/painel" }, { label: "Financeiro e contratos" }]}
        actions={
          <>
            <div className="flex h-10 items-center rounded-lg border border-line bg-white">
              <Link href={`?m=${prevM}`} className="grid h-full w-9 place-items-center text-muted hover:text-ink" aria-label="Mês anterior"><ChevronLeft className="size-4" /></Link>
              <span className="flex items-center gap-2 border-x border-line px-3 text-sm font-medium"><CalendarDays className="size-4 text-muted" />{MONTHS[month - 1]} {year}</span>
              <Link href={`?m=${nextM}`} className="grid h-full w-9 place-items-center text-muted hover:text-ink" aria-label="Próximo mês"><ChevronRight className="size-4" /></Link>
            </div>
            <ExpenseButton spaces={tenantSpaces} today={localDateISO()} />
            {ctx.features.reports ? (
              <a href={`/api/pdf/relatorio?m=${mStr}`} target="_blank" className={buttonClass({})}><Download className="size-4" /> Exportar relatório</a>
            ) : (
              <Link href="/painel/assinatura?recurso=reports" className={buttonClass({ variant: "secondary" })}><Lock className="size-4" /> Relatório em PDF</Link>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Wallet} label="Recebido no mês" value={brl(totals.received)} hint={`Saldo após despesas: ${brl(balance)}`} highlight />
        <Kpi icon={CircleDollarSign} label="A receber" value={brl(totals.pending)} hint="Reservas do mês ainda não quitadas" tone="violet" />
        <Kpi icon={TrendingDown} label="Despesas" value={brl(totals.expenses)} hint={`${expRows.length} lançamento(s)`} tone="navy" />
        <Kpi icon={CalendarDays} label="Previsto no mês" value={brl(totals.expected)} hint={`${totals.reservations} reserva(s) com entrada no mês`} tone="sky" />
      </div>

      {pendingReceipts.length > 0 && (
        <Card className="mt-6 border-warn/30 pb-2">
          <CardHeader title="Comprovantes aguardando análise" description="Confira se o valor entrou na sua conta antes de aprovar." />
          <ul className="mt-3 divide-y divide-line px-5">
            {pendingReceipts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="text-sm"><Link href={`/painel/reservas/${p.rid}`} className="font-medium hover:text-brand-600">{p.code}</Link> · {p.customer} · <b>{brl(p.amount)}</b></span>
                <span className="flex items-center gap-2">
                  {p.fileId && <a href={`/api/arquivo/${p.fileId}`} target="_blank" className={buttonClass({ variant: "ghost", size: "sm" })}><Paperclip className="size-4" /> Ver</a>}
                  <ConfirmAction action={reviewPaymentAction.bind(null, p.id, true)} variant="outline" label="Aprovar" title="Aprovar comprovante?" description={`Confirme que ${brl(p.amount)} entrou na sua conta.`} confirmLabel="Aprovar" confirmVariant="primary" />
                  <ConfirmAction action={reviewPaymentAction.bind(null, p.id, false)} variant="ghost" label="Recusar" title="Recusar comprovante?" description="O cliente será avisado para enviar outro." confirmLabel="Recusar" />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <Card className="pb-4">
          <CardHeader title="Receitas e despesas" description="Últimos 6 meses" />
          <div className="px-3 pt-3">
            {ctx.features.reports ? (
              series.some((s) => s.income || s.expense) ? <IncomeExpenseChart data={series} /> : <EmptyState icon={Wallet} title="Sem movimentação ainda" description="Os gráficos aparecem quando houver pagamentos ou despesas registrados." />
            ) : (
              <EmptyState icon={Lock} title="Relatórios financeiros" description="Gráficos, receitas por espaço e relatório em PDF fazem parte do plano Profissional." action={<Link href="/painel/assinatura?recurso=reports" className={buttonClass({ variant: "outline" })}>Ver planos</Link>} />
            )}
          </div>
        </Card>
        <Card className="pb-3">
          <CardHeader title="Contratos recentes" />
          <ul className="mt-3 divide-y divide-line px-5">
            {recentContracts.length === 0 && <li className="py-8 text-center text-sm text-muted">Contratos aparecem quando uma reserva é aprovada.</li>}
            {recentContracts.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                <span className="flex items-start gap-3">
                  <FileText className="mt-0.5 size-5 text-bad" />
                  <span>
                    <Link href={`/painel/reservas/${c.id}`} className="block text-sm font-medium hover:text-brand-600">Contrato {c.code} · {c.space}</Link>
                    <StatusBadge status={c.status} />
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-sm font-semibold tabular-nums">{brl(c.total)}</span>
                  {ctx.features.contracts && <a href={`/api/pdf/contrato/${c.id}`} target="_blank" className="text-xs font-medium text-brand-600">Baixar PDF</a>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {ctx.features.reports && bySpace.length > 0 && (
        <Card className="mt-6 pb-2">
          <CardHeader title="Receitas por espaço" description={`${MONTHS[month - 1]} de ${year}`} />
          <div className="mt-3 overflow-x-auto px-2">
            <table className="table-base">
              <thead><tr><th>Espaço</th><th className="text-right">Reservas</th><th className="text-right">Ocupação</th><th className="text-right">Recebido</th></tr></thead>
              <tbody>
                {bySpace.map((s) => (
                  <tr key={s.id}><td className="font-medium">{s.name}</td><td className="text-right">{s.reservations}</td><td className="text-right">{s.occupancy}%</td><td className="text-right tabular-nums">{brl(s.received)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="mt-6 pb-2">
        <CardHeader
          title="Transações do mês"
          action={
            <div className="flex rounded-lg bg-canvas p-1 text-sm">
              {[["todos", "Todos"], ["entradas", "Entradas"], ["saidas", "Saídas"]].map(([k, l]) => (
                <Link key={k} href={`?m=${mStr}${k === "todos" ? "" : `&tipo=${k}`}`} className={cn("rounded-md px-3 py-1", tipo === k ? "bg-white font-medium text-ink shadow-sm" : "text-muted hover:text-ink")}>{l}</Link>
              ))}
            </div>
          }
        />
        <div className="mt-3 overflow-x-auto px-2">
          {txs.length === 0 ? (
            <EmptyState icon={Wallet} title="Nenhuma transação neste mês" description="Pagamentos registrados nas reservas e despesas aparecem aqui." />
          ) : (
            <table className="table-base min-w-[680px]">
              <thead><tr><th>Data</th><th>Descrição</th><th>Espaço</th><th>Tipo</th><th className="text-right">Valor</th><th /></tr></thead>
              <tbody>
                {txs.map((t) => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap">{t.date}</td>
                    <td>{t.href ? <Link href={t.href} className="hover:text-brand-600">{t.desc}</Link> : t.desc}{t.method && <span className="text-muted"> · {t.method}</span>}</td>
                    <td>{t.space}</td>
                    <td>{t.kind === "in" ? <Badge tone="info">Receita</Badge> : <Badge tone="bad">Despesa</Badge>}</td>
                    <td className={cn("text-right font-medium tabular-nums", t.kind === "in" ? "text-ok" : "text-bad")}>{t.kind === "in" ? "+" : "−"} {brl(t.amount)}</td>
                    <td className="text-right">
                      {t.kind === "out" && <ConfirmAction action={deleteExpenseAction.bind(null, t.id)} variant="ghost" icon={<Trash2 className="size-4" />} label="" title="Excluir despesa?" description="O lançamento será apagado definitivamente." confirmLabel="Excluir" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </>
  );
}

function Kpi({ icon: Icon, label, value, hint, highlight, tone = "blue" }: { icon: typeof Wallet; label: string; value: string; hint: string; highlight?: boolean; tone?: "blue" | "violet" | "navy" | "sky" }) {
  const tones = { blue: "bg-brand-600", violet: "bg-[#5b5bd6]", navy: "bg-navy-900", sky: "bg-[#0891b2]" };
  return (
    <div className={cn("card flex items-start gap-4 p-5", highlight && "border-brand-200 bg-brand-50/60")}>
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl text-white", tones[tone])}><Icon className="size-5" /></span>
      <div className="min-w-0">
        <p className="text-sm text-muted">{label}</p>
        <p className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
        <p className="mt-0.5 text-[13px] text-muted">{hint}</p>
      </div>
    </div>
  );
}
