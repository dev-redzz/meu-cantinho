import { renderToBuffer } from "@react-pdf/renderer";
import { and, asc, eq, gte, lt } from "drizzle-orm";
import { db } from "@/db";
import { payments, reservations, spaces, customers, expenses } from "@/db/schema";
import { getTenantContext, can } from "@/lib/auth";
import { pdfResponse } from "@/lib/pdf/access";
import { FinanceReportDoc } from "@/lib/pdf/documents";
import { monthTotals, occupancyBySpace } from "@/lib/finance";
import { brl, currentYearMonth, fmtDate, fmtDateTime, localDateISO, METHOD_LABEL, MONTHS, monthRange } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const ctx = await getTenantContext();
  if (!ctx || !can(ctx, "financeiro")) return new Response("Não autorizado", { status: 401 });
  if (!ctx.features.reports) return new Response("Relatórios não estão incluídos no seu plano.", { status: 403 });
  const m = new URL(req.url).searchParams.get("m");
  const cur = currentYearMonth();
  const [year, month] = m && /^\d{4}-\d{2}$/.test(m) ? m.split("-").map(Number) as [number, number] : [cur.year, cur.month];
  const { start, end } = monthRange(year, month);
  const tid = ctx.tenant.id;
  const [totals, bySpace, pays, exps] = await Promise.all([
    monthTotals(tid, year, month),
    occupancyBySpace(tid, year, month),
    db
      .select({ date: payments.paidAt, amount: payments.amountCents, method: payments.method, code: reservations.code, space: spaces.name, customer: customers.name })
      .from(payments)
      .innerJoin(reservations, eq(reservations.id, payments.reservationId))
      .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
      .innerJoin(customers, eq(customers.id, reservations.customerId))
      .where(and(eq(payments.tenantId, tid), eq(payments.status, "confirmed"), gte(payments.paidAt, start), lt(payments.paidAt, end)))
      .orderBy(asc(payments.paidAt)),
    db
      .select({ date: expenses.date, amount: expenses.amountCents, description: expenses.description, category: expenses.category, space: spaces.name })
      .from(expenses)
      .leftJoin(spaces, eq(spaces.id, expenses.spaceId))
      .where(and(eq(expenses.tenantId, tid), gte(expenses.date, localDateISO(start)), lt(expenses.date, localDateISO(end))))
      .orderBy(asc(expenses.date)),
  ]);
  const doc = (
    <FinanceReportDoc
      d={{
        issued: fmtDateTime(new Date()),
        business: ctx.tenant.name,
        period: `${MONTHS[month - 1]} de ${year}`,
        totals: { expected: brl(totals.expected), received: brl(totals.received), pending: brl(totals.pending), expenses: brl(totals.expenses), balance: brl(totals.received - totals.expenses) },
        bySpace: bySpace.map((s) => ({ name: s.name, reservations: s.reservations, received: brl(s.received) })),
        payments: pays.map((p) => ({ date: fmtDate(p.date), code: p.code, space: p.space, customer: p.customer, method: METHOD_LABEL[p.method]!, amount: brl(p.amount) })),
        expenses: exps.map((e) => ({ date: fmtDate(e.date), description: e.description, category: e.category, space: e.space ?? "Geral", amount: brl(e.amount) })),
      }}
    />
  );
  return pdfResponse(await renderToBuffer(doc), `relatorio-${year}-${String(month).padStart(2, "0")}.pdf`);
}
