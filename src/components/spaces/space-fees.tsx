"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionForm, Checkbox, Field, Input, Select, SubmitButton } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import type { ActionState } from "@/lib/actions";
import { FEE_CHARGE_LABEL, type FeeDef } from "@/lib/fees";
import { brl } from "@/lib/utils";
import { addFeeAction, deleteFeeAction, updateFeeAction } from "@/app/painel/espacos/actions";

export function SpaceFees({ spaceId, fees }: { spaceId: string; fees: FeeDef[] }) {
  const [editing, setEditing] = useState<FeeDef | "new" | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div>
      {fees.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-muted">Nenhuma taxa. Exemplos: taxa de limpeza, pessoa extra, caução contra danos.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {fees.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-ink">
                  {f.refundable && <ShieldCheck className="size-4 text-ok" />}
                  {f.label}
                </span>
                <span className="block text-xs text-muted">
                  {FEE_CHARGE_LABEL[f.charge]} · {f.refundable ? "devolvida após o evento" : f.required ? "obrigatória" : "opcional, o cliente escolhe"}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="mr-1.5 font-semibold">{brl(f.amountCents)}</span>
                <button type="button" onClick={() => setEditing(f)} className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink" aria-label={`Editar ${f.label}`}><Pencil className="size-4" /></button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => start(async () => { const x = await deleteFeeAction(f.id); if (x?.ok) { toast.success(x.message); router.refresh(); } })}
                  className="rounded-lg p-1.5 text-muted hover:bg-bad-bg hover:text-bad"
                  aria-label={`Remover ${f.label}`}
                >
                  <Trash2 className="size-4" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Button type="button" variant="outline" className="mt-4" onClick={() => setEditing("new")}><Plus className="size-4" /> Nova taxa</Button>
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Nova taxa" : "Editar taxa"} size="max-w-lg">
        {editing && (
          <FeeForm
            key={editing === "new" ? "new" : editing.id}
            fee={editing === "new" ? null : editing}
            action={editing === "new" ? addFeeAction.bind(null, spaceId) : updateFeeAction.bind(null, editing.id)}
            onDone={() => { setEditing(null); router.refresh(); }}
          />
        )}
      </Modal>
    </div>
  );
}

function FeeForm({ fee, action, onDone }: { fee: FeeDef | null; action: (s: ActionState, fd: FormData) => Promise<ActionState>; onDone: () => void }) {
  const [refundable, setRefundable] = useState(fee?.refundable ?? false);
  return (
    <ActionForm action={action} onSuccess={() => onDone()} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <Field label="Nome" name="label"><Input name="label" defaultValue={fee?.label ?? ""} placeholder="Ex.: Taxa de limpeza" /></Field>
        <Field label="Valor (R$)" name="price"><Input name="price" inputMode="decimal" defaultValue={fee ? (fee.amountCents / 100).toFixed(2).replace(".", ",") : ""} placeholder="0,00" /></Field>
      </div>
      <Field label="Como cobra" name="charge">
        <Select name="charge" defaultValue={fee?.charge ?? "fixa"}>
          <option value="fixa">Valor único por reserva</option>
          <option value="pessoa">Por pessoa</option>
          <option value="dia">Por dia</option>
        </Select>
      </Field>
      <Checkbox name="refundable" checked={refundable} onChange={(e) => setRefundable(e.target.checked)} label="É caução: o valor é devolvido depois do evento, se não houver danos" />
      {!refundable && <Checkbox name="required" defaultChecked={fee?.required ?? true} label="Obrigatória (desmarque para o cliente escolher se quer)" />}
      <Field label="Explicação para o cliente" name="description" hint="Opcional. Ex.: devolvida em até 3 dias após a vistoria.">
        <Input name="description" defaultValue={fee?.description ?? ""} maxLength={160} />
      </Field>
      <div className="flex justify-end"><SubmitButton>{fee ? "Salvar" : "Adicionar taxa"}</SubmitButton></div>
    </ActionForm>
  );
}
