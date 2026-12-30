import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { reservations, customers, spaces, tenants, plans } from "@/db/schema";

export async function myReservations(userId: string) {
  return db
    .select({
      id: reservations.id, code: reservations.code, status: reservations.status, startAt: reservations.startAt, endAt: reservations.endAt,
      guests: reservations.guests, total: reservations.totalCents, fees: reservations.fees, feesCents: reservations.feesCents, deposit: reservations.depositCents, quantity: reservations.quantity, priceKind: reservations.priceKind, priceLabel: reservations.priceLabel,
      cancelRequested: reservations.cancelRequested,
      spaceName: spaces.name, spaceSlug: spaces.slug, city: spaces.city, state: spaces.state, address: spaces.address, checkIn: spaces.checkInTime, checkOut: spaces.checkOutTime,
      tenantName: tenants.name, tenantWhatsapp: tenants.whatsapp, pixKey: tenants.pixKey, tenantCity: tenants.city,
      contracts: sql<boolean>`COALESCE((${plans.features}->>'contracts')::boolean, true)`,
      cover: sql<string | null>`(SELECT id FROM space_images WHERE space_id = "spaces"."id" ORDER BY position LIMIT 1)`,
      paid: sql<number>`COALESCE((SELECT sum(amount_cents)::int FROM payments WHERE reservation_id = "reservations"."id" AND status = 'confirmed'), 0)`,
      inReview: sql<number>`COALESCE((SELECT sum(amount_cents)::int FROM payments WHERE reservation_id = "reservations"."id" AND status = 'pending_review'), 0)`,
    })
    .from(reservations)
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
    .innerJoin(tenants, eq(tenants.id, reservations.tenantId))
    .leftJoin(plans, eq(plans.id, tenants.planId))
    .where(and(eq(customers.userId, userId)))
    .orderBy(desc(reservations.startAt));
}

export type MyReservation = Awaited<ReturnType<typeof myReservations>>[number];
