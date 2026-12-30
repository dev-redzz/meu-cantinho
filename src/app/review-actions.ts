"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { customers, reservations, reviews, spaces } from "@/db/schema";
import { requireCustomer, requireTenant } from "@/lib/auth";
import { type ActionState, formObject, isUniqueViolation, zodErrors } from "@/lib/actions";
import { notifyTenant } from "@/lib/notify";
import { rateLimit } from "@/lib/rate-limit";
import { canReview } from "@/lib/reviews";
import { clientInfo } from "@/lib/request";

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Escolha de 1 a 5 estrelas.").max(5, "Escolha de 1 a 5 estrelas."),
  comment: z.string().trim().max(1000, "Use até 1000 caracteres.").optional().default(""),
});

export async function submitReviewAction(reservationId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireCustomer();
  const parsed = reviewSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  if (!(await rateLimit(`review:${user.id}:${(await clientInfo()).ip}`, 10, 3600))) return { ok: false, error: "Muitas tentativas. Tente mais tarde." };
  const [r] = await db
    .select({ id: reservations.id, tenantId: reservations.tenantId, spaceId: reservations.spaceId, status: reservations.status, endAt: reservations.endAt, code: reservations.code, space: spaces.name })
    .from(reservations)
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
    .where(and(eq(reservations.id, reservationId), eq(customers.userId, user.id)))
    .limit(1);
  if (!r) return { ok: false, error: "Reserva não encontrada." };
  if (!canReview(r)) return { ok: false, error: "Você pode avaliar depois que o evento terminar." };
  const first = user.name.trim().split(/\s+/);
  const authorName = first.length > 1 ? `${first[0]} ${first.at(-1)![0]}.` : first[0]!;
  try {
    await db.insert(reviews).values({ tenantId: r.tenantId, spaceId: r.spaceId, reservationId: r.id, userId: user.id, authorName, rating: parsed.data.rating, comment: parsed.data.comment });
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, error: "Esta reserva já foi avaliada." };
    throw e;
  }
  await notifyTenant(r.tenantId, { type: "review", title: `Nova avaliação: ${"★".repeat(parsed.data.rating)}`, body: `${r.space} · ${authorName}`, link: `/painel/espacos/${r.spaceId}#avaliacoes` });
  return { ok: true, message: "Obrigado pela avaliação!" };
}

export async function replyReviewAction(reviewId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireTenant("espacos");
  const reply = String(fd.get("reply") ?? "").trim();
  if (reply.length > 1000) return { ok: false, error: "Use até 1000 caracteres." };
  const res = await db
    .update(reviews)
    .set({ reply: reply || null, repliedAt: reply ? new Date() : null })
    .where(and(eq(reviews.id, reviewId), eq(reviews.tenantId, ctx.tenant.id)))
    .returning({ id: reviews.id });
  if (!res.length) return { ok: false, error: "Avaliação não encontrada." };
  return { ok: true, message: reply ? "Resposta publicada." : "Resposta removida." };
}
