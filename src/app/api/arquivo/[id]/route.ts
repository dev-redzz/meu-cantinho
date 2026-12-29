import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { files, payments, reservations, customers } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user || !/^[0-9a-f-]{36}$/i.test(id)) return new Response("Não encontrado", { status: 404 });
  const [f] = await db.select().from(files).where(eq(files.id, id)).limit(1);
  if (!f) return new Response("Não encontrado", { status: 404 });
  let allowed = (user.role === "owner" || user.role === "staff") && user.tenantId === f.tenantId;
  if (!allowed && user.role === "customer") {
    const [own] = await db
      .select({ id: payments.id })
      .from(payments)
      .innerJoin(reservations, eq(reservations.id, payments.reservationId))
      .innerJoin(customers, eq(customers.id, reservations.customerId))
      .where(and(eq(payments.receiptFileId, id), eq(customers.userId, user.id)))
      .limit(1);
    allowed = Boolean(own);
  }
  if (!allowed) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(f.data), {
    headers: {
      "Content-Type": f.mime,
      "Content-Disposition": `inline; filename="${f.name.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
