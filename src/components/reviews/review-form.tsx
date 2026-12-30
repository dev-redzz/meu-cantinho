"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { ActionForm, SubmitButton, Textarea } from "@/components/ui/form";
import type { ActionState } from "@/lib/actions";
import { cn } from "@/lib/utils";

const WORDS = ["", "Ruim", "Regular", "Bom", "Muito bom", "Excelente"];

export function ReviewForm({ action }: { action: (s: ActionState, fd: FormData) => Promise<ActionState> }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const shown = hover || rating;
  return (
    <ActionForm action={action} className="space-y-4">
      <div>
        <p className="text-sm font-medium text-ink">Sua nota</p>
        <div className="mt-2 flex items-center gap-3">
          <div className="flex gap-1" role="radiogroup" aria-label="Nota de 1 a 5" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={rating === i}
                aria-label={`${i} ${i === 1 ? "estrela" : "estrelas"}`}
                onMouseEnter={() => setHover(i)}
                onClick={() => setRating(i)}
                className="rounded-md p-0.5 transition hover:scale-110"
              >
                <Star className={cn("size-9", i <= shown ? "text-[#f5a524]" : "text-[#d9dee8]")} fill="currentColor" strokeWidth={0} />
              </button>
            ))}
          </div>
          <span className="text-sm font-medium text-muted">{WORDS[shown]}</span>
        </div>
        <input type="hidden" name="rating" value={rating || ""} />
      </div>
      <Textarea name="comment" rows={4} maxLength={1000} placeholder="Conte como foi: o espaço, a limpeza, o atendimento do proprietário..." />
      <SubmitButton>Publicar avaliação</SubmitButton>
    </ActionForm>
  );
}
