import "server-only";
import { and, avg, count, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { reviews } from "@/db/schema";

export function canReview(r: { status: string; endAt: Date }) {
  return (r.status === "confirmed" || r.status === "completed") && r.endAt.getTime() < Date.now();
}

export async function spaceRating(spaceId: string) {
  const [row] = await db.select({ avg: avg(reviews.rating), n: count() }).from(reviews).where(and(eq(reviews.spaceId, spaceId), eq(reviews.hidden, false)));
  const n = Number(row?.n ?? 0);
  return { avg: n ? Number(row!.avg) : 0, count: n };
}

export async function spaceReviews(spaceId: string, limit = 12) {
  return db
    .select({ id: reviews.id, author: reviews.authorName, rating: reviews.rating, comment: reviews.comment, reply: reviews.reply, createdAt: reviews.createdAt })
    .from(reviews)
    .where(and(eq(reviews.spaceId, spaceId), eq(reviews.hidden, false)))
    .orderBy(desc(reviews.createdAt))
    .limit(limit);
}

export async function ratingsFor(spaceIds: string[]) {
  if (!spaceIds.length) return new Map<string, { avg: number; count: number }>();
  const rows = await db
    .select({ spaceId: reviews.spaceId, avg: avg(reviews.rating), n: count() })
    .from(reviews)
    .where(and(inArray(reviews.spaceId, spaceIds), eq(reviews.hidden, false)))
    .groupBy(reviews.spaceId);
  return new Map(rows.map((r) => [r.spaceId, { avg: Number(r.avg), count: Number(r.n) }]));
}

export const fmtRating = (v: number) => v.toFixed(1).replace(".", ",");
