import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { monthRange } from "./utils";

export async function monthTotals(tenantId: string, year: number, month: number) {
  const { start, end } = monthRange(year, month);
  const r = await db.execute<{ expected: number; received: number; pending: number; expenses: number; reservations: number }>(sql`
    SELECT
      COALESCE((SELECT sum(total_cents) FROM reservations WHERE tenant_id = ${tenantId} AND status <> 'canceled' AND start_at >= ${start} AND start_at < ${end}), 0)::int AS expected,
      COALESCE((SELECT sum(amount_cents) FROM payments WHERE tenant_id = ${tenantId} AND status = 'confirmed' AND paid_at >= ${start} AND paid_at < ${end}), 0)::int AS received,
      COALESCE((SELECT sum(GREATEST(r.total_cents - COALESCE((SELECT sum(p.amount_cents) FROM payments p WHERE p.reservation_id = r.id AND p.status = 'confirmed'), 0), 0))
        FROM reservations r WHERE r.tenant_id = ${tenantId} AND r.status <> 'canceled' AND r.start_at >= ${start} AND r.start_at < ${end}), 0)::int AS pending,
      COALESCE((SELECT sum(amount_cents) FROM expenses WHERE tenant_id = ${tenantId} AND date >= ${start}::date AND date < ${end}::date), 0)::int AS expenses,
      (SELECT count(*) FROM reservations WHERE tenant_id = ${tenantId} AND status <> 'canceled' AND start_at >= ${start} AND start_at < ${end})::int AS reservations
  `);
  return r.rows[0]!;
}

/** Receitas (pagamentos confirmados) e despesas dos últimos N meses. */
export async function monthlySeries(tenantId: string, months = 6, endYear?: number, endMonth?: number) {
  const now = new Date();
  const y = endYear ?? Number(new Intl.DateTimeFormat("en", { timeZone: "America/Sao_Paulo", year: "numeric" }).format(now));
  const m = endMonth ?? Number(new Intl.DateTimeFormat("en", { timeZone: "America/Sao_Paulo", month: "numeric" }).format(now));
  const list: { year: number; month: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    let mm = m - i;
    let yy = y;
    while (mm <= 0) {
      mm += 12;
      yy -= 1;
    }
    list.push({ year: yy, month: mm });
  }
  const first = monthRange(list[0]!.year, list[0]!.month).start;
  const r = await db.execute<{ ym: string; income: number; expense: number; reserved: number }>(sql`
    WITH months AS (
      SELECT to_char(d, 'YYYY-MM') AS ym FROM generate_series(date_trunc('month', ${first}::timestamptz AT TIME ZONE 'America/Sao_Paulo'), date_trunc('month', ${first}::timestamptz AT TIME ZONE 'America/Sao_Paulo') + make_interval(months => ${months - 1}), interval '1 month') d
    )
    SELECT m.ym,
      COALESCE((SELECT sum(amount_cents) FROM payments WHERE tenant_id = ${tenantId} AND status = 'confirmed' AND to_char(paid_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM') = m.ym), 0)::int AS income,
      COALESCE((SELECT sum(amount_cents) FROM expenses WHERE tenant_id = ${tenantId} AND to_char(date, 'YYYY-MM') = m.ym), 0)::int AS expense,
      COALESCE((SELECT sum(total_cents) FROM reservations WHERE tenant_id = ${tenantId} AND status <> 'canceled' AND to_char(start_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM') = m.ym), 0)::int AS reserved
    FROM months m ORDER BY m.ym
  `);
  return r.rows;
}

/** Percentual de ocupação por espaço no mês (dias ocupados / dias do mês). */
export async function occupancyBySpace(tenantId: string, year: number, month: number) {
  const { start, end } = monthRange(year, month);
  const days = Math.round((end.getTime() - start.getTime()) / 86400_000);
  const r = await db.execute<{ id: string; name: string; cover: string | null; busy_hours: number; received: number; reservations: number }>(sql`
    SELECT s.id, s.name,
      (SELECT id FROM space_images WHERE space_id = s.id ORDER BY position LIMIT 1)::text AS cover,
      COALESCE((SELECT sum(EXTRACT(EPOCH FROM (LEAST(r.end_at, ${end}::timestamptz) - GREATEST(r.start_at, ${start}::timestamptz))) / 3600)
        FROM reservations r WHERE r.space_id = s.id AND r.status IN ('confirmed','completed','awaiting_payment','requested') AND r.start_at < ${end} AND r.end_at > ${start}), 0)::float AS busy_hours,
      COALESCE((SELECT sum(p.amount_cents) FROM payments p JOIN reservations r ON r.id = p.reservation_id WHERE r.space_id = s.id AND p.status = 'confirmed' AND p.paid_at >= ${start} AND p.paid_at < ${end}), 0)::int AS received,
      (SELECT count(*) FROM reservations r WHERE r.space_id = s.id AND r.status <> 'canceled' AND r.start_at >= ${start} AND r.start_at < ${end})::int AS reservations
    FROM spaces s WHERE s.tenant_id = ${tenantId} ORDER BY s.name
  `);
  return r.rows.map((x) => ({ ...x, occupancy: Math.min(100, Math.round((Number(x.busy_hours) / (days * 24)) * 100)) }));
}
