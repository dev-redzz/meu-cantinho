import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Clock, FileText, MapPin, MessageCircle, Search, Users, CheckCircle2, Home } from "lucide-react";
import { requireCustomer } from "@/lib/auth";
import { myReservations } from "@/lib/customer-queries";
import { pixPayload, pixQrDataUrl } from "@/lib/pix";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ReceiptButton } from "@/components/customer/receipt-form";
import { PixCopy } from "@/components/customer/pix-card";
import { PayButtons } from "@/components/payments/pay-buttons";
import { brl, fmtDate, fmtTime, whatsappHref } from "@/lib/utils";
import { unitWord } from "@/lib/pricing";

export const metadata = { title: "Área do cliente" };

export default async function CustomerHome() {
  const user = await requireCustomer();
  const list = await myReservations(user.id);
  const now = Date.now();
  const upcoming = list.filter((r) => ["requested", "awaiting_payment", "confirmed"].includes(r.status) && r.endAt.getTime() > now).sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const next = upcoming[0];
  const due = next ? (next.paid < next.deposit ? next.deposit - next.paid : next.total - next.paid) : 0;
  const pix = next && !next.mpEnabled && next.pixKey && due > 0 && next.status !== "requested" ? pixPayload({ key: next.pixKey, name: next.tenantName, city: next.tenantCity ?? next.city, amountCents: due, txid: next.code }) : null;
  const qr = pix ? await pixQrDataUrl(pix) : null;
  const wa = next ? whatsappHref(next.tenantWhatsapp, `Olá! Sou ${user.name}, da reserva ${next.code}.`) : null;

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Olá, {user.name.split(" ")[0]}!</h1>
          <p className="mt-1 text-muted">Acompanhe suas reservas, faça pagamentos e acesse seus contratos em um só lugar.</p>
        </div>
        <Link href="/espacos" className={buttonClass({})}><Search className="size-4" /> Explorar espaços</Link>
      </div>

      {!next && list.length === 0 ? (
        <Card><EmptyState icon={Home} title="Você ainda não tem reservas" description="Encontre uma chácara, sítio ou salão e solicite sua data em poucos cliques." action={<Link href="/espacos" className={buttonClass({})}>Ver espaços</Link>} /></Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-6">
            {next ? (
              <Card className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold">Próxima reserva</h2>
                  <StatusBadge status={next.status} long />
                </div>
                <div className="mt-4 flex flex-col gap-4 sm:flex-row">
                  <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-xl bg-canvas sm:w-48">
                    {next.cover && <Image src={`/api/img/${next.cover}`} alt={next.spaceName} fill sizes="200px" className="object-cover" unoptimized />}
                  </div>
                  <div className="min-w-0 space-y-1.5 text-sm">
                    <Link href={`/minha-conta/reservas/${next.id}`} className="text-xl font-semibold text-ink hover:text-brand-600">{next.spaceName}</Link>
                    <p className="flex items-center gap-2 text-muted"><MapPin className="size-4" /> {next.city}-{next.state}{next.status === "confirmed" && next.address ? ` · ${next.address}` : ""}</p>
                    <p className="flex items-center gap-2 font-medium"><CalendarDays className="size-4 text-muted" /> {fmtDate(next.startAt, { day: "2-digit", month: "long" })} a {fmtDate(next.endAt, { day: "2-digit", month: "long", year: "numeric" })} ({next.quantity} {unitWord(next.priceKind, next.quantity)})</p>
                    <p className="flex items-center gap-4 text-muted"><span className="flex items-center gap-2"><Clock className="size-4" /> Entrada {fmtTime(next.startAt)} · Saída {fmtTime(next.endAt)}</span><span className="flex items-center gap-1.5"><Users className="size-4" /> {next.guests}</span></p>
                  </div>
                </div>
                <div className="mt-5 grid gap-3 rounded-xl bg-canvas p-4 sm:grid-cols-3">
                  <div><p className="text-xs text-muted">Valor total</p><p className="font-semibold">{brl(next.total)}</p></div>
                  <div className="sm:border-l sm:border-line sm:pl-4"><p className="text-xs text-muted">Pago</p><p className="font-semibold text-ok">{brl(next.paid)}</p>{next.inReview > 0 && <p className="text-xs text-warn">{brl(next.inReview)} em análise</p>}</div>
                  <div className="sm:border-l sm:border-line sm:pl-4"><p className="text-xs text-muted">Saldo restante</p><p className="font-semibold text-warn">{brl(Math.max(0, next.total - next.paid))}</p></div>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  {next.contracts && next.status !== "requested" ? (
                    <a href={`/api/pdf/contrato/${next.id}`} target="_blank" className={buttonClass({ variant: "outline" })}><FileText className="size-4" /> Baixar contrato</a>
                  ) : (
                    <a href={`/api/pdf/comprovante/${next.id}`} target="_blank" className={buttonClass({ variant: "outline" })}><FileText className="size-4" /> Comprovante</a>
                  )}
                  {next.status !== "requested" && due > 0 ? (next.mpEnabled ? <PayButtons card={false} target={{ kind: "reservation", reservationId: next.id, which: next.paid < next.deposit ? "sinal" : "restante" }} amountCents={due} title={`Reserva ${next.code}`} /> : <ReceiptButton reservationId={next.id} suggestedCents={due} label="Enviar comprovante" />) : <span />}
                  <Link href={`/minha-conta/reservas/${next.id}`} className={buttonClass({ variant: "secondary" })}>Ver detalhes</Link>
                </div>
                {next.status === "requested" && <p className="mt-4 rounded-lg bg-brand-50 px-3 py-2 text-sm text-navy-800">Seu pedido foi enviado. O proprietário vai confirmar a disponibilidade e informar como pagar o sinal.</p>}
              </Card>
            ) : (
              <Card className="p-5"><p className="text-sm text-muted">Nenhuma reserva futura. <Link href="/espacos" className="font-medium text-brand-600">Encontre um espaço</Link>.</p></Card>
            )}

            <Card className="p-2">
              <h2 className="px-3 pt-3 pb-2 text-lg font-semibold">Histórico de reservas</h2>
              <div className="overflow-x-auto">
                <table className="table-base min-w-[600px]">
                  <tbody>
                    {list.map((r) => (
                      <tr key={r.id}>
                        <td><Link href={`/minha-conta/reservas/${r.id}`} className="font-medium hover:text-brand-600">{r.spaceName}</Link></td>
                        <td className="whitespace-nowrap">{fmtDate(r.startAt)} – {fmtDate(r.endAt)}</td>
                        <td className="text-right tabular-nums">{brl(r.total)}</td>
                        <td><StatusBadge status={r.status} /></td>
                        <td className="text-right"><a href={`/api/pdf/comprovante/${r.id}`} target="_blank" className={buttonClass({ variant: "secondary", size: "sm" })}><FileText className="size-3.5" /> Recibo</a></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            {pix && qr && (
              <Card className="p-5">
                <h2 className="text-lg font-semibold">Pagamento via Pix</h2>
                <div className="mt-4 flex gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qr} alt="QR Code Pix" className="size-32 rounded-lg border border-line" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-xs text-muted">Pix copia e cola</p>
                    <PixCopy payload={pix} />
                    <p className="text-xs text-muted">Valor</p>
                    <p className="text-xl font-semibold">{brl(due)}</p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted">Pagamento feito direto para {next!.tenantName}. Depois de pagar, envie o comprovante para agilizar a confirmação.</p>
              </Card>
            )}
            {next && (
              <Card className="p-5">
                <h2 className="text-lg font-semibold">Documentos</h2>
                <ul className="mt-3 space-y-2 text-sm">
                  <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-ok" /> Pedido registrado ({next.code})</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className={next.status === "confirmed" ? "size-4 text-ok" : "size-4 text-muted/40"} /> Reserva confirmada</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className={next.paid >= next.total ? "size-4 text-ok" : "size-4 text-muted/40"} /> Pagamento quitado</li>
                </ul>
              </Card>
            )}
            {next && (
              <Card className="p-5">
                <h2 className="text-lg font-semibold">Dúvidas sobre a reserva?</h2>
                <p className="mt-1 text-sm text-muted">Fale direto com {next.tenantName}.</p>
                {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "secondary", className: "mt-4 w-full" })}><MessageCircle className="size-4" /> Conversar no WhatsApp</a>}
              </Card>
            )}
          </div>
        </div>
      )}
    </>
  );
}
