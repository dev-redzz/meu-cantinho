import "server-only";
import { and, eq, gt, gte, inArray, lt, lte, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { reservations, blockedDates } from "@/db/schema";
import { localDateISO } from "./utils";

export const ACTIVE_STATUSES = ["requested", "awaiting_payment", "confirmed"] as const;

export async function findConflict(spaceId: string, start: Date, end: Date, excludeId?: string) {
  const conds = [
    eq(reservations.spaceId, spaceId),
    inArray(reservations.status, [...ACTIVE_STATUSES]),
    lt(reservations.startAt, end),
    gt(reservations.endAt, start),
  ];
  if (excludeId) conds.push(ne(reservations.id, excludeId));
  const [r] = await db.select({ id: reservations.id, code: reservations.code }).from(reservations).where(and(...conds)).limit(1);
  if (r) return { type: "reservation" as const, code: r.code };
  const startDay = localDateISO(start);
  const endDay = localDateISO(new Date(end.getTime() - 1));
  const [b] = await db
    .select({ id: blockedDates.id })
    .from(blockedDates)
    .where(and(eq(blockedDates.spaceId, spaceId), lte(blockedDates.startDate, endDay), gte(blockedDates.endDate, startDay)))
    .limit(1);
  if (b) return { type: "blocked" as const };
  return null;
}

/** Dias (AAAA-MM-DD) ocupados ou bloqueados de um espaço num intervalo. */
export async function busyDays(spaceId: string, from: Date, to: Date) {
  const days = new Set<string>();
  const res = await db
    .select({ s: reservations.startAt, e: reservations.endAt })
    .from(reservations)
    .where(
      and(
        eq(reservations.spaceId, spaceId),
        inArray(reservations.status, [...ACTIVE_STATUSES]),
        lt(reservations.startAt, to),
        gt(reservations.endAt, from),
      ),
    );
  for (const r of res) {
    for (let t = r.s.getTime(); t < r.e.getTime(); t += 3600_000) days.add(localDateISO(new Date(t)));
  }
  const blocks = await db
    .select({ s: blockedDates.startDate, e: blockedDates.endDate })
    .from(blockedDates)
    .where(and(eq(blockedDates.spaceId, spaceId), lte(blockedDates.startDate, localDateISO(to)), gte(blockedDates.endDate, localDateISO(from))));
  for (const b of blocks) {
    let d = new Date(`${b.s}T12:00:00-03:00`);
    const end = new Date(`${b.e}T12:00:00-03:00`);
    while (d <= end) {
      days.add(localDateISO(d));
      d = new Date(d.getTime() + 86400_000);
    }
  }
  return [...days].sort();
}

export const spacesBusyOnDaySql = (day: string) => sql`(
  EXISTS (SELECT 1 FROM reservations r WHERE r.space_id = spaces.id AND r.status IN ('requested','awaiting_payment','confirmed')
    AND r.start_at < (${day}::date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo'
    AND r.end_at > ${day}::date::timestamp AT TIME ZONE 'America/Sao_Paulo')
  OR EXISTS (SELECT 1 FROM blocked_dates b WHERE b.space_id = spaces.id AND b.start_date <= ${day}::date AND b.end_date >= ${day}::date)
)`;
