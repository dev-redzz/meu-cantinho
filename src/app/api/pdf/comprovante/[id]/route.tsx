import { renderToBuffer } from "@react-pdf/renderer";
import { loadReservationForUser, pdfResponse } from "@/lib/pdf/access";
import { buildReservationDoc } from "@/lib/pdf/build";
import { ReservationReceiptDoc } from "@/lib/pdf/documents";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const x = await loadReservationForUser(id);
  if (!x) return new Response("Não encontrado", { status: 404 });
  const d = await buildReservationDoc(x);
  return pdfResponse(await renderToBuffer(<ReservationReceiptDoc d={d} />), `comprovante-${x.r.code}.pdf`);
}
