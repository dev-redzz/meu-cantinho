"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarClock, CheckCircle2, RotateCcw, Star } from "lucide-react";
import { ActionForm, Checkbox, Field, Input, SubmitButton, Textarea } from "@/components/ui/form";
import { resetAutoMessageAction, saveAutoMessageAction } from "@/app/painel/configuracoes/mensagens/actions";
import { cn } from "@/lib/utils";

type Msg = { event: string; title: string; when: string; enabled: boolean; subject: string; body: string; custom: boolean };
const ICON: Record<string, typeof Star> = { confirmacao: CheckCircle2, vespera: CalendarClock, pos: Star };
const SAMPLE: Record<string, string> = {
  "{cliente}": "Ana", "{espaco}": "Chácara Recanto Feliz", "{data_entrada}": "13/03/2027", "{hora_entrada}": "08:00", "{data_saida}": "14/03/2027", "{hora_saida}": "19:00",
  "{endereco}": "Rua das Flores, 120, Codó-MA", "{codigo}": "MC-4F2A", "{proprietario}": "Roberta Lima", "{link_reserva}": "https://…/minha-conta/reservas/…", "{link_avaliacao}": "https://…/avaliar",
};

export function AutoMessageEditor({ msg, variables }: { msg: Msg; variables: string[] }) {
  const [enabled, setEnabled] = useState(msg.enabled);
  const [subject, setSubject] = useState(msg.subject);
  const [body, setBody] = useState(msg.body);
  const ref = useRef<HTMLTextAreaElement>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const Icon = ICON[msg.event] ?? Star;
  const fill = (t: string) => t.replace(/\{[a-z_]+\}/g, (m) => SAMPLE[m] ?? m);
  const insert = (v: string) => {
    const el = ref.current;
    if (!el) return setBody((b) => b + v);
    const s = el.selectionStart, e = el.selectionEnd;
    const next = body.slice(0, s) + v + body.slice(e);
    setBody(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + v.length, s + v.length); });
  };
  return (
    <div className={cn("card overflow-hidden", !enabled && "opacity-80")}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="size-5" /></span>
          <div>
            <h2 className="text-[17px] font-semibold text-ink">{msg.title}</h2>
            <p className="text-sm text-muted">{msg.when}</p>
          </div>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", enabled ? "bg-ok-bg text-ok" : "bg-canvas text-muted")}>{enabled ? "Ligada" : "Desligada"}</span>
      </div>
      <div className="grid gap-6 p-5 lg:grid-cols-[1.2fr_1fr]">
        <ActionForm action={saveAutoMessageAction.bind(null, msg.event)} className="space-y-4" onSuccess={() => router.refresh()}>
          <Checkbox name="enabled" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} label="Enviar esta mensagem" />
          <Field label="Assunto" name="subject"><Input name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} /></Field>
          <Field label="Mensagem" name="body"><Textarea ref={ref} name="body" rows={9} value={body} onChange={(e) => setBody(e.target.value)} maxLength={3000} /></Field>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted">Toque para inserir</p>
            <div className="flex flex-wrap gap-1.5">
              {variables.map((v) => (
                <button key={v} type="button" onClick={() => insert(v)} className="rounded-md border border-line bg-white px-2 py-1 font-mono text-xs text-brand-700 hover:border-brand-400 hover:bg-brand-50">{v}</button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {msg.custom ? (
              <button type="button" disabled={pending} onClick={() => start(async () => { const r = await resetAutoMessageAction(msg.event); if (r?.ok) { toast.success(r.message); window.location.reload(); } })} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
                <RotateCcw className="size-4" /> Voltar ao texto padrão
              </button>
            ) : <span />}
            <SubmitButton>Salvar</SubmitButton>
          </div>
        </ActionForm>
        <div>
          <p className="mb-2 text-xs font-semibold text-muted">Prévia com dados de exemplo</p>
          <div className="rounded-2xl border border-line bg-canvas/60 p-4">
            <p className="text-sm font-semibold text-ink">{fill(subject)}</p>
            <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-ink/90">{fill(body)}</p>
            <span className="mt-4 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white">Ver minha reserva</span>
          </div>
        </div>
      </div>
    </div>
  );
}
