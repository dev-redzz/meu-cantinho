"use server";

import { redirect } from "next/navigation";
import { resolveCoords } from "@/lib/geo";
import { notifyWaitlist } from "@/lib/waitlist";
import { and, count, eq, asc, max, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { spaces, spaceImages, priceRules, reservations, blockedDates, spaceFees } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { type ActionState, formObject, zodErrors } from "@/lib/actions";
import { checkbox, intSchema, moneySchema, optionalText, timeSchema, dateSchema } from "@/lib/validators";
import { CATEGORIES, UFS, slugify, toCents } from "@/lib/utils";
import { randomSuffix } from "@/lib/codes";
import { processPhoto } from "@/lib/files";

const spaceSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  name: z.string().trim().min(3, "Informe o nome do espaço.").max(100),
  category: z.enum(CATEGORIES as [string, ...string[]], { message: "Selecione a categoria." }),
  description: z.string().trim().max(5000, "Máximo de 5000 caracteres.").default(""),
  address: optionalText(200),
  neighborhood: optionalText(80),
  showMap: checkbox,
  mapExact: checkbox,
  mapPin: optionalText(600),
  city: z.string().trim().min(2, "Informe a cidade.").max(80),
  state: z.enum(UFS as [string, ...string[]], { message: "Selecione o estado." }),
  capacity: intSchema(1, 100000, "Informe a capacidade (mínimo 1)."),
  bedrooms: intSchema(0, 500),
  bathrooms: intSchema(0, 500),
  pool: checkbox,
  grill: checkbox,
  parking: checkbox,
  leisureArea: checkbox,
  customAmenities: z.string().max(1000).optional().default(""),
  basePrice: moneySchema,
  priceKind: z.enum(["diaria", "periodo", "hora", "evento"]),
  rules: optionalText(5000),
  checkInTime: timeSchema,
  checkOutTime: timeSchema,
  depositPercent: intSchema(0, 100, "Sinal entre 0 e 100%."),
});

async function ownSpace(tenantId: string, id: string) {
  const [s] = await db.select({ id: spaces.id, slug: spaces.slug }).from(spaces).where(and(eq(spaces.id, id), eq(spaces.tenantId, tenantId))).limit(1);
  return s;
}

export async function saveSpaceAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  const parsed = spaceSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const priceCents = toCents(d.basePrice);
  if (priceCents <= 0) return { ok: false, error: "Revise os campos destacados.", fieldErrors: { basePrice: "Informe um valor maior que zero." } };
  const amenities = d.customAmenities
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30)
    .map((s) => s.slice(0, 60));
  const pin = d.mapPin ? await resolveCoords(d.mapPin) : null;
  if (d.mapPin && !pin) return { ok: false, error: "Revise os campos destacados.", fieldErrors: { mapPin: "Não reconheci a localização. Cole o link do Google Maps ou as coordenadas, ex.: -4.4556, -43.8856." } };
  const values = {
    name: d.name,
    category: d.category,
    description: d.description,
    address: d.address,
    neighborhood: d.neighborhood || null,
    showMap: d.showMap,
    mapExact: d.mapExact,
    latitude: pin?.lat ?? null,
    longitude: pin?.lng ?? null,
    city: d.city,
    state: d.state,
    capacity: d.capacity,
    bedrooms: d.bedrooms,
    bathrooms: d.bathrooms,
    pool: d.pool,
    grill: d.grill,
    parking: d.parking,
    leisureArea: d.leisureArea,
    customAmenities: amenities,
    basePriceCents: priceCents,
    priceKind: d.priceKind,
    rules: d.rules,
    checkInTime: d.checkInTime,
    checkOutTime: d.checkOutTime,
    depositPercent: d.depositPercent,
  };

  if (d.id) {
    const own = await ownSpace(ctx.tenant.id, d.id);
    if (!own) return { ok: false, error: "Espaço não encontrado." };
    await db.update(spaces).set(values).where(and(eq(spaces.id, d.id), eq(spaces.tenantId, ctx.tenant.id)));
    return { ok: true, message: "Espaço atualizado." };
  }

  const limit = ctx.plan?.maxSpaces;
  if (limit) {
    const [{ n }] = await db.select({ n: count() }).from(spaces).where(eq(spaces.tenantId, ctx.tenant.id));
    if (Number(n) >= limit) return { ok: false, error: `Seu plano permite até ${limit} espaços. Troque de plano para cadastrar mais.` };
  }
  const slug = `${slugify(`${d.name} ${d.city}`)}-${randomSuffix(4)}`;
  const [row] = await db.insert(spaces).values({ ...values, slug, tenantId: ctx.tenant.id }).returning({ id: spaces.id });
  redirect(`/painel/espacos/${row!.id}?novo=1#fotos`);
}

export async function toggleSpaceStatusAction(id: string): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  const [s] = await db.select({ status: spaces.status }).from(spaces).where(and(eq(spaces.id, id), eq(spaces.tenantId, ctx.tenant.id))).limit(1);
  if (!s) return { ok: false, error: "Espaço não encontrado." };
  const next = s.status === "active" ? "inactive" : "active";
  await db.update(spaces).set({ status: next }).where(and(eq(spaces.id, id), eq(spaces.tenantId, ctx.tenant.id)));
  return { ok: true, message: next === "active" ? "Espaço ativado e visível no site." : "Espaço desativado. Ele não aparece mais no site." };
}

export async function deleteSpaceAction(id: string): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  const own = await ownSpace(ctx.tenant.id, id);
  if (!own) return { ok: false, error: "Espaço não encontrado." };
  const [{ n }] = await db.select({ n: count() }).from(reservations).where(eq(reservations.spaceId, id));
  if (Number(n) > 0) return { ok: false, error: "Este espaço tem reservas no histórico. Desative-o em vez de excluir." };
  await db.delete(spaces).where(and(eq(spaces.id, id), eq(spaces.tenantId, ctx.tenant.id)));
  redirect("/painel/espacos?excluido=1");
}

export async function uploadPhotosAction(spaceId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  if (!(await ownSpace(ctx.tenant.id, spaceId))) return { ok: false, error: "Espaço não encontrado." };
  const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { ok: false, error: "Selecione ao menos uma foto." };
  const [{ n, top }] = await db
    .select({ n: count(), top: max(spaceImages.position) })
    .from(spaceImages)
    .where(eq(spaceImages.spaceId, spaceId));
  if (Number(n) + files.length > 30) return { ok: false, error: `Cada espaço pode ter até 30 fotos. Você pode enviar mais ${30 - Number(n)}.` };
  let pos = (top ?? -1) + 1;
  try {
    for (const f of files) {
      const img = await processPhoto(f);
      await db.insert(spaceImages).values({ spaceId, tenantId: ctx.tenant.id, mime: img.mime, width: img.width, height: img.height, data: img.data, position: pos++ });
    }
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  return { ok: true, message: files.length === 1 ? "Foto enviada." : `${files.length} fotos enviadas.` };
}

export async function deletePhotoAction(photoId: string): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  await db.delete(spaceImages).where(and(eq(spaceImages.id, photoId), eq(spaceImages.tenantId, ctx.tenant.id)));
  return { ok: true, message: "Foto removida." };
}

export async function makeCoverAction(photoId: string): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  const [img] = await db.select({ spaceId: spaceImages.spaceId }).from(spaceImages).where(and(eq(spaceImages.id, photoId), eq(spaceImages.tenantId, ctx.tenant.id))).limit(1);
  if (!img) return { ok: false, error: "Foto não encontrada." };
  const list = await db.select({ id: spaceImages.id }).from(spaceImages).where(eq(spaceImages.spaceId, img.spaceId)).orderBy(asc(spaceImages.position));
  const ordered = [photoId, ...list.map((l) => l.id).filter((i) => i !== photoId)];
  await db.transaction(async (tx) => {
    for (let i = 0; i < ordered.length; i++) await tx.update(spaceImages).set({ position: i }).where(eq(spaceImages.id, ordered[i]!));
  });
  return { ok: true, message: "Foto de capa definida." };
}

const optTime = z.string().trim().optional().transform((v) => v || null).refine((v) => v == null || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), "Horário inválido.");
const ruleSchema = z.object({
  label: z.string().trim().min(2, "Dê um nome, ex.: Fim de semana.").max(60),
  kind: z.enum(["diaria", "periodo", "hora", "evento"]),
  price: moneySchema,
  startTime: optTime,
  endTime: optTime,
  durationDays: z.string().trim().optional().transform((v) => (v === "" || v == null ? null : Number(v))).refine((v) => v == null || (Number.isInteger(v) && v >= 0 && v <= 30), "Use de 0 a 30 dias."),
  flexTime: checkbox,
  description: optionalText(160),
});

function ruleValues(fd: FormData) {
  const parsed = ruleSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: zodErrors(parsed.error) } as const;
  const d = parsed.data;
  const priceCents = toCents(d.price);
  if (priceCents <= 0) return { error: { ok: false, error: "Informe o valor.", fieldErrors: { price: "Informe o valor." } } as ActionState } as const;
  const startDays = [...new Set(fd.getAll("startDays").map((v) => Number(v)).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort();
  const fixed = d.kind === "periodo" || d.kind === "evento";
  return {
    value: {
      label: d.label,
      kind: d.kind,
      priceCents,
      startDays: startDays.length === 7 ? [] : startDays,
      startTime: d.startTime,
      endTime: d.endTime,
      durationDays: fixed ? d.durationDays : null,
      flexTime: d.kind === "hora" ? true : d.flexTime,
      description: d.description || null,
    },
  } as const;
}

export async function addPriceRuleAction(spaceId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  if (!(await ownSpace(ctx.tenant.id, spaceId))) return { ok: false, error: "Espaço não encontrado." };
  const r = ruleValues(fd);
  if ("error" in r) return r.error!;
  const [{ n }] = await db.select({ n: count() }).from(priceRules).where(eq(priceRules.spaceId, spaceId));
  if (Number(n) >= 12) return { ok: false, error: "Limite de 12 opções de preço por espaço." };
  await db.insert(priceRules).values({ spaceId, tenantId: ctx.tenant.id, sortOrder: Number(n), ...r.value });
  return { ok: true, message: "Opção de preço adicionada." };
}

export async function updatePriceRuleAction(ruleId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  const r = ruleValues(fd);
  if ("error" in r) return r.error!;
  const res = await db.update(priceRules).set(r.value).where(and(eq(priceRules.id, ruleId), eq(priceRules.tenantId, ctx.tenant.id))).returning({ id: priceRules.id });
  if (!res.length) return { ok: false, error: "Opção não encontrada." };
  return { ok: true, message: "Opção de preço atualizada." };
}

export async function deletePriceRuleAction(ruleId: string): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  const [gone] = await db.delete(priceRules).where(and(eq(priceRules.id, ruleId), eq(priceRules.tenantId, ctx.tenant.id))).returning({ spaceId: priceRules.spaceId });
  if (gone) {
    const [{ n }] = await db.select({ n: count() }).from(priceRules).where(eq(priceRules.spaceId, gone.spaceId));
    if (!Number(n)) await db.update(spaces).set({ offerBasePrice: true }).where(eq(spaces.id, gone.spaceId));
  }
  return { ok: true, message: "Opção de preço removida." };
}

const blockSchema = z
  .object({
    spaceId: z.string().uuid("Selecione o espaço."),
    startDate: dateSchema,
    endDate: dateSchema,
    reason: optionalText(200),
  })
  .refine((d) => d.endDate >= d.startDate, { message: "A data final deve ser igual ou posterior à inicial.", path: ["endDate"] });

export async function addBlockAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("reservas");
  const parsed = blockSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  if (!(await ownSpace(ctx.tenant.id, parsed.data.spaceId))) return { ok: false, error: "Espaço não encontrado." };
  const conflict = await db.execute<{ code: string }>(sql`
    SELECT code FROM reservations WHERE space_id = ${parsed.data.spaceId}
      AND status IN ('requested','awaiting_payment','confirmed')
      AND start_at < (${parsed.data.endDate}::date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo'
      AND end_at > ${parsed.data.startDate}::date::timestamp AT TIME ZONE 'America/Sao_Paulo'
    LIMIT 1`);
  if (conflict.rows[0]) return { ok: false, error: `Já existe a reserva ${conflict.rows[0].code} nesse período. Cancele-a antes de bloquear.` };
  await db.insert(blockedDates).values({ ...parsed.data, tenantId: ctx.tenant.id });
  return { ok: true, message: "Datas bloqueadas." };
}

export async function deleteBlockAction(id: string): Promise<ActionState> {
  const ctx = await requireTenant("reservas");
  const [gone] = await db.delete(blockedDates).where(and(eq(blockedDates.id, id), eq(blockedDates.tenantId, ctx.tenant.id))).returning({ spaceId: blockedDates.spaceId, startDate: blockedDates.startDate, endDate: blockedDates.endDate });
  if (gone) await notifyWaitlist(gone.spaceId, gone.startDate, gone.endDate);
  return { ok: true, message: "Bloqueio removido." };
}

export async function setOfferBasePriceAction(spaceId: string, offer: boolean): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  if (!(await ownSpace(ctx.tenant.id, spaceId))) return { ok: false, error: "Espaço não encontrado." };
  if (!offer) {
    const [{ n }] = await db.select({ n: count() }).from(priceRules).where(eq(priceRules.spaceId, spaceId));
    if (!Number(n)) return { ok: false, error: "Crie pelo menos uma opção de preço antes de esconder o valor base." };
  }
  await db.update(spaces).set({ offerBasePrice: offer }).where(and(eq(spaces.id, spaceId), eq(spaces.tenantId, ctx.tenant.id)));
  return { ok: true, message: offer ? "O valor base volta a aparecer na reserva." : "O valor base não aparece mais como opção." };
}

const feeSchema = z.object({
  label: z.string().trim().min(2, "Dê um nome, ex.: Taxa de limpeza.").max(60),
  price: moneySchema,
  charge: z.enum(["fixa", "pessoa", "dia"]),
  required: checkbox,
  refundable: checkbox,
  description: optionalText(160),
});

function feeValues(fd: FormData) {
  const parsed = feeSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: zodErrors(parsed.error) } as const;
  const d = parsed.data;
  const amountCents = toCents(d.price);
  if (amountCents <= 0) return { error: { ok: false, error: "Informe o valor.", fieldErrors: { price: "Informe o valor." } } as ActionState } as const;
  return { value: { label: d.label, amountCents, charge: d.charge, required: d.refundable ? true : d.required, refundable: d.refundable, description: d.description || null } } as const;
}

export async function addFeeAction(spaceId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  if (!(await ownSpace(ctx.tenant.id, spaceId))) return { ok: false, error: "Espaço não encontrado." };
  const r = feeValues(fd);
  if ("error" in r) return r.error!;
  const [{ n }] = await db.select({ n: count() }).from(spaceFees).where(eq(spaceFees.spaceId, spaceId));
  if (Number(n) >= 12) return { ok: false, error: "Limite de 12 taxas por espaço." };
  await db.insert(spaceFees).values({ spaceId, tenantId: ctx.tenant.id, sortOrder: Number(n), ...r.value });
  return { ok: true, message: "Taxa adicionada." };
}

export async function updateFeeAction(feeId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  const r = feeValues(fd);
  if ("error" in r) return r.error!;
  const res = await db.update(spaceFees).set(r.value).where(and(eq(spaceFees.id, feeId), eq(spaceFees.tenantId, ctx.tenant.id))).returning({ id: spaceFees.id });
  if (!res.length) return { ok: false, error: "Taxa não encontrada." };
  return { ok: true, message: "Taxa atualizada." };
}

export async function deleteFeeAction(feeId: string): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  await db.delete(spaceFees).where(and(eq(spaceFees.id, feeId), eq(spaceFees.tenantId, ctx.tenant.id)));
  return { ok: true, message: "Taxa removida." };
}
