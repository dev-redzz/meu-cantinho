"use client";

import { useState } from "react";
import { Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/overlay";
import { ActionForm, Field, Input, Select, SubmitButton } from "@/components/ui/form";
import { addExpenseAction } from "@/app/painel/financeiro/actions";

const CATS = ["Limpeza", "Manutenção", "Piscina", "Energia", "Água", "Internet", "Funcionários", "Impostos e taxas", "Marketing", "Outros"];

export function ExpenseButton({ spaces, today }: { spaces: { id: string; name: string }[]; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}><Minus className="size-4" /> Nova despesa</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Registrar despesa">
        <ActionForm action={addExpenseAction} className="space-y-4" onSuccess={() => setOpen(false)}>
          <Field label="Descrição" name="description"><Input name="description" placeholder="Ex.: Limpeza pós-evento" required /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Categoria" name="category">
              <Select name="category" defaultValue="Limpeza">{CATS.map((c) => <option key={c}>{c}</option>)}</Select>
            </Field>
            <Field label="Valor (R$)" name="amount"><Input name="amount" inputMode="decimal" required /></Field>
            <Field label="Data" name="date"><Input name="date" type="date" defaultValue={today} required /></Field>
            <Field label="Espaço" name="spaceId">
              <Select name="spaceId" defaultValue=""><option value="">Geral</option>{spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <SubmitButton>Registrar</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
