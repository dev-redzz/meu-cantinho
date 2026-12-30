import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { brl, fmtDate, fmtDateTime, fmtTime, METHOD_LABEL, KIND_LABEL, STATUS_LABEL, PRICE_KIND_LABEL } from "@/lib/utils";
import type { ReservationDocData } from "./documents";
import type { loadReservationForUser } from "./access";

type Loaded = NonNullable<Awaited<ReturnType<typeof loadReservationForUser>>>;

export async function buildReservationDoc(x: Loaded): Promise<ReservationDocData> {
  const [owner] = await db.select({ name: users.name }).from(users).where(eq(users.tenantId, x.tenant.id)).limit(1);
  const paid = x.payments.reduce((a, p) => a + p.amountCents, 0);
  const methods = [...new Set(x.payments.map((p) => METHOD_LABEL[p.method]))];
  const showAddress = x.viewer.role !== "customer" || ["confirmed", "completed"].includes(x.r.status);
  return {
    issued: fmtDateTime(new Date()),
    code: x.r.code,
    status: STATUS_LABEL[x.r.status]!,
    owner: { business: x.tenant.name, name: owner?.name ?? x.tenant.name, document: x.tenant.document, email: x.tenant.email, phone: x.tenant.whatsapp ?? x.tenant.phone },
    customer: { name: x.customer.name, document: x.customer.document, email: x.customer.email, phone: x.customer.phone },
    space: {
      name: x.space.name,
      category: x.space.category,
      address: [showAddress ? x.space.address : null, `${x.space.city}-${x.space.state}`].filter(Boolean).join(", "),
      capacity: x.space.capacity,
      rules: x.space.rules,
    },
    period: { start: fmtDate(x.r.startAt), end: fmtDate(x.r.endAt), startTime: fmtTime(x.r.startAt), endTime: fmtTime(x.r.endAt), guests: x.r.guests, eventType: x.r.eventType },
    price: {
      label: x.r.priceLabel,
      unit: `${brl(x.r.unitPriceCents)} por ${PRICE_KIND_LABEL[x.r.priceKind]}`,
      quantity: String(x.r.quantity),
      total: brl(x.r.totalCents),
      rent: brl(x.r.totalCents - x.r.feesCents),
      fees: x.r.fees.map((f) => ({ label: f.label, amount: brl(f.amountCents), refundable: f.refundable })),
      deposit: brl(x.r.depositCents),
      paid: brl(paid),
      remaining: brl(Math.max(0, x.r.totalCents - paid)),
      afterDeposit: brl(Math.max(0, x.r.totalCents - x.r.depositCents)),
    },
    paymentMethod: methods.length ? methods.join(", ") : x.tenant.pixKey ? `Pix (chave ${x.tenant.pixKey}) ou conforme combinado` : "conforme combinado entre as partes",
    payments: x.payments.map((p) => ({ date: fmtDate(p.paidAt), kind: KIND_LABEL[p.kind]!, method: METHOD_LABEL[p.method]!, amount: brl(p.amountCents) })),
    cancelPolicy: x.tenant.cancelPolicy,
    extraTerms: x.tenant.contractTerms,
    city: x.tenant.city ? `${x.tenant.city}-${x.tenant.state}` : `${x.space.city}-${x.space.state}`,
    today: fmtDate(new Date(), { dateStyle: "long" }),
  };
}
