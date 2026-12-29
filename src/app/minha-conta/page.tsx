import Image from "next/image";
import Link from "next/link";
import { CalendarDays, ChevronRight, Clock, FileText, Home, MapPin, Receipt, Search, Users, Wallet, CalendarCheck } from "lucide-react";
import { requireCustomer } from "@/lib/auth";
import { myReservations } from "@/lib/customer-queries";
import { pixPayload, pixQrDataUrl } from "@/lib/pix";
import { customerToOwner } from "@/lib/wa-messages";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { WhatsappIcon } from "@/components/ui/whatsapp-menu";
import { ReceiptButton } from "@/components/customer/receipt-form";
import { PixCopy } from "@/components/customer/pix-card";
import { ReservationProgress } from "@/components/customer/progress";
import { PayButtons } from "@/components/payments/pay-buttons";
import { brl, fmtDate, fmtTime } from "@/lib/utils";
import { unitWord } from "@/lib/pricing";

export const metadata = { title: "Área do cliente" };

export default async function CustomerHome() {
  const user = await requireCustomer();
  const list = await myReservations(user.id);
  const now = Date.now();
  const active = list.filter((r) => ["requested", "awaiting_payment", "confirmed"].includes(r.status) && r.endAt.getTime() > now).sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const next = active[0];
  const due = next ? (next.paid < next.deposit ? next.deposit - next.paid : next.total - next.paid) : 0;
  const canPay = Boolean(next && next.status !== "requested" && due > 0);
  const pix = next && canPay && !next.mpEnabled && next.pixKey ? pixPayload({ key: next.pixKey, name: next.tenantName, city: next.tenantCity ?? next.city, amountCents: due, txid: next.code }) : null;
  const qr = pix ? await pixQrDataUrl(pix) : null;
  const wa = next ? customerToOwner({ ownerPhone: next.tenantWhatsapp, customerName: user.name, code: next.code, spaceName: next.spaceName, startAt: next.startAt, endAt: next.endAt }) : null;
  const daysTo = next ? Math.max(0, Math.ceil((next.startAt.getTime() - now) / 86400_000)) : 0;
  const totalPaid = list.reduce((a, r) => a + r.paid, 0);
  const first = user.name.split(" ")[0];

  return (
    <>
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-900 via-navy-800 to-brand-600 px-6 py-8 text-white sm:px-10">
        <svg aria-hidden viewBox="0 0 400 300" className="pointer-events-none absolute -right-10 -bottom-16 w-[380px] text-white/[0.07]" fill="none">
          <path d="M40 180 L200 60 L360 180" stroke="currentColor" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M20 250 C 120 320 300 300 390 200" stroke="currentColor" strokeWidth="22" strokeLinecap="round" />
        </svg>
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Olá, {first}!</h1>
            <p className="mt-2 max-w-xl text-white/80">
              {next
                ? daysTo === 0
                  ? `Sua reserva em ${next.spaceName} começa hoje. Aproveite!`
                  : `Faltam ${daysTo} ${daysTo === 1 ? "dia" : "dias"} para a sua reserva em ${next.spaceName}.`
                : "Acompanhe suas reservas, pagamentos e contratos em um só lugar."}
            </p>
          </div>
          <Link href="/espacos" className="inline-flex h-11 items-center gap-2 self-start rounded-xl bg-white px-5 text-sm font-semibold text-navy-900 transition hover:bg-brand-50 lg:self-auto">
            <Search className="size-4" /> Explorar espaços
          </Link>
        </div>
        <div className="relative mt-8 grid grid-cols-3 gap-2 sm:gap-3">
          <Stat icon={CalendarCheck} label="Reservas ativas" value={String(active.length)} />
          <Stat icon={CalendarDays} label="Próxima entrada" value={next ? fmtDate(next.startAt, { day: "2-digit", month: "short" }) : "—"} />
          <Stat icon={Wallet} label="Total já pago" value={brl(totalPaid)} />
        </div>
      </section>

      {list.length === 0 ? (
        <Card className="mt-6"><EmptyState icon={Home} title="Você ainda não tem reservas" description="Encontre uma chácara, sítio ou salão e solicite sua data em poucos cliques." action={<Link href="/espacos" className={buttonClass({})}>Ver espaços</Link>} /></Card>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.55fr_1fr]">
          <div className="min-w-0 space-y-6">
            {next ? (
              <Card className="overflow-hidden">
                <div className="relative aspect-[16/7] bg-canvas">
                  {next.cover && <Image src={`/api/img/${next.cover}`} alt={next.spaceName} fill sizes="(min-width:1024px) 60vw, 100vw" className="object-cover" unoptimized />}
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950/75 via-navy-950/10 to-transparent" />
                  <span className="absolute top-4 left-4 rounded-full bg-white px-3 py-1 text-xs font-semibold text-navy-900">Próxima reserva</span>
                  <div className="absolute right-5 bottom-4 left-5 text-white">
                    <Link href={`/minha-conta/reservas/${next.id}`} className="font-display text-2xl font-semibold hover:underline">{next.spaceName}</Link>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-white/85"><MapPin className="size-4" /> {next.city}-{next.state}{next.status === "confirmed" && next.address ? ` · ${next.address}` : ""}</p>
                  </div>
                </div>
                <div className="p-5">
                  <div className="grid gap-3 text-sm sm:grid-cols-3">
                    <Info icon={CalendarDays} label="Período" value={`${fmtDate(next.startAt, { day: "2-digit", month: "short" })} – ${fmtDate(next.endAt, { day: "2-digit", month: "short" })}`} sub={`${next.quantity} ${unitWord(next.priceKind, next.quantity)}`} />
                    <Info icon={Clock} label="Horários" value={`${fmtTime(next.startAt)} às ${fmtTime(next.endAt)}`} sub="Entrada e saída" />
                    <Info icon={Users} label="Pessoas" value={String(next.guests)} sub={next.code} />
                  </div>
                  <div className="mt-6"><ReservationProgress status={next.status} paid={next.paid} deposit={next.deposit} /></div>
                  <div className="mt-6 grid grid-cols-3 divide-x divide-line rounded-xl bg-canvas py-3 text-center">
                    <div><p className="text-xs text-muted">Total</p><p className="font-semibold tabular-nums">{brl(next.total)}</p></div>
                    <div><p className="text-xs text-muted">Pago</p><p className="font-semibold text-ok tabular-nums">{brl(next.paid)}</p>{next.inReview > 0 && <p className="text-[11px] text-warn">{brl(next.inReview)} em análise</p>}</div>
                    <div><p className="text-xs text-muted">Falta</p><p className="font-semibold text-warn tabular-nums">{brl(Math.max(0, next.total - next.paid))}</p></div>
                  </div>
                  {next.status === "requested" && <p className="mt-4 rounded-xl bg-brand-50 px-4 py-3 text-sm text-navy-800">Pedido enviado. O proprietário vai confirmar a disponibilidade e liberar o pagamento do sinal.</p>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link href={`/minha-conta/reservas/${next.id}`} className={buttonClass({ variant: "secondary" })}>Ver detalhes <ChevronRight className="size-4" /></Link>
                    {next.contracts && next.status !== "requested" && <a href={`/api/pdf/contrato/${next.id}`} target="_blank" className={buttonClass({ variant: "ghost" })}><FileText className="size-4" /> Contrato</a>}
                    <a href={`/api/pdf/comprovante/${next.id}`} target="_blank" className={buttonClass({ variant: "ghost" })}><Receipt className="size-4" /> Comprovante</a>
                  </div>
                </div>
              </Card>
            ) : (
              <Card className="p-6 text-center">
                <p className="font-semibold">Nenhuma reserva futura</p>
                <p className="mt-1 text-sm text-muted">Que tal planejar o próximo encontro?</p>
                <Link href="/espacos" className={buttonClass({ className: "mt-4" })}>Encontrar um espaço</Link>
              </Card>
            )}

            <Card className="p-2">
              <div className="flex items-center justify-between px-3 pt-3 pb-1">
                <h2 className="text-lg font-semibold">Suas reservas</h2>
                <Link href="/minha-conta/reservas" className="text-sm font-medium text-brand-600 hover:text-brand-700">Ver todas</Link>
              </div>
              <ul className="divide-y divide-line">
                {list.slice(0, 5).map((r) => (
                  <li key={r.id}>
                    <Link href={`/minha-conta/reservas/${r.id}`} className="flex items-center gap-4 rounded-xl px-3 py-3 transition hover:bg-canvas">
                      <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-canvas">{r.cover && <Image src={`/api/img/${r.cover}`} alt="" fill sizes="64px" className="object-cover" unoptimized />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink">{r.spaceName}</span>
                        <span className="block text-sm text-muted">{fmtDate(r.startAt)} – {fmtDate(r.endAt)}</span>
                      </span>
                      <span className="hidden text-right sm:block">
                        <span className="block text-sm font-semibold tabular-nums">{brl(r.total)}</span>
                        <StatusBadge status={r.status} />
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <div className="min-w-0 space-y-6">
            {next && canPay && next.mpEnabled && (
              <Card className="p-5">
                <h2 className="text-lg font-semibold">{next.paid < next.deposit ? "Pague o sinal" : "Quite o saldo"}</h2>
                <p className="mt-1 text-sm text-muted">{next.paid < next.deposit ? "Garanta sua data. A confirmação chega na hora." : "Deixe tudo pago antes do dia."}</p>
                <PayButtons className="mt-4" stacked target={{ kind: "reservation", reservationId: next.id, which: next.paid < next.deposit ? "sinal" : "restante" }} amountCents={due} title={`Reserva ${next.code}`} />
                <p className="mt-3 text-center text-xs text-muted">Pagamento processado pelo Mercado Pago</p>
              </Card>
            )}
            {pix && qr && next && (
              <Card className="p-5">
                <h2 className="text-lg font-semibold">Pagamento via Pix</h2>
                <div className="mt-4 flex gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qr} alt="QR Code Pix" className="size-32 rounded-lg border border-line" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-xs text-muted">Valor</p>
                    <p className="text-2xl font-semibold">{brl(due)}</p>
                    <PixCopy payload={pix} />
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted">Pagamento direto para {next.tenantName}. Depois de pagar, envie o comprovante.</p>
                <ReceiptButton className="mt-3 w-full" reservationId={next.id} suggestedCents={due} label="Enviar comprovante" />
              </Card>
            )}
            {next && (
              <Card className="p-5">
                <h2 className="text-lg font-semibold">Fale com o proprietário</h2>
                <p className="mt-1 text-sm text-muted">{next.tenantName}</p>
                {wa ? (
                  <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass({ className: "mt-4 w-full bg-[#1fa855] shadow-none hover:bg-[#178a45]" })}><WhatsappIcon className="size-4" /> Conversar no WhatsApp</a>
                ) : (
                  <p className="mt-3 text-sm text-muted">O proprietário não informou WhatsApp.</p>
                )}
              </Card>
            )}
            <Card className="p-5">
              <h2 className="text-lg font-semibold">Atalhos</h2>
              <div className="mt-3 grid gap-2">
                {[
                  ["/minha-conta/pagamentos", Wallet, "Pagamentos e recibos"],
                  ["/minha-conta/contratos", FileText, "Contratos"],
                  ["/minha-conta/dados", Users, "Meus dados"],
                ].map(([href, Icon, label]) => {
                  const I = Icon as typeof Wallet;
                  return (
                    <Link key={href as string} href={href as string} className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm font-medium transition hover:border-brand-200 hover:bg-brand-50/50">
                      <I className="size-4 text-brand-600" /> {label as string} <ChevronRight className="ml-auto size-4 text-muted" />
                    </Link>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof Wallet; label: string; value: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-white/10 px-3 py-3 backdrop-blur-sm sm:flex-row sm:items-center sm:gap-3 sm:px-4">
      <span className="grid size-9 place-items-center rounded-xl bg-white/15 sm:size-10"><Icon className="size-4.5 sm:size-5" /></span>
      <span className="min-w-0">
        <span className="block text-[11px] text-white/70 sm:text-xs">{label}</span>
        <span className="block truncate text-sm font-semibold tabular-nums sm:text-lg">{value}</span>
      </span>
    </div>
  );
}

function Info({ icon: Icon, label, value, sub }: { icon: typeof Wallet; label: string; value: string; sub: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line px-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-brand-600" />
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className="truncate font-medium">{value}</p>
        <p className="truncate text-xs text-muted">{sub}</p>
      </div>
    </div>
  );
}
