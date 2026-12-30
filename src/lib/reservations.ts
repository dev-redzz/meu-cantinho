import "server-only";
import { sendAutoMessage } from "./auto-messages";
import { and, asc, eq, sum } from "drizzle-orm";
import { db } from "@/db";
import { addDays, baseOption, daysList, effectiveTimes, isFlexTime, isPackage, weekdayOf, type PriceOption } from "@/lib/packages";
import { reservations, reservationEvents, spaces, priceRules, spaceFees, payments, customers, tenants, type ReservationStatus } from "@/db/schema";
import { findConflict } from "./availability";
import { quote, unitWord } from "./pricing";
import { applyFees, stayDays } from "./fees";
import { reservationCode } from "./codes";
import { isOverlapViolation, isUniqueViolation } from "./actions";
import { brl, fmtDateTime, fromLocal, STATUS_LABEL } from "./utils";
import { notifyTenant, notifyUser } from "./notify";

export type NewReservationInput = {
  tenantId: string;
  spaceId: string;
  customerId: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  guests: number;
  feeIds?: string[];
  priceOption: string; // "base" ou id da regra
  eventType?: string | null;
  notes?: string | null;
  source: "site" | "manual";
  status?: ReservationStatus;
  actorUserId?: string | null;
  requireActiveSpace?: boolean;
};

export type CreateResult = { ok: true; id: string; code: string } | { ok: false; error: string; field?: string };

export async function resolvePrice(spaceId: string, option: string) {
  const [space] = await db.select().from(spaces).where(eq(spaces.id, spaceId)).limit(1);
  if (!space) return null;
  if (option && option !== "base") {
    const [rule] = await db.select().from(priceRules).where(and(eq(priceRules.id, option), eq(priceRules.spaceId, spaceId))).limit(1);
    if (rule) return { space, label: rule.label, kind: rule.kind, unit: rule.priceCents, opt: rule as PriceOption };
  }
  return { space, label: "Valor base", kind: space.priceKind, unit: space.basePriceCents, opt: baseOption(space), hiddenBase: !space.offerBasePrice };
}

/** Aplica as regras do pacote (dias permitidos, horários e saída automática) a um pedido feito pelo site. */
export function applyPackageRules(opt: PriceOption, space: { checkInTime: string; checkOutTime: string }, d: { startDate: string; startTime: string; endDate: string; endTime: string }) {
  if (opt.startDays.length && opt.startDays.length < 7 && !opt.startDays.includes(weekdayOf(d.startDate))) {
    return { error: `${opt.label}: a entrada é só ${daysList(opt.startDays)}.` } as const;
  }
  const out = { ...d };
  if (!isFlexTime(opt)) {
    const t = effectiveTimes(opt, space);
    out.startTime = t.start;
    out.endTime = t.end;
  }
  if (isPackage(opt)) out.endDate = addDays(d.startDate, opt.durationDays!);
  return { value: out } as const;
}

export async function createReservation(input: NewReservationInput): Promise<CreateResult> {
  const price = await resolvePrice(input.spaceId, input.priceOption);
  if (!price || price.space.tenantId !== input.tenantId) return { ok: false, error: "Espaço não encontrado." };
  const { space } = price;
  if (input.requireActiveSpace && space.status !== "active") return { ok: false, error: "Este espaço não está recebendo reservas no momento." };

  if (input.source === "site") {
    if ("hiddenBase" in price && price.hiddenBase) return { ok: false, error: "Escolha uma das opções de preço do anúncio.", field: "priceOption" };
    const r = applyPackageRules(price.opt, space, input);
    if ("error" in r) return { ok: false, error: r.error!, field: "startDate" };
    Object.assign(input, r.value);
  }
  const start = fromLocal(input.startDate, input.startTime);
  const end = fromLocal(input.endDate, input.endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return { ok: false, error: "Datas inválidas.", field: "startDate" };
  if (end <= start) return { ok: false, error: "A saída precisa ser depois da entrada.", field: "endDate" };
  if (end.getTime() - start.getTime() > 90 * 86400_000) return { ok: false, error: "O período máximo de uma reserva é de 90 dias.", field: "endDate" };
  if (input.source === "site" && start.getTime() < Date.now() - 3600_000) return { ok: false, error: "Escolha uma data futura.", field: "startDate" };
  if (input.guests < 1) return { ok: false, error: "Informe a quantidade de pessoas.", field: "guests" };
  if (input.guests > space.capacity) return { ok: false, error: `Este espaço comporta até ${space.capacity} pessoas.`, field: "guests" };

  const conflict = await findConflict(space.id, start, end);
  if (conflict) {
    return {
      ok: false,
      error: conflict.type === "blocked" ? "O espaço está indisponível nessas datas." : "Já existe uma reserva para esse espaço nesse período.",
      field: "startDate",
    };
  }

  const q = quote(price.kind, price.unit, start, end, space.depositPercent);
  const feeDefs = await db.select().from(spaceFees).where(eq(spaceFees.spaceId, space.id)).orderBy(asc(spaceFees.sortOrder), asc(spaceFees.createdAt));
  const fees = applyFees(feeDefs, input.feeIds ?? [], input.guests, stayDays(start, end));
  const totalCents = q.totalCents + fees.totalCents;
  const depositCents = Math.round(((totalCents - fees.refundableCents) * space.depositPercent) / 100);
  const status: ReservationStatus = input.status ?? "requested";

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const code = reservationCode();
      const [row] = await db
        .insert(reservations)
        .values({
          code,
          tenantId: input.tenantId,
          spaceId: space.id,
          customerId: input.customerId,
          startAt: start,
          endAt: end,
          guests: input.guests,
          eventType: input.eventType ?? null,
          priceLabel: price.label,
          priceKind: price.kind,
          unitPriceCents: price.unit,
          quantity: q.quantity,
          totalCents,
          depositCents,
          fees: fees.items,
          feesCents: fees.totalCents,
          status,
          notes: input.notes ?? null,
          source: input.source,
          confirmedAt: status === "confirmed" ? new Date() : null,
        })
        .returning({ id: reservations.id, code: reservations.code });
      await db.insert(reservationEvents).values({
        reservationId: row!.id,
        tenantId: input.tenantId,
        userId: input.actorUserId ?? null,
        description: input.source === "site" ? "Solicitação recebida pelo site" : `Reserva registrada pelo painel (${STATUS_LABEL[status]})`,
      });

      if (input.source === "site") {
        const [c] = await db.select({ name: customers.name }).from(customers).where(eq(customers.id, input.customerId)).limit(1);
        await notifyTenant(input.tenantId, {
          type: "new_request",
          title: "Nova solicitação de reserva",
          body: `${c?.name ?? "Cliente"} · ${space.name} · ${fmtDateTime(start)}`,
          link: `/painel/reservas/${row!.id}`,
        });
      }
      if (status === "confirmed") await sendAutoMessage(row!.id, "confirmacao").catch((e) => console.error("Mensagem automática:", e));
      return { ok: true, id: row!.id, code: row!.code };
    } catch (e) {
      if (isOverlapViolation(e)) return { ok: false, error: "Já existe uma reserva para esse espaço nesse período.", field: "startDate" };
      if (isUniqueViolation(e)) continue;
      throw e;
    }
  }
  return { ok: false, error: "Não foi possível gerar a reserva. Tente novamente." };
}

export async function paidTotal(reservationId: string) {
  const [r] = await db
    .select({ total: sum(payments.amountCents) })
    .from(payments)
    .where(and(eq(payments.reservationId, reservationId), eq(payments.status, "confirmed")));
  return Number(r?.total ?? 0);
}

export async function logEvent(reservationId: string, tenantId: string, description: string, userId?: string | null) {
  await db.insert(reservationEvents).values({ reservationId, tenantId, description, userId: userId ?? null });
}

/** Busca o usuário-cliente vinculado à reserva, para notificações. */
export async function reservationCustomerContact(reservationId: string) {
  const [r] = await db
    .select({ userId: customers.userId, phone: customers.phone, name: customers.name, code: reservations.code, tenantId: reservations.tenantId, spaceName: spaces.name, startAt: reservations.startAt })
    .from(reservations)
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
    .where(eq(reservations.id, reservationId))
    .limit(1);
  return r;
}

export async function notifyCustomer(reservationId: string, type: string, title: string, body: string) {
  const c = await reservationCustomerContact(reservationId);
  if (!c) return;
  await notifyUser(c.userId, { type, title, body, link: `/minha-conta/reservas/${reservationId}` });
}

export async function findOrCreateCustomer(tenantId: string, user: { id: string; name: string; email: string; phone: string | null; document: string | null }) {
  const [existing] = await db
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.tenantId, tenantId), eq(customers.userId, user.id)))
    .limit(1);
  if (existing) {
    await db.update(customers).set({ name: user.name, email: user.email, phone: user.phone, document: user.document }).where(eq(customers.id, existing.id));
    return existing.id;
  }
  const [c] = await db
    .insert(customers)
    .values({ tenantId, userId: user.id, name: user.name, email: user.email, phone: user.phone, document: user.document })
    .returning({ id: customers.id });
  return c!.id;
}


