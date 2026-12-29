import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { MapPin, MessageCircle, Mail } from "lucide-react";
import { db } from "@/db";
import { tenants, plans, spaces } from "@/db/schema";
import { SpaceCard } from "@/components/public/space-card";
import { Avatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { publicSpaceFields } from "@/lib/public-queries";
import { whatsappHref } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [row] = await db.select({ t: tenants, features: plans.features }).from(tenants).leftJoin(plans, eq(plans.id, tenants.planId)).where(eq(tenants.slug, slug)).limit(1);
  if (!row || row.t.status !== "active" || row.features?.publicPage === false) notFound();
  const t = row.t;
  const list = await db.select(publicSpaceFields).from(spaces).where(and(eq(spaces.tenantId, t.id), eq(spaces.status, "active"))).orderBy(desc(spaces.createdAt));
  const wa = whatsappHref(t.whatsapp, `Olá! Encontrei seus espaços no Meu Cantinho.`);
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl bg-gradient-to-br from-navy-900 to-navy-700 p-8 text-white sm:p-10">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={t.name} className="size-16 bg-white text-lg text-navy-900" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-semibold tracking-tight">{t.name}</h1>
            {t.city && <p className="mt-1 flex items-center gap-1.5 text-white/75"><MapPin className="size-4" /> {t.city}-{t.state}</p>}
          </div>
          <div className="flex gap-2">
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "secondary" })}><MessageCircle className="size-4" /> WhatsApp</a>}
            <a href={`mailto:${t.email}`} className={buttonClass({ variant: "outline", className: "border-white/30 bg-transparent text-white hover:bg-white/10" })}><Mail className="size-4" /> E-mail</a>
          </div>
        </div>
        {t.about && <p className="mt-6 max-w-3xl leading-relaxed text-white/85">{t.about}</p>}
      </div>
      <h2 className="mt-12 font-display text-2xl font-semibold text-navy-900">{list.length} {list.length === 1 ? "espaço" : "espaços"} para alugar</h2>
      {list.length ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{list.map((s) => <SpaceCard key={s.slug} s={s} />)}</div>
      ) : (
        <p className="mt-4 text-muted">Nenhum espaço publicado no momento.</p>
      )}
    </div>
  );
}
