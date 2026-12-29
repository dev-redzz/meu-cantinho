import "server-only";
import { and, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import { db } from "@/db";
import { reservations, spaces } from "@/db/schema";
import { notifyTenant } from "./notify";
import { notifyCustomer } from "./reservations";
import { fmtDateTime } from "./utils";

/** Gera avisos de "reserva próxima" (48h) e marca reservas passadas como concluídas. */
export async function runReminders(tenantId?: string) {
  const now = new Date();
  const soon = new Date(now.getTime() + 48 * 3600_000);
  const conds = [inArray(reservations.status, ["confirmed", "awaiting_payment"] as const), isNull(reservations.reminderSentAt), gt(reservations.startAt, now), lt(reservations.startAt, soon)];
  if (tenantId) conds.push(eq(reservations.tenantId, tenantId));
  const due = await db
    .select({ id: reservations.id, tenantId: reservations.tenantId, code: reservations.code, startAt: reservations.startAt, status: reservations.status, space: spaces.name })
    .from(reservations)
    .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
    .where(and(...conds))
    .limit(200);
  for (const r of due) {
    const claimed = await db
      .update(reservations)
      .set({ reminderSentAt: now })
      .where(and(eq(reservations.id, r.id), isNull(reservations.reminderSentAt)))
      .returning({ id: reservations.id });
    if (!claimed.length) continue;
    await notifyTenant(r.tenantId, { type: "upcoming", title: "Reserva próxima", body: `${r.code} · ${r.space} · ${fmtDateTime(r.startAt)}`, link: `/painel/reservas/${r.id}` });
    if (r.status === "awaiting_payment") {
      await notifyTenant(r.tenantId, { type: "payment_pending", title: "Pagamento pendente", body: `A reserva ${r.code} começa em breve e o sinal ainda não foi pago.`, link: `/painel/reservas/${r.id}` });
    }
    await notifyCustomer(r.id, "upcoming", "Sua reserva está chegando", `${r.space} · entrada em ${fmtDateTime(r.startAt)}`, `Meu Cantinho: lembrete da sua reserva ${r.code} em ${r.space}, entrada em ${fmtDateTime(r.startAt)}.`);
  }
  return due.length;
}
