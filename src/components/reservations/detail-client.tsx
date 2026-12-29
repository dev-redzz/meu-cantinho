"use client";

import { useState } from "react";
import { CalendarClock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/overlay";
import { ActionForm, Field, Input, Select, Textarea, SubmitButton } from "@/components/ui/form";
import { addPaymentAction, updateReservationAction } from "@/app/painel/reservas/actions";
import { centsToInput } from "@/lib/utils";

export function AddPaymentButton({ reservationId, suggestedCents, suggestedKind, today }: { reservationId: string; suggestedCents: number; suggestedKind: string; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" /> Registrar pagamento</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Registrar pagamento">
        <ActionForm action={addPaymentAction.bind(null, reservationId)} className="space-y-4" onSuccess={() => setOpen(false)}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Valor (R$)" name="amount"><Input name="amount" inputMode="decimal" defaultValue={suggestedCents > 0 ? centsToInput(suggestedCents) : ""} required /></Field>
            <Field label="Data" name="paidAt"><Input name="paidAt" type="date" defaultValue={today} required /></Field>
            <Field label="Forma" name="method">
              <Select name="method" defaultValue="pix">
                <option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="cartao">Cartão</option><option value="transferencia">Transferência</option><option value="outro">Outro</option>
              </Select>
            </Field>
            <Field label="Referente a" name="kind">
              <Select name="kind" defaultValue={suggestedKind}>
                <option value="sinal">Sinal</option><option value="restante">Restante</option><option value="integral">Valor integral</option><option value="outro">Outro</option>
              </Select>
            </Field>
          </div>
          <Field label="Observação" name="notes"><Input name="notes" /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <SubmitButton>Registrar</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}

export function EditReservationButton({ id, values }: { id: string; values: { startDate: string; startTime: string; endDate: string; endTime: string; guests: number; notes: string } }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}><CalendarClock className="size-4" /> Alterar período</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Alterar reserva">
        <ActionForm action={updateReservationAction.bind(null, id)} className="space-y-4" onSuccess={() => setOpen(false)}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Entrada" name="startDate"><Input name="startDate" type="date" defaultValue={values.startDate} /></Field>
            <Field label="Horário" name="startTime"><Input name="startTime" type="time" defaultValue={values.startTime} /></Field>
            <Field label="Saída" name="endDate"><Input name="endDate" type="date" defaultValue={values.endDate} /></Field>
            <Field label="Horário" name="endTime"><Input name="endTime" type="time" defaultValue={values.endTime} /></Field>
          </div>
          <Field label="Pessoas" name="guests"><Input name="guests" type="number" min={1} defaultValue={values.guests} /></Field>
          <Field label="Observações" name="notes"><Textarea name="notes" rows={3} defaultValue={values.notes} /></Field>
          <p className="text-xs text-muted">O valor é recalculado com o mesmo preço unitário.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <SubmitButton>Salvar</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
