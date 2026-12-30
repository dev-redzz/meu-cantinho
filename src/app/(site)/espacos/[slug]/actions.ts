"use server";

import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { spaces, tenants, users } from "@/db/schema";
import { createSession, getCurrentUser } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { rateLimit } from "@/lib/rate-limit";
import { clientInfo } from "@/lib/request";
import { type ActionState, formObject, isUniqueViolation, zodErrors } from "@/lib/actions";
import { dateSchema, emailSchema, intSchema, nameSchema, optionalText, passwordSchema, phoneSchema, timeSchema } from "@/lib/validators";
import { createReservation, findOrCreateCustomer } from "@/lib/reservations";

const bookingSchema = z.object({
  spaceId: z.string().uuid(),
  startDate: dateSchema,
  startTime: timeSchema,
  endDate: dateSchema,
  endTime: timeSchema,
  guests: intSchema(1, 100000, "Informe quantas pessoas."),
  priceOption: z.string().default("base"),
  eventType: optionalText(80),
  notes: optionalText(1000),
});

const accountSchema = z.object({ name: nameSchema, email: emailSchema, phone: phoneSchema, password: passwordSchema, terms: z.literal("on", { message: "Aceite os termos para continuar." }) });

export async function requestReservationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const raw = formObject(fd);
  const parsed = bookingSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const { ip } = await clientInfo();
  if (!(await rateLimit(`booking:${ip}`, 15, 3600))) return { ok: false, error: "Muitas solicitações em pouco tempo. Tente novamente mais tarde." };

  const [space] = await db
    .select({ id: spaces.id, tenantId: spaces.tenantId, status: spaces.status, tenantStatus: tenants.status })
    .from(spaces)
    .innerJoin(tenants, eq(tenants.id, spaces.tenantId))
    .where(and(eq(spaces.id, d.spaceId)))
    .limit(1);
  if (!space || space.status !== "active" || space.tenantStatus !== "active") return { ok: false, error: "Este espaço não está recebendo reservas no momento." };

  let user = await getCurrentUser();
  if (user && user.role !== "customer") return { ok: false, error: "Você está conectado como proprietário. Para reservar, use uma conta de cliente." };
  let newUserId: string | null = null;
  if (!user) {
    const acc = accountSchema.safeParse(raw);
    if (!acc.success) return zodErrors(acc.error);
    try {
      const [u] = await db
        .insert(users)
        .values({ name: acc.data.name, email: acc.data.email, phone: acc.data.phone, passwordHash: await hashPassword(acc.data.password), role: "customer" })
        .returning();
      newUserId = u!.id;
      user = { id: u!.id, name: u!.name, email: u!.email, phone: u!.phone, document: null, role: "customer", tenantId: null, permissions: null };
    } catch (e) {
      if (isUniqueViolation(e)) return { ok: false, error: "Este e-mail já tem conta. Entre para concluir a reserva.", fieldErrors: { email: "E-mail já cadastrado — use “Já tenho conta”." } };
      throw e;
    }
  }

  const customerId = await findOrCreateCustomer(space.tenantId, user);
  const res = await createReservation({
    tenantId: space.tenantId,
    spaceId: space.id,
    customerId,
    startDate: d.startDate,
    startTime: d.startTime,
    endDate: d.endDate,
    endTime: d.endTime,
    guests: d.guests,
    priceOption: d.priceOption,
    feeIds: fd.getAll("fee").map(String).filter((v) => /^[0-9a-f-]{36}$/i.test(v)).slice(0, 20),
    eventType: d.eventType,
    notes: d.notes,
    source: "site",
    requireActiveSpace: true,
    actorUserId: user.id,
  });
  if (newUserId) await createSession(newUserId);
  if (!res.ok) return { ok: false, error: res.error, fieldErrors: res.field ? { [res.field]: res.error } : undefined };
  redirect(`/minha-conta/reservas/${res.id}?nova=1`);
}
