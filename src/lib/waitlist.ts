import "server-only";
import { and, eq, gte, isNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { spaces, users, waitlist } from "@/db/schema";
import { busyDays } from "./availability";
import { appUrl } from "./mercadopago";
import { sendEmail } from "./mail";
import { notifyUser } from "./notify";
import { localDateISO } from "./utils";

const fmtDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", timeZone: "UTC" });

/** Avisa quem está na lista de espera quando dias do período ficam livres. */
export async function notifyWaitlist(spaceId: string, from: Date | string, to: Date | string) {
  try {
    const a = typeof from === "string" ? from : localDateISO(from);
    const b = typeof to === "string" ? to : localDateISO(to);
    const start = a < localDateISO() ? localDateISO() : a;
    if (b < start) return 0;
    const rows = await db
      .select({ id: waitlist.id, day: waitlist.day, userId: waitlist.userId, email: users.email, name: users.name, space: spaces.name, slug: spaces.slug })
      .from(waitlist)
      .innerJoin(users, eq(users.id, waitlist.userId))
      .innerJoin(spaces, eq(spaces.id, waitlist.spaceId))
      .where(and(eq(waitlist.spaceId, spaceId), gte(waitlist.day, start), lte(waitlist.day, b), isNull(waitlist.notifiedAt)));
    if (!rows.length) return 0;
    const busy = new Set(await busyDays(spaceId, new Date(`${start}T00:00:00-03:00`), new Date(`${b}T23:59:59-03:00`)));
    let n = 0;
    for (const w of rows) {
      if (busy.has(w.day)) continue;
      const claimed = await db.update(waitlist).set({ notifiedAt: new Date() }).where(and(eq(waitlist.id, w.id), isNull(waitlist.notifiedAt))).returning({ id: waitlist.id });
      if (!claimed.length) continue;
      const link = `${appUrl()}/espacos/${w.slug}`;
      const title = `Data liberada: ${w.space}`;
      const body = `${fmtDay(w.day)} ficou livre. Corra para pedir a reserva antes de outra pessoa.`;
      await notifyUser(w.userId, { type: "waitlist", title, body, link: `/espacos/${w.slug}` });
      await sendEmail(
        w.email,
        title,
        `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0e1a3a;font-size:15px;line-height:1.6"><p>Olá, ${w.name.split(" ")[0]}!</p><p>A data que você queria em <b>${w.space}</b> (${fmtDay(w.day)}) acabou de ficar livre.</p><p style="margin:24px 0"><a href="${link}" style="background:#0b5fe8;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Pedir a reserva</a></p><p style="font-size:12px;color:#8a94a8">Você recebeu este aviso porque entrou na lista de espera no Meu Cantinho.</p></div>`,
      );
      n++;
    }
    return n;
  } catch (e) {
    console.error("Lista de espera:", e);
    return 0;
  }
}
