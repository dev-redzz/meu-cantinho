"use client";

import { useState } from "react";
import { MessageSquareReply } from "lucide-react";
import { ActionForm, SubmitButton, Textarea } from "@/components/ui/form";
import { replyReviewAction } from "@/app/review-actions";
import { Stars } from "./stars";

type R = { id: string; author: string; rating: number; comment: string; reply: string | null; createdAt: string };

export function OwnerReviews({ reviews }: { reviews: R[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!reviews.length) return <p className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-muted">Ainda não há avaliações. Depois do evento, o cliente recebe um convite para avaliar.</p>;
  return (
    <ul className="space-y-3">
      {reviews.map((r) => (
        <li key={r.id} className="rounded-xl border border-line p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-ink">{r.author}</span>
            <span className="text-xs text-muted">{new Date(r.createdAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span>
          </div>
          <Stars value={r.rating} className="mt-1" />
          {r.comment && <p className="mt-2 text-sm text-ink">{r.comment}</p>}
          {r.reply && open !== r.id && (
            <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-sm text-muted"><b className="text-ink">Sua resposta:</b> {r.reply}</p>
          )}
          {open === r.id ? (
            <ActionForm action={replyReviewAction.bind(null, r.id)} onSuccess={() => setOpen(null)} className="mt-3 space-y-2">
              <Textarea name="reply" rows={3} maxLength={1000} defaultValue={r.reply ?? ""} placeholder="Agradeça e comente. A resposta aparece no anúncio." />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(null)} className="px-3 text-sm text-muted hover:text-ink">Cancelar</button>
                <SubmitButton size="sm">Publicar resposta</SubmitButton>
              </div>
            </ActionForm>
          ) : (
            <button type="button" onClick={() => setOpen(r.id)} className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700">
              <MessageSquareReply className="size-4" /> {r.reply ? "Editar resposta" : "Responder"}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
