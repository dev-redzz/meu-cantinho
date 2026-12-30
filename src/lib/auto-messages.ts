import "server-only";
import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { autoMessageLog, autoMessages, customers, reservations, spaces, tenants } from "@/db/schema";
import { appUrl } from "./mercadopago";
import { sendEmail } from "./mail";
import { notifyUser } from "./notify";
import { fmtDate, fmtTime } from "./utils";
import { isUniqueViolation } from "./actions";

export type AutoEvent = "confirmacao" | "vespera" | "pos";

export const AUTO_EVENTS: { event: AutoEvent; title: string; when: string }[] = [
  { event: "confirmacao", title: "Reserva confirmada", when: "Assim que a reserva é confirmada" },
  { event: "vespera", title: "Véspera do evento", when: "Um dia antes da entrada, de manhã" },
  { event: "pos", title: "Depois do evento", when: "No dia seguinte à saída" },
];

export const DEFAULT_MESSAGES: Record<AutoEvent, { subject: string; body: string }> = {
  confirmacao: {
    subject: "Reserva confirmada: {espaco}",
    body: "Olá, {cliente}!\n\nSua reserva em {espaco} está confirmada para {data_entrada}, das {hora_entrada} até {data_saida} às {hora_saida}.\n\nEndereço: {endereco}\n\nQualquer dúvida, fale com a gente. Até lá!\n{proprietario}",
  },
  vespera: {
    subject: "Amanhã é o dia! Informações de chegada",
    body: "Olá, {cliente}!\n\nAmanhã, {data_entrada}, a entrada em {espaco} é às {hora_entrada}.\n\nEndereço: {endereco}\n\nLembre-se das regras do espaço e de trazer documento com foto. Bom evento!\n{proprietario}",
  },
  pos: {
    subject: "Como foi em {espaco}?",
    body: "Olá, {cliente}!\n\nObrigado por escolher {espaco}. Esperamos que tenha sido um ótimo momento.\n\nVocê pode avaliar o espaço em 1 minuto: {link_avaliacao}\n\nSua opinião ajuda muito. Volte sempre!\n{proprietario}",
  },
};

export const VARIABLES = ["{cliente}", "{espaco}", "{data_entrada}", "{hora_entrada}", "{data_saida}", "{hora_saida}", "{endereco}", "{codigo}", "{proprietario}", "{link_reserva}", "{link_avaliacao}"];

export async function tenantMessages(tenantId: string) {
  const rows = await db.select().from(autoMessages).where(eq(autoMessages.tenantId, tenantId));
  return AUTO_EVENTS.map((e) => {
    const r = rows.find((x) => x.event === e.event);
    return { ...e, enabled: r ? r.enabled : true, subject: r?.subject ?? DEFAULT_MESSAGES[e.event].subject, body: r?.body ?? DEFAULT_MESSAGES[e.event].body, custom: Boolean(r) };
  });
}

function render(tpl: string, v: Record<string, string>) {
  return tpl.replace(/\{([a-z_]+)\}/g, (m, k) => (k in v ? v[k]! : m));
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function emailHtml(body: string, tenantName: string, link: string) {
  const html = esc(body).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#0b5fe8">$1</a>').replace(/\n/g, "<br>");
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0e1a3a;font-size:15px;line-height:1.6">
<p style="font-size:13px;color:#5f6c86;margin:0 0 16px">${esc(tenantName)} · via Meu Cantinho</p>
<div>${html}</div>
<p style="margin:24px 0"><a href="${link}" style="background:#0b5fe8;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Ver minha reserva</a></p>
<p style="font-size:12px;color:#8a94a8">Mensagem automática enviada pelo Meu Cantinho em nome de ${esc(tenantName)}.</p></div>`;
}

/** Envia a mensagem de um evento para a reserva, uma única vez. */
export async function sendAutoMessage(reservationId: string, event: AutoEvent) {
  const [r] = await db
    .select({
      id: reservations.id, code: reservations.code, status: reservations.status, startAt: reservations.startAt, endAt: reservations.endAt, tenantId: reservations.tenantId,
      space: spaces.name, address: spaces.address, city: spaces.city, state: spaces.state,
      tenantName: tenants.name, customer: customers.name, email: customers.email, userId: customers.userId,
    })
    .from(reservations)
    .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
    .innerJoin(tenants, eq(tenants.id, reservations.tenantId))
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .where(eq(reservations.id, reservationId))
    .limit(1);
  if (!r) return false;
  const msgs = await tenantMessages(r.tenantId);
  const m = msgs.find((x) => x.event === event)!;
  if (!m.enabled) return false;
  try {
    await db.insert(autoMessageLog).values({ reservationId, event });
  } catch (e) {
    if (isUniqueViolation(e)) return false;
    throw e;
  }
  const link = `${appUrl()}/minha-conta/reservas/${r.id}`;
  const vars = {
    cliente: r.customer.split(" ")[0] ?? r.customer,
    espaco: r.space,
    data_entrada: fmtDate(r.startAt),
    hora_entrada: fmtTime(r.startAt),
    data_saida: fmtDate(r.endAt),
    hora_saida: fmtTime(r.endAt),
    endereco: [r.address, `${r.city}-${r.state}`].filter(Boolean).join(", "),
    codigo: r.code,
    proprietario: r.tenantName,
    link_reserva: link,
    link_avaliacao: `${link}#avaliar`,
  };
  const subject = render(m.subject, vars).slice(0, 150);
  const body = render(m.body, vars);
  await notifyUser(r.userId, { type: `auto_${event}`, title: subject, body: body.slice(0, 280), link: event === "pos" ? `/minha-conta/reservas/${r.id}#avaliar` : `/minha-conta/reservas/${r.id}` });
  if (r.email) await sendEmail(r.email, subject, emailHtml(body, r.tenantName, event === "pos" ? `${link}#avaliar` : link));
  return true;
}

const dayStartSql = (offsetDays: number) => sql`(date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + make_interval(days => ${offsetDays})) AT TIME ZONE 'America/Sao_Paulo'`;

/** Mensagens programadas: véspera (entrada amanhã) e pós-evento (saída ontem). */
export async function runAutoMessages() {
  let sent = 0;
  const tomorrow = await db
    .select({ id: reservations.id })
    .from(reservations)
    .where(and(inArray(reservations.status, ["confirmed"] as const), gte(reservations.startAt, dayStartSql(1)), lt(reservations.startAt, dayStartSql(2))))
    .limit(500);
  for (const r of tomorrow) if (await sendAutoMessage(r.id, "vespera")) sent++;
  const after = await db
    .select({ id: reservations.id })
    .from(reservations)
    .where(and(inArray(reservations.status, ["confirmed", "completed"] as const), gte(reservations.endAt, dayStartSql(-2)), lt(reservations.endAt, dayStartSql(0))))
    .limit(500);
  for (const r of after) if (await sendAutoMessage(r.id, "pos")) sent++;
  return sent;
}
