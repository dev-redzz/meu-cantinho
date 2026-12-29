"use client";

import { useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/overlay";
import { ActionForm, Field, Input, Select, SubmitButton } from "@/components/ui/form";
import { addBlockAction } from "@/app/painel/espacos/actions";

export function QuerySelect({ name, value, options, placeholder, className }: { name: string; value?: string; options: { value: string; label: string }[]; placeholder: string; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <select
      aria-label={placeholder}
      className={className ?? "input h-10 w-auto min-w-48 text-sm"}
      value={value ?? ""}
      onChange={(e) => {
        const p = new URLSearchParams(sp.toString());
        if (e.target.value) p.set(name, e.target.value);
        else p.delete(name);
        p.delete("r");
        router.push(`${pathname}?${p.toString()}`);
      }}
    >
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

export function BlockDatesButton({ spaces, defaultSpace }: { spaces: { id: string; name: string }[]; defaultSpace?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} disabled={!spaces.length}>
        <Ban className="size-4" /> Bloquear datas
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Bloquear datas">
        <p className="-mt-2 mb-4 text-sm text-muted">Datas bloqueadas ficam indisponíveis no site, por exemplo para manutenção ou uso próprio.</p>
        <ActionForm action={addBlockAction} className="space-y-4" onSuccess={() => setOpen(false)}>
          <Field label="Espaço" name="spaceId">
            <Select name="spaceId" defaultValue={defaultSpace ?? spaces[0]?.id}>
              {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="De" name="startDate"><Input name="startDate" type="date" required /></Field>
            <Field label="Até" name="endDate"><Input name="endDate" type="date" required /></Field>
          </div>
          <Field label="Motivo (opcional)" name="reason"><Input name="reason" placeholder="Ex.: Manutenção da piscina" /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <SubmitButton>Bloquear</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
