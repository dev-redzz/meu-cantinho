import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { reservations, spaces, customers, tenants, payments, plans } from "@/db/schema";
import { getCurrentUser, FULL_FEATURES } from "@/lib/auth";

/** Carrega a reserva somente se o usuário logado puder vê-la (empresa dona ou cliente vinculado). */
export async function loadReservationForUser(reservationId: string) {
  const user = await getCurrentUser();
  if (!user || !/^[0-9a-f-]{36}$/i.test(reservationId)) return null;
  const [row] = await db
    .select({ r: reservations, space: spaces, customer: customers, tenant: tenants, features: plans.features })
    .from(reservations)
    .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .innerJoin(tenants, eq(tenants.id, reservations.tenantId))
    .leftJoin(plans, eq(plans.id, tenants.planId))
    .where(eq(reservations.id, reservationId))
    .limit(1);
  if (!row) return null;
  const isStaff = (user.role === "owner" || user.role === "staff") && user.tenantId === row.r.tenantId;
  const isCustomer = user.role === "customer" && row.customer.userId === user.id;
  if (!isStaff && !isCustomer && user.role !== "superadmin") return null;
  const pays = await db
    .select()
    .from(payments)
    .where(and(eq(payments.reservationId, reservationId), eq(payments.status, "confirmed")));
  return { ...row, features: row.features ?? FULL_FEATURES, payments: pays, viewer: user };
}

export function pdfResponse(buf: Buffer, filename: string) {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
