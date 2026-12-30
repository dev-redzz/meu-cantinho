import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { Check, CheckCheck, Clock, Download, FileText, MessageCircle, Receipt, Trash2, X, XCircle, AlertTriangle, Paperclip } from "lucide-react";
import { db } from "@/db";
import { reservations, spaces, customers, payments, reservationEvents, users } from "@/db/schema";
import { requireTenant, can } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { AddPaymentButton, EditReservationButton } from "@/components/reservations/detail-client";
import { WhatsappMenu } from "@/components/ui/whatsapp-menu";
import { ownerToCustomer } from "@/lib/wa-messages";
import { changeStatusAction, reviewPaymentAction, deletePaymentAction, dismissCancelRequestAction } from "../actions";
import { brl, fmtDate, fmtDateTime, localDateISO, METHOD_LABEL, KIND_LABEL, PRICE_KIND_LABEL, fmtTime } from "@/lib/utils";
import { unitWord } from "@/lib/pricing";

export const metadata = { title: "Reserva" };

export default async function ReservationDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ criada?: string }> }) {
  const ctx = await requireTenant("reservas");
  const { id } = await params;
  const { criada } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [row] = await db
    .select({ r: reservations, space: spaces, customer: customers })
    .from(reservations)
    .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .where(and(eq(reservations.id, id), eq(reservations.tenantId, ctx.tenant.id)))
    .limit(1);
  if (!row) notFound();
  const { r, space, customer } = row;
  const [pays, events] = await Promise.all([
    db.select().from(payments).where(eq(payments.reservationId, id)).orderBy(desc(payments.paidAt)),
    db.select({ e: reservationEvents, user: users.name }).from(reservationEvents).leftJoin(users, eq(users.id, reservationEvents.userId)).where(eq(reservationEvents.reservationId, id)).orderBy(asc(reservationEvents.createdAt)),
  ]);
  const paid = pays.filter((p) => p.status === "confirmed").reduce((a, p) => a + p.amountCents, 0);
  const remaining = Math.max(0, r.totalCents - paid);
  const finance = can(ctx, "financeiro");
  const open = r.status !== "canceled" && r.status !== "completed";
  const waOptions = ownerToCustomer({
    code: r.code, status: r.status, startAt: r.startAt, endAt: r.endAt, totalCents: r.totalCents, depositCents: r.depositCents, paidCents: paid,
    spaceName: space.name, address: space.address, city: `${space.city}-${space.state}`, customerName: customer.name, customerPhone: customer.phone,
    pixKey: ctx.tenant.pixKey, businessName: ctx.tenant.name, appUrl: process.env.APP_URL ?? "", reservationId: r.id,
  });

  const statusBtn = (next: Parameters<typeof changeStatusAction>[1], label: string, icon: React.ReactNode, title: string, description: string, variant: "primary" | "secondary" | "danger" = "secondary", withReason = false) => (
    <ConfirmAction
      action={changeStatusAction.bind(null, r.id, next)}
      size="md"
      variant={variant === "danger" ? "danger-ghost" : variant}
      confirmVariant={variant === "danger" ? "danger" : "primary"}
      icon={icon}
      label={label}
      title={title}
      description={description}
      confirmLabel={label}
      withReason={withReason}
    />
  );

  return (
    <>
      <PageHeader
        title={`Reserva ${r.code}`}
        description={<span className="inline-flex flex-wrap items-center gap-2"><StatusBadge status={r.status} long /> {r.source === "site" ? "Pedido pelo site" : "Registrada no painel"} · criada em {fmtDateTime(r.createdAt)}</span>}
        crumbs={[{ label: "Início", href: "/painel" }, { label: "Calendário e reservas", href: "/painel/reservas" }, { label: r.code }]}
        actions={
          <>
            {r.status === "requested" && statusBtn("awaiting_payment", "Aprovar e pedir sinal", <Clock className="size-4" />, "Aprovar e aguardar pagamento?", `O cliente será avisado para pagar o sinal de ${brl(r.depositCents)}.`, "secondary")}
            {(r.status === "requested" || r.status === "awaiting_payment") && statusBtn("confirmed", "Confirmar reserva", <Check className="size-4" />, "Confirmar esta reserva?", "A data fica garantida para o cliente, que recebe a confirmação.", "primary")}
            {r.status === "confirmed" && statusBtn("completed", "Marcar como concluída", <CheckCheck className="size-4" />, "Concluir a reserva?", "Use depois que o cliente utilizou o espaço.", "primary")}
            {open && statusBtn("canceled", "Cancelar", <XCircle className="size-4" />, "Cancelar esta reserva?", "A data volta a ficar disponível e o cliente é avisado. Devoluções de valores devem ser feitas por você, conforme sua política.", "danger", true)}
          </>
        }
      />
      {criada && <p className="mb-6 rounded-xl bg-ok-bg px-4 py-3 text-sm text-ok">Reserva registrada.</p>}
      {r.cancelRequested && open && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-bad/20 bg-bad-bg px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-sm text-bad"><AlertTriangle className="mt-0.5 size-4 shrink-0" /> O cliente pediu o cancelamento{r.cancelReason ? `: “${r.cancelReason}”` : "."}</p>
          <div className="flex gap-2">
            <ConfirmAction action={dismissCancelRequestAction.bind(null, r.id)} label="Manter reserva" title="Recusar o pedido de cancelamento?" description="A reserva continua ativa e o cliente é avisado." confirmLabel="Manter reserva" confirmVariant="primary" />
            {statusBtn("canceled", "Aceitar cancelamento", <X className="size-4" />, "Aceitar o cancelamento?", "A reserva é cancelada e a data liberada.", "danger", true)}
          </div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm text-muted">Espaço</p>
                <Link href={`/painel/espacos/${space.id}`} className="text-lg font-semibold hover:text-brand-600">{space.name}</Link>
                <p className="text-sm text-muted">{space.city}-{space.state}</p>
              </div>
              {open && <EditReservationButton id={r.id} values={{ startDate: localDateISO(r.startAt), startTime: fmtTime(r.startAt), endDate: localDateISO(r.endAt), endTime: fmtTime(r.endAt), guests: r.guests, notes: r.notes ?? "" }} />}
            </div>
            <dl className="mt-5 grid gap-4 sm:grid-cols-3">
              <Info k="Entrada" v={fmtDateTime(r.startAt)} />
              <Info k="Saída" v={fmtDateTime(r.endAt)} />
              <Info k="Pessoas" v={String(r.guests)} />
              <Info k="Preço" v={`${r.priceLabel} · ${brl(r.unitPriceCents)} / ${PRICE_KIND_LABEL[r.priceKind]}`} />
              <Info k="Duração" v={`${r.quantity} ${unitWord(r.priceKind, r.quantity)}`} />
              <Info k="Evento" v={r.eventType ?? "—"} />
            </dl>
            {r.fees.length > 0 && (
              <div className="mt-4 rounded-xl bg-canvas px-4 py-3 text-sm">
                <p className="mb-1.5 text-xs font-semibold text-muted">Composição do total</p>
                <ul className="space-y-1">
                  <li className="flex justify-between"><span>{r.priceLabel}</span><span>{brl(r.totalCents - r.feesCents)}</span></li>
                  {r.fees.map((f, i) => (
                    <li key={i} className="flex justify-between gap-3"><span>{f.label}{f.refundable && <span className="text-ok"> · caução, devolver após o evento</span>}</span><span>{brl(f.amountCents)}</span></li>
                  ))}
                </ul>
              </div>
            )}
            {r.notes && <p className="mt-4 rounded-lg bg-canvas px-3 py-2 text-sm text-ink">{r.notes}</p>}
          </Card>

          {finance && (
            <Card className="pb-2">
              <CardHeader title="Pagamentos" description={`Sinal previsto: ${brl(r.depositCents)}`} action={open && <AddPaymentButton reservationId={r.id} suggestedCents={paid < r.depositCents ? r.depositCents - paid : remaining} suggestedKind={paid === 0 ? "sinal" : "restante"} today={localDateISO()} />} />
              <div className="mt-4 grid grid-cols-3 gap-3 px-5">
                <Mini k="Total" v={brl(r.totalCents)} />
                <Mini k="Recebido" v={brl(paid)} tone="ok" />
                <Mini k="Restante" v={brl(remaining)} tone={remaining > 0 ? "warn" : undefined} />
              </div>
              <div className="mt-4 overflow-x-auto px-2">
                {pays.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-muted">Nenhum pagamento registrado.</p>
                ) : (
                  <table className="table-base">
                    <thead><tr><th>Data</th><th>Referente</th><th>Forma</th><th className="text-right">Valor</th><th>Situação</th><th /></tr></thead>
                    <tbody>
                      {pays.map((p) => (
                        <tr key={p.id}>
                          <td>{fmtDate(p.paidAt)}</td>
                          <td>{KIND_LABEL[p.kind]}</td>
                          <td>{METHOD_LABEL[p.method]}</td>
                          <td className="text-right tabular-nums">{brl(p.amountCents)}</td>
                          <td>{p.status === "confirmed" ? <Badge tone="ok">Confirmado</Badge> : p.status === "pending_review" ? <Badge tone="warn">Comprovante enviado</Badge> : <Badge tone="bad">Recusado</Badge>}</td>
                          <td>
                            <div className="flex justify-end gap-1">
                              {p.receiptFileId && <a href={`/api/arquivo/${p.receiptFileId}`} target="_blank" className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink" title="Ver comprovante enviado"><Paperclip className="size-4" /></a>}
                              {p.status === "confirmed" && <a href={`/api/pdf/pagamento/${p.id}`} target="_blank" className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink" title="Recibo em PDF"><Receipt className="size-4" /></a>}
                              {p.status === "pending_review" && (
                                <>
                                  <ConfirmAction action={reviewPaymentAction.bind(null, p.id, true)} variant="outline" label="Aprovar" title="Aprovar comprovante?" description={`Confirme que ${brl(p.amountCents)} entrou na sua conta.`} confirmLabel="Aprovar" confirmVariant="primary" />
                                  <ConfirmAction action={reviewPaymentAction.bind(null, p.id, false)} variant="ghost" label="Recusar" title="Recusar comprovante?" description="O cliente será avisado para enviar outro." confirmLabel="Recusar" />
                                </>
                              )}
                              <ConfirmAction action={deletePaymentAction.bind(null, p.id)} variant="ghost" icon={<Trash2 className="size-4" />} label="" title="Excluir pagamento?" description="O registro e o comprovante anexado serão apagados. Isso não pode ser desfeito." confirmLabel="Excluir" />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </Card>
          )}

          <Card className="p-5">
            <h2 className="mb-4 text-[17px] font-semibold">Histórico</h2>
            <ol className="relative space-y-4 border-l border-line pl-5">
              {events.map(({ e, user }) => (
                <li key={e.id} className="relative">
                  <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-white bg-brand-500" />
                  <p className="text-sm text-ink">{e.description}</p>
                  <p className="text-xs text-muted">{fmtDateTime(e.createdAt)}{user ? ` · ${user}` : ""}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <p className="text-sm text-muted">Cliente</p>
            <Link href={`/painel/clientes/${customer.id}`} className="text-lg font-semibold hover:text-brand-600">{customer.name}</Link>
            <dl className="mt-3 space-y-1.5 text-sm">
              {customer.phone && <div className="flex justify-between"><dt className="text-muted">Telefone</dt><dd>{customer.phone}</dd></div>}
              {customer.email && <div className="flex justify-between gap-3"><dt className="text-muted">E-mail</dt><dd className="truncate">{customer.email}</dd></div>}
              {customer.document && <div className="flex justify-between"><dt className="text-muted">CPF</dt><dd>{customer.document}</dd></div>}
            </dl>
            {waOptions.length > 0 ? <WhatsappMenu options={waOptions} className="mt-4" /> : <p className="mt-4 text-sm text-muted">Cadastre o telefone do cliente para enviar mensagens pelo WhatsApp.</p>}
          </Card>
          <Card className="scroll-mt-24 p-5" id="documentos">
            <h2 className="text-[17px] font-semibold">Documentos</h2>
            <div className="mt-4 space-y-2">
              {ctx.features.contracts ? (
                <a href={`/api/pdf/contrato/${r.id}`} target="_blank" className="flex items-center justify-between rounded-xl border border-line px-4 py-3 hover:bg-canvas">
                  <span className="flex items-center gap-3"><FileText className="size-5 text-bad" /><span><span className="block text-sm font-medium">Contrato de locação</span><span className="block text-xs text-muted">PDF pronto para imprimir e assinar</span></span></span>
                  <Download className="size-4 text-muted" />
                </a>
              ) : (
                <Link href="/painel/assinatura?recurso=contracts" className="block rounded-xl border border-dashed border-line px-4 py-3 text-sm text-muted hover:bg-canvas">Contratos em PDF estão disponíveis no plano Profissional.</Link>
              )}
              <a href={`/api/pdf/comprovante/${r.id}`} target="_blank" className="flex items-center justify-between rounded-xl border border-line px-4 py-3 hover:bg-canvas">
                <span className="flex items-center gap-3"><Receipt className="size-5 text-brand-600" /><span><span className="block text-sm font-medium">Comprovante de reserva</span><span className="block text-xs text-muted">Resumo com valores e pagamentos</span></span></span>
                <Download className="size-4 text-muted" />
              </a>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return <div><dt className="text-[13px] text-muted">{k}</dt><dd className="mt-0.5 text-sm font-medium text-ink">{v}</dd></div>;
}
function Mini({ k, v, tone }: { k: string; v: string; tone?: "ok" | "warn" }) {
  return (
    <div className="rounded-xl bg-canvas px-3 py-2.5">
      <p className="text-xs text-muted">{k}</p>
      <p className={`mt-0.5 font-semibold tabular-nums ${tone === "ok" ? "text-ok" : tone === "warn" ? "text-warn" : "text-ink"}`}>{v}</p>
    </div>
  );
}
