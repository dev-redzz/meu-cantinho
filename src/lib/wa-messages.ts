import { brl, fmtDate, fmtTime, whatsappHref } from "./utils";

type R = {
  code: string; status: string; startAt: Date; endAt: Date; totalCents: number; depositCents: number; paidCents: number;
  spaceName: string; address?: string | null; city: string; customerName: string; customerPhone: string | null;
  pixKey?: string | null; businessName: string; appUrl: string; reservationId: string;
};

export type WaOption = { key: string; label: string; href: string; suggested?: boolean };

/** Mensagens prontas do proprietário para o cliente (abrem o WhatsApp do proprietário). */
export function ownerToCustomer(r: R): WaOption[] {
  const first = r.customerName.split(" ")[0];
  const period = `${fmtDate(r.startAt)} às ${fmtTime(r.startAt)} até ${fmtDate(r.endAt)} às ${fmtTime(r.endAt)}`;
  const link = `${r.appUrl}/minha-conta/reservas/${r.reservationId}`;
  const remaining = Math.max(0, r.totalCents - r.paidCents);
  const depositDue = Math.max(0, r.depositCents - r.paidCents);
  const pix = r.pixKey ? `\nChave Pix: ${r.pixKey}` : "";
  const opts: { key: string; label: string; text: string; when: boolean; suggested?: boolean }[] = [
    { key: "recebido", label: "Confirmar que recebi o pedido", when: r.status === "requested", suggested: r.status === "requested",
      text: `Olá, ${first}! Aqui é ${r.businessName}. Recebi seu pedido de reserva ${r.code} para *${r.spaceName}* (${period}). Já estou verificando e te retorno em breve.` },
    { key: "sinal", label: "Pedir o pagamento do sinal", when: ["requested", "awaiting_payment"].includes(r.status) && depositDue > 0, suggested: r.status === "awaiting_payment",
      text: `Olá, ${first}! Sua reserva ${r.code} em *${r.spaceName}* (${period}) foi aprovada. Para garantir a data, falta o sinal de *${brl(depositDue)}*.${pix}\nVocê também pode pagar e enviar o comprovante por aqui: ${link}` },
    { key: "confirmada", label: "Avisar que a reserva está confirmada", when: r.status === "confirmed", suggested: r.status === "confirmed",
      text: `Olá, ${first}! Sua reserva ${r.code} em *${r.spaceName}* está confirmada para ${period}.${r.address ? `\nEndereço: ${r.address}, ${r.city}.` : ""}\nContrato e comprovantes: ${link}` },
    { key: "saldo", label: "Cobrar o saldo restante", when: ["awaiting_payment", "confirmed"].includes(r.status) && remaining > 0 && r.paidCents > 0,
      text: `Olá, ${first}! Passando para lembrar do saldo de *${brl(remaining)}* da reserva ${r.code} em *${r.spaceName}*.${pix}\nDetalhes: ${link}` },
    { key: "lembrete", label: "Enviar lembrete da reserva", when: r.status === "confirmed",
      text: `Olá, ${first}! Lembrete da sua reserva em *${r.spaceName}*: entrada em ${fmtDate(r.startAt)} às ${fmtTime(r.startAt)}. Qualquer dúvida, é só chamar!` },
    { key: "obrigado", label: "Agradecer pela reserva", when: r.status === "completed", suggested: r.status === "completed",
      text: `Olá, ${first}! Obrigado por escolher *${r.spaceName}*. Foi um prazer receber você. Volte sempre!` },
    { key: "cancelada", label: "Avisar sobre o cancelamento", when: r.status === "canceled", suggested: r.status === "canceled",
      text: `Olá, ${first}. A reserva ${r.code} em *${r.spaceName}* (${period}) foi cancelada. Qualquer dúvida, estou à disposição.` },
    { key: "livre", label: "Mensagem em branco", when: true, text: `Olá, ${first}! Sobre a sua reserva ${r.code} em ${r.spaceName}: ` },
  ];
  return opts
    .filter((o) => o.when)
    .map((o) => ({ key: o.key, label: o.label, suggested: o.suggested, href: whatsappHref(r.customerPhone, o.text) ?? "" }))
    .filter((o) => o.href);
}

/** Mensagem do cliente para o proprietário. */
export function customerToOwner(opts: { ownerPhone: string | null; customerName: string; code: string; spaceName: string; startAt: Date; endAt: Date; kind?: "pedido" | "comprovante" | "duvida" }) {
  const base = `Olá! Sou ${opts.customerName}.`;
  const period = `${fmtDate(opts.startAt)} a ${fmtDate(opts.endAt)}`;
  const text =
    opts.kind === "pedido"
      ? `${base} Acabei de solicitar a reserva ${opts.code} de *${opts.spaceName}* para ${period} pelo Meu Cantinho. Fico no aguardo da confirmação!`
      : opts.kind === "comprovante"
        ? `${base} Enviei o comprovante de pagamento da reserva ${opts.code} (${opts.spaceName}) pelo Meu Cantinho.`
        : `${base} Tenho uma dúvida sobre a reserva ${opts.code} de ${opts.spaceName} (${period}).`;
  return whatsappHref(opts.ownerPhone, text);
}
