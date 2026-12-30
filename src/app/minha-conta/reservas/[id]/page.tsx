import Image from "next/image";
import { canReview } from "@/lib/reviews";
import { Stars } from "@/components/reviews/stars";
import { ReviewForm } from "@/components/reviews/review-form";
import { submitReviewAction } from "@/app/review-actions";
import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { FileText, MapPin, MessageCircle, Receipt, XCircle, Paperclip } from "lucide-react";
import { db } from "@/db";
import { payments, reviews } from "@/db/schema";
import { requireCustomer } from "@/lib/auth";
import { myReservations } from "@/lib/customer-queries";
import { pixPayload, pixQrDataUrl } from "@/lib/pix";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { ReceiptButton } from "@/components/customer/receipt-form";
import { PixCopy } from "@/components/customer/pix-card";
import { ReservationProgress } from "@/components/customer/progress";
import { syncRecentPending } from "@/lib/charges";
import { requestCancelAction } from "../../actions";
import { brl, fmtDate, fmtDateTime, KIND_LABEL, METHOD_LABEL } from "@/lib/utils";
import { customerToOwner } from "@/lib/wa-messages";
import { WhatsappIcon } from "@/components/ui/whatsapp-menu";
import { unitWord } from "@/lib/pricing";

export const metadata = { title: "Reserva" };

export default async function MyReservation({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nova?: string; pagamento?: string }> }) {
  const user = await requireCustomer();
  const { id } = await params;
  const { nova, pagamento } = await searchParams;
  let r = (await myReservations(user.id)).find((x) => x.id === id);
  if (!r) notFound();
  if (pagamento) {
    await syncRecentPending({ reservationId: r.id });
    r = (await myReservations(user.id)).find((x) => x.id === id)!;
  }
  const pays = await db.select().from(payments).where(eq(payments.reservationId, r.id)).orderBy(desc(payments.paidAt));
  const remaining = Math.max(0, r.total - r.paid);
  const due = r.paid < r.deposit ? r.deposit - r.paid : remaining;
  const open = ["requested", "awaiting_payment", "confirmed"].includes(r.status);
  const canPay = open && r.status !== "requested" && due > 0;
  const pix = canPay && r.pixKey ? pixPayload({ key: r.pixKey, name: r.tenantName, city: r.tenantCity ?? r.city, amountCents: due, txid: r.code }) : null;
  const qr = pix ? await pixQrDataUrl(pix) : null;
  const wa = customerToOwner({ ownerPhone: r.tenantWhatsapp, customerName: user.name, code: r.code, spaceName: r.spaceName, startAt: r.startAt, endAt: r.endAt, kind: nova ? "pedido" : "duvida" });
  const showAddress = r.status === "confirmed" || r.status === "completed";
  const [myReview] = await db.select().from(reviews).where(eq(reviews.reservationId, r.id)).limit(1);
  const reviewable = !myReview && canReview({ status: r.status, endAt: r.endAt });

  return (
    <>
      <PageHeader
        title={r.spaceName}
        description={<span className="inline-flex flex-wrap items-center gap-2"><StatusBadge status={r.status} long /> Reserva {r.code}</span>}
        crumbs={[{ label: "Início", href: "/minha-conta" }, { label: "Minhas reservas", href: "/minha-conta/reservas" }, { label: r.code }]}
        actions={
          open && !r.cancelRequested && (
            <ConfirmAction
              action={requestCancelAction.bind(null, r.id)}
              size="md"
              variant="danger-ghost"
              icon={<XCircle className="size-4" />}
              label={r.status === "requested" ? "Cancelar solicitação" : "Solicitar cancelamento"}
              title={r.status === "requested" ? "Cancelar a solicitação?" : "Pedir cancelamento?"}
              description={r.status === "requested" ? "O pedido é cancelado na hora e a data fica livre para outras pessoas." : "O proprietário vai analisar o pedido conforme a política de cancelamento. Devoluções de valores são combinadas com ele."}
              confirmLabel={r.status === "requested" ? "Cancelar solicitação" : "Enviar pedido"}
              withReason
            />
          )
        }
      />
      {nova && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl bg-ok-bg px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ok">Solicitação enviada! O proprietário já vê o pedido no painel. Para agilizar, avise pelo WhatsApp.</p>
          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass({ className: "shrink-0 bg-[#1fa855] hover:bg-[#178a45]" })}><WhatsappIcon className="size-4" /> Avisar no WhatsApp</a>}
        </div>
      )}
      {r.cancelRequested && open && <p className="mb-6 rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn">Você pediu o cancelamento. Aguarde a resposta do proprietário.</p>}

      <Card className="mb-6 px-5 py-5"><ReservationProgress status={r.status} paid={r.paid} deposit={r.deposit} /></Card>
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex flex-col gap-4 sm:flex-row">
              <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-xl bg-canvas sm:w-44">{r.cover && <Image src={`/api/img/${r.cover}`} alt="" fill sizes="180px" className="object-cover" unoptimized />}</div>
              <div className="space-y-1 text-sm">
                <Link href={`/espacos/${r.spaceSlug}`} className="text-lg font-semibold hover:text-brand-600">{r.spaceName}</Link>
                <p className="flex items-start gap-1.5 text-muted"><MapPin className="mt-0.5 size-4 shrink-0" />{showAddress && r.address ? `${r.address} · ` : ""}{r.city}-{r.state}</p>
                {!showAddress && <p className="text-xs text-muted">O endereço completo aparece depois da confirmação.</p>}
                <p className="text-muted">Proprietário: {r.tenantName}</p>
              </div>
            </div>
            <dl className="mt-5 grid gap-4 border-t border-line pt-5 text-sm sm:grid-cols-3">
              <div><dt className="text-muted">Entrada</dt><dd className="font-medium">{fmtDateTime(r.startAt)}</dd></div>
              <div><dt className="text-muted">Saída</dt><dd className="font-medium">{fmtDateTime(r.endAt)}</dd></div>
              <div><dt className="text-muted">Pessoas</dt><dd className="font-medium">{r.guests}</dd></div>
              <div><dt className="text-muted">Duração</dt><dd className="font-medium">{r.quantity} {unitWord(r.priceKind, r.quantity)}</dd></div>
              <div><dt className="text-muted">Total</dt><dd className="font-medium">{brl(r.total)}</dd></div>
              <div><dt className="text-muted">Sinal</dt><dd className="font-medium">{brl(r.deposit)}</dd></div>
            </dl>
            {r.fees.length > 0 && (
              <div className="mt-4 rounded-xl bg-canvas px-4 py-3 text-sm">
                <p className="mb-1.5 text-xs font-semibold text-muted">Valores incluídos no total</p>
                <ul className="space-y-1">
                  <li className="flex justify-between"><span>{r.priceLabel}</span><span>{brl(r.total - r.feesCents)}</span></li>
                  {r.fees.map((f, i) => (
                    <li key={i} className="flex justify-between gap-3"><span>{f.label}{f.refundable && <span className="text-ok"> · devolvida após o evento</span>}</span><span>{brl(f.amountCents)}</span></li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
          {(reviewable || myReview) && (
            <Card className="p-5" id="avaliar">
              {myReview ? (
                <>
                  <h2 className="text-lg font-semibold">Sua avaliação</h2>
                  <Stars value={myReview.rating} size="size-5" className="mt-2" />
                  {myReview.comment && <p className="mt-2 text-sm text-ink">{myReview.comment}</p>}
                  {myReview.reply && <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-sm text-muted"><b className="text-ink">Resposta do proprietário:</b> {myReview.reply}</p>}
                </>
              ) : (
                <>
                  <h2 className="text-lg font-semibold">Como foi em {r.spaceName}?</h2>
                  <p className="mb-4 text-sm text-muted">Sua avaliação ajuda outras pessoas a escolher e aparece no anúncio com seu primeiro nome.</p>
                  <ReviewForm action={submitReviewAction.bind(null, r.id)} />
                </>
              )}
            </Card>
          )}
          <Card className="p-2">
            <div className="flex items-center justify-between gap-3 px-3 pt-3 pb-2">
              <h2 className="text-lg font-semibold">Pagamentos</h2>
              {open && r.status !== "requested" && due > 0 && <ReceiptButton reservationId={r.id} suggestedCents={due} label="Enviar comprovante" />}
            </div>
            <div className="grid grid-cols-3 gap-3 px-3 pb-3">
              <div className="rounded-xl bg-canvas px-3 py-2"><p className="text-xs text-muted">Pago</p><p className="font-semibold text-ok">{brl(r.paid)}</p></div>
              <div className="rounded-xl bg-canvas px-3 py-2"><p className="text-xs text-muted">Em análise</p><p className="font-semibold text-warn">{brl(r.inReview)}</p></div>
              <div className="rounded-xl bg-canvas px-3 py-2"><p className="text-xs text-muted">Restante</p><p className="font-semibold">{brl(remaining)}</p></div>
            </div>
            {pays.length === 0 ? <p className="px-3 pb-5 text-sm text-muted">{r.status === "requested" ? "Aguardando a confirmação do proprietário para pagar." : "Nenhum pagamento registrado ainda."}</p> : (
              <table className="table-base">
                <thead><tr><th>Data</th><th>Referente</th><th>Forma</th><th className="text-right">Valor</th><th>Situação</th><th /></tr></thead>
                <tbody>
                  {pays.map((p) => (
                    <tr key={p.id}>
                      <td>{fmtDate(p.paidAt)}</td><td>{KIND_LABEL[p.kind]}</td><td>{METHOD_LABEL[p.method]}</td><td className="text-right">{brl(p.amountCents)}</td>
                      <td>{p.status === "confirmed" ? <Badge tone="ok">Confirmado</Badge> : p.status === "pending_review" ? <Badge tone="warn">Em análise</Badge> : <Badge tone="bad">Recusado</Badge>}</td>
                      <td className="text-right">
                        {p.status === "confirmed" && <a href={`/api/pdf/pagamento/${p.id}`} target="_blank" className="inline-flex rounded-lg p-1.5 text-muted hover:bg-canvas" title="Recibo"><Receipt className="size-4" /></a>}
                        {p.receiptFileId && <a href={`/api/arquivo/${p.receiptFileId}`} target="_blank" className="inline-flex rounded-lg p-1.5 text-muted hover:bg-canvas" title="Comprovante enviado"><Paperclip className="size-4" /></a>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
        <div className="space-y-6">
                    {pix && qr && (
            <Card className="p-5">
              <h2 className="text-lg font-semibold">Pagar com Pix</h2>
              <div className="mt-4 flex flex-col items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt="QR Code Pix" className="size-44 rounded-lg border border-line" />
                <p className="text-2xl font-semibold">{brl(due)}</p>
                <div className="w-full"><PixCopy payload={pix} /></div>
                <p className="text-center text-xs text-muted">Pagamento direto para {r.tenantName}. Envie o comprovante depois de pagar.</p>
              </div>
            </Card>
          )}
          <Card className="p-5">
            <h2 className="text-lg font-semibold">Documentos</h2>
            <div className="mt-3 space-y-2">
              {r.contracts && r.status !== "requested" && r.status !== "canceled" && (
                <a href={`/api/pdf/contrato/${r.id}`} target="_blank" className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm hover:bg-canvas"><FileText className="size-5 text-bad" /> Contrato de locação (PDF)</a>
              )}
              <a href={`/api/pdf/comprovante/${r.id}`} target="_blank" className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm hover:bg-canvas"><Receipt className="size-5 text-brand-600" /> Comprovante de reserva (PDF)</a>
            </div>
          </Card>
          <Card className="p-5">
            <h2 className="text-lg font-semibold">Falar com o proprietário</h2>
            <p className="mt-1 text-sm text-muted">{r.tenantName}</p>
            {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass({ className: "mt-4 w-full bg-[#1fa855] hover:bg-[#178a45]" })}><WhatsappIcon className="size-4" /> Conversar no WhatsApp</a> : <p className="mt-2 text-sm text-muted">Contato indisponível.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
