"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/overlay";
import { ActionForm, Field, Input, SubmitButton } from "@/components/ui/form";
import { uploadReceiptAction } from "@/app/minha-conta/actions";
import { centsToInput } from "@/lib/utils";

export function ReceiptButton({ reservationId, suggestedCents, className, label = "Enviar comprovante de pagamento" }: { reservationId: string; suggestedCents: number; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button className={className} onClick={() => setOpen(true)}><Upload className="size-4" /> {label}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Enviar comprovante">
        <ActionForm action={uploadReceiptAction.bind(null, reservationId)} className="space-y-4" onSuccess={() => setOpen(false)}>
          <Field label="Valor pago (R$)" name="amount"><Input name="amount" inputMode="decimal" defaultValue={suggestedCents > 0 ? centsToInput(suggestedCents) : ""} required /></Field>
          <Field label="Comprovante" name="receipt" hint="Imagem ou PDF, até 8 MB."><input name="receipt" type="file" accept="image/*,application/pdf" required className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-medium file:text-brand-700" /></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><SubmitButton pendingText="Enviando...">Enviar</SubmitButton></div>
        </ActionForm>
      </Modal>
    </>
  );
}
