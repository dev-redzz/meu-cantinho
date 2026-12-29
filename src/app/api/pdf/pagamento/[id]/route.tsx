import { renderToBuffer } from "@react-pdf/renderer";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { payments } from "@/db/schema";
import { loadReservationForUser, pdfResponse } from "@/lib/pdf/access";
import { buildReservationDoc } from "@/lib/pdf/build";
import { PaymentReceiptDoc } from "@/lib/pdf/documents";
import { brl, fmtDate, KIND_LABEL, METHOD_LABEL } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Não encontrado", { status: 404 });
  const [p] = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
  if (!p || p.status !== "confirmed") return new Response("Não encontrado", { status: 404 });
  const x = await loadReservationForUser(p.reservationId);
  if (!x) return new Response("Não encontrado", { status: 404 });
  const d = await buildReservationDoc(x);
  const doc = <PaymentReceiptDoc d={d} payment={{ id: p.id, date: fmtDate(p.paidAt), kind: KIND_LABEL[p.kind]!, method: METHOD_LABEL[p.method]!, amount: brl(p.amountCents) }} />;
  return pdfResponse(await renderToBuffer(doc), `recibo-${x.r.code}.pdf`);
}
