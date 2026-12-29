"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { CheckCircle2, Clock, CreditCard, Loader2, QrCode, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/overlay";
import { PixCopy } from "@/components/customer/pix-card";
import { payReservationAction, paySubscriptionAction, type PayResult } from "@/app/pagamento-actions";
import type { ChargeView } from "@/lib/charges";
import { brl, cn } from "@/lib/utils";

type Target = { kind: "reservation"; reservationId: string; which: "sinal" | "restante" } | { kind: "subscription" };

function run(t: Target, method: "pix" | "checkout"): Promise<PayResult> {
  return t.kind === "reservation" ? payReservationAction(t.reservationId, t.which, method) : paySubscriptionAction(method);
}

export function PayButtons({ target, amountCents, title, card = true, className, stacked }: { target: Target; amountCents: number; title: string; card?: boolean; className?: string; stacked?: boolean }) {
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<"pix" | "checkout" | null>(null);
  const [charge, setCharge] = useState<ChargeView | null>(null);

  const go = (method: "pix" | "checkout") => {
    setBusy(method);
    start(async () => {
      const res = await run(target, method);
      setBusy(null);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (method === "checkout") {
        if (res.charge.checkoutUrl) window.location.href = res.charge.checkoutUrl;
        else toast.error("Não foi possível abrir o pagamento com cartão.");
        return;
      }
      setCharge(res.charge);
    });
  };

  return (
    <>
      <div className={cn("grid gap-2", card && !stacked && "sm:grid-cols-2", className)}>
        <Button onClick={() => go("pix")} disabled={pending} className="bg-[#00a868] shadow-none hover:bg-[#008f58]">
          {busy === "pix" ? <Loader2 className="size-4 animate-spin" /> : <QrCode className="size-4" />} {target.kind === "subscription" ? "Pagar assinatura" : `Pagar ${brl(amountCents)} com Pix`}
        </Button>
        {card && (
          <Button variant="secondary" onClick={() => go("checkout")} disabled={pending}>
            {busy === "checkout" ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />} Cartão ou boleto
          </Button>
        )}
      </div>
      <PixModal charge={charge} title={title} onClose={() => setCharge(null)} />
    </>
  );
}

function PixModal({ charge, title, onClose }: { charge: ChargeView | null; title: string; onClose: () => void }) {
  const router = useRouter();
  const [status, setStatus] = useState("pending");
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (!charge) return;
    setStatus(charge.status);
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (stop) return;
      try {
        const r = await fetch(`/api/pagamentos/${charge.id}`, { cache: "no-store" });
        const j = (await r.json()) as { status?: string };
        if (j.status) setStatus(j.status);
        if (j.status && j.status !== "pending") return;
      } catch {
        /* tenta de novo */
      }
      if (!stop) timer = setTimeout(tick, 4000);
    };
    timer = setTimeout(tick, 4000);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [charge]);

  useEffect(() => {
    if (!charge?.expiresAt) return;
    const update = () => setLeft(Math.max(0, Math.floor((new Date(charge.expiresAt!).getTime() - Date.now()) / 1000)));
    update();
    const i = setInterval(update, 1000);
    return () => clearInterval(i);
  }, [charge]);

  useEffect(() => {
    if (status !== "approved") return;
    toast.success("Pagamento confirmado!");
    const t = setTimeout(() => router.refresh(), 1200);
    return () => clearTimeout(t);
  }, [status, router]);

  return (
    <Modal open={Boolean(charge)} onClose={onClose} title={title} size="max-w-md">
      {charge && (
        <div className="text-center">
          {status === "approved" ? (
            <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-8">
              <CheckCircle2 className="mx-auto size-16 text-ok" />
              <p className="mt-4 text-lg font-semibold">Pagamento confirmado</p>
              <p className="mt-1 text-sm text-muted">{brl(charge.amountCents)} recebidos. Já atualizamos tudo para você.</p>
              <Button className="mt-6" onClick={onClose}>Fechar</Button>
            </motion.div>
          ) : status === "pending" ? (
            <>
              <p className="text-3xl font-semibold tracking-tight">{brl(charge.amountCents)}</p>
              <p className="mt-1 text-sm text-muted">Abra o app do seu banco, escolha Pix e leia o QR Code</p>
              {charge.qrBase64 ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`data:image/png;base64,${charge.qrBase64}`} alt="QR Code Pix" className="mx-auto mt-5 size-56 rounded-xl border border-line p-2" />
              ) : (
                <div className="mx-auto mt-5 grid size-56 place-items-center rounded-xl border border-line text-muted"><QrCode className="size-10" /></div>
              )}
              {charge.qrCode && (
                <div className="mt-4 text-left">
                  <p className="mb-1.5 text-xs text-muted">Ou use o Pix copia e cola</p>
                  <PixCopy payload={charge.qrCode} />
                </div>
              )}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg bg-canvas px-3 py-2.5 text-sm text-muted">
                <span className="flex items-center gap-2"><Loader2 className="size-4 animate-spin text-brand-600" /> Aguardando o pagamento</span>
                {left > 0 && <span className="flex items-center gap-1 text-xs"><Clock className="size-3.5" /> expira em {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>}
              </div>
              <p className="mt-3 text-xs text-muted">A confirmação é automática. Pode manter esta janela aberta.</p>
            </>
          ) : (
            <div className="py-8">
              <XCircle className="mx-auto size-14 text-bad" />
              <p className="mt-4 font-semibold">{status === "expired" ? "Este QR Code expirou" : "Pagamento não aprovado"}</p>
              <p className="mt-1 text-sm text-muted">Feche e gere um novo código para tentar de novo.</p>
              <Button className="mt-6" variant="secondary" onClick={onClose}>Fechar</Button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
