import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { mpCharges, reservations, customers } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { syncCharge } from "@/lib/charges";

export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user || !/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "não encontrado" }, { status: 404 });
  const [c] = await db.select().from(mpCharges).where(eq(mpCharges.id, id)).limit(1);
  if (!c) return Response.json({ error: "não encontrado" }, { status: 404 });
  let allowed = (user.role === "owner" || user.role === "staff") && user.tenantId === c.tenantId;
  if (!allowed && user.role === "customer" && c.reservationId) {
    const [own] = await db
      .select({ id: reservations.id })
      .from(reservations)
      .innerJoin(customers, eq(customers.id, reservations.customerId))
      .where(and(eq(reservations.id, c.reservationId), eq(customers.userId, user.id)))
      .limit(1);
    allowed = Boolean(own);
  }
  if (!allowed) return Response.json({ error: "não encontrado" }, { status: 404 });
  const status = c.status === "pending" && Date.now() - c.createdAt.getTime() > 4000 ? await syncCharge(c.id) : c.status;
  return Response.json({ status }, { headers: { "Cache-Control": "no-store" } });
}
