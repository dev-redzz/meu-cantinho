"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BellRing, X } from "lucide-react";
import { joinWaitlistAction, leaveWaitlistAction } from "@/app/extras-actions";
import { FilterDateField } from "./date-field";

const fmt = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" });

export function WaitlistBox({ spaceId, busy, mine, viewer, loginHref }: { spaceId: string; busy: string[]; mine: { id: string; day: string }[]; viewer: "guest" | "customer" | "staff"; loginHref: string }) {
  const [day, setDay] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const busySet = new Set(busy);
  const join = () => {
    if (!day) return toast.error("Escolha a data que você queria.");
    if (!busySet.has(day)) return toast.info("Essa data está livre! Você já pode pedir a reserva.");
    start(async () => {
      const r = await joinWaitlistAction(spaceId, day);
      if (!r.ok) {
        if (r.login) router.push(loginHref);
        else toast.error(r.error);
        return;
      }
      toast.success(r.message);
      router.refresh();
    });
  };
  return (
    <div className="mt-5 rounded-2xl border border-line bg-canvas/50 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><BellRing className="size-[18px]" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">A data que você queria está reservada?</p>
          <p className="text-sm text-muted">Entre na lista de espera. Se a reserva for cancelada, avisamos você na hora.</p>
          {viewer === "staff" ? (
            <p className="mt-3 text-sm text-muted">A lista de espera é para contas de cliente.</p>
          ) : viewer === "guest" ? (
            <Link href={loginHref} className="mt-3 inline-flex h-10 items-center rounded-lg bg-white px-4 text-sm font-semibold text-brand-600 shadow-sm ring-1 ring-line hover:bg-brand-50">Entrar para usar a lista de espera</Link>
          ) : (
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <div className="sm:w-56"><FilterDateField id="waitlist-day" name="waitlistDay" placeholder="Escolher data" onChange={setDay} /></div>
              <button type="button" onClick={join} disabled={pending} className="h-11 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">Avise-me se liberar</button>
            </div>
          )}
          {mine.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {mine.map((w) => (
                <li key={w.id} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm ring-1 ring-line">
                  Na espera: {fmt(w.day)}
                  <button type="button" aria-label="Sair da lista de espera" onClick={() => start(async () => { const r = await leaveWaitlistAction(w.id); if (r.ok) { toast.success(r.message); router.refresh(); } })} className="text-muted hover:text-bad"><X className="size-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
