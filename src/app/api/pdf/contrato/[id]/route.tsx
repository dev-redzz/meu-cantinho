import { renderToBuffer } from "@react-pdf/renderer";
import { loadReservationForUser, pdfResponse } from "@/lib/pdf/access";
import { buildReservationDoc } from "@/lib/pdf/build";
import { ContractDoc } from "@/lib/pdf/documents";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const x = await loadReservationForUser(id);
  if (!x) return new Response("Não encontrado", { status: 404 });
  if (!x.features.contracts) return new Response("Contratos em PDF não estão incluídos no plano deste proprietário.", { status: 403 });
  if (x.r.status === "canceled") return new Response("Reserva cancelada.", { status: 410 });
  const d = await buildReservationDoc(x);
  return pdfResponse(await renderToBuffer(<ContractDoc d={d} />), `contrato-${x.r.code}.pdf`);
}
