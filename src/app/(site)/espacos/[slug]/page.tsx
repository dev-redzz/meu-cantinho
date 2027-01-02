import Link from "next/link";
import { baseOption, describeOption, isFixedPrice } from "@/lib/packages";
import { ShareButton } from "@/components/spaces/share-link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, asc, eq, gte, isNull } from "drizzle-orm";
import { BedDouble, Bath, Car, ChevronRight, Flame, MapPin, TreePalm, Users, Waves, Check, MessageCircle, Store, Star, ShieldCheck, Navigation } from "lucide-react";
import { db } from "@/db";
import { spaces, tenants, spaceImages, priceRules, plans, spaceFees, favorites, waitlist } from "@/db/schema";
import { spaceRating, spaceReviews, fmtRating } from "@/lib/reviews";
import { FEE_CHARGE_LABEL } from "@/lib/fees";
import { Stars } from "@/components/reviews/stars";
import { FavoriteButton } from "@/components/public/favorite-button";
import { WaitlistBox } from "@/components/public/waitlist-box";
import { getCurrentUser } from "@/lib/auth";
import { busyDays } from "@/lib/availability";
import { Gallery } from "@/components/public/gallery";
import { BookingWidget, AvailabilityCalendar } from "@/components/public/booking-widget";
import { Avatar } from "@/components/ui/avatar";
import { localDateISO, PRICE_KIND_LABEL, brl, whatsappHref } from "@/lib/utils";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const [row] = await db
    .select({ s: spaces, t: tenants, features: plans.features })
    .from(spaces)
    .innerJoin(tenants, eq(tenants.id, spaces.tenantId))
    .leftJoin(plans, eq(plans.id, tenants.planId))
    .where(and(eq(spaces.slug, slug), eq(spaces.status, "active"), eq(tenants.status, "active")))
    .limit(1);
  return row;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const row = await load((await params).slug);
  if (!row) return { title: "Espaço não encontrado" };
  const [cover] = await db.select({ id: spaceImages.id }).from(spaceImages).where(eq(spaceImages.spaceId, row.s.id)).orderBy(asc(spaceImages.position)).limit(1);
  const title = `${row.s.name} — ${row.s.city}-${row.s.state}`;
  const description = row.s.description.slice(0, 160);
  const images = cover ? [{ url: `/api/img/${cover.id}?og=1`, width: 1200, height: 630, alt: row.s.name }] : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/espacos/${row.s.slug}` },
    openGraph: { type: "website", siteName: "Meu Cantinho", locale: "pt_BR", title, description, url: `/espacos/${row.s.slug}`, images },
    twitter: { card: images ? "summary_large_image" : "summary", title, description },
  };
}

export default async function SpacePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const row = await load(slug);
  if (!row) notFound();
  const { s, t } = row;
  const today = localDateISO();
  const horizon = new Date(Date.now() + 365 * 86400_000);
  const [photos, rules, fees, busy, user, rating, revs] = await Promise.all([
    db.select({ id: spaceImages.id }).from(spaceImages).where(eq(spaceImages.spaceId, s.id)).orderBy(asc(spaceImages.position)),
    db.select().from(priceRules).where(eq(priceRules.spaceId, s.id)).orderBy(asc(priceRules.sortOrder), asc(priceRules.createdAt)),
    db.select().from(spaceFees).where(eq(spaceFees.spaceId, s.id)).orderBy(asc(spaceFees.sortOrder), asc(spaceFees.createdAt)),
    busyDays(s.id, new Date(), horizon),
    getCurrentUser(),
    spaceRating(s.id),
    spaceReviews(s.id, 12),
  ]);
  const isCustomer = user?.role === "customer";
  const [fav, mine] = isCustomer
    ? await Promise.all([
        db.select({ id: favorites.id }).from(favorites).where(and(eq(favorites.userId, user!.id), eq(favorites.spaceId, s.id))).limit(1),
        db.select({ id: waitlist.id, day: waitlist.day }).from(waitlist).where(and(eq(waitlist.userId, user!.id), eq(waitlist.spaceId, s.id), gte(waitlist.day, today), isNull(waitlist.notifiedAt))).orderBy(asc(waitlist.day)),
      ])
    : [[], []];
  const loginHref = `/entrar?tipo=cliente&next=${encodeURIComponent(`/espacos/${s.slug}`)}`;
  const hasPin = s.latitude != null && s.longitude != null;
  const exact = s.mapExact && (hasPin || !!s.address);
  const placeText = [exact ? s.address : null, s.neighborhood, `${s.city}-${s.state}`].filter(Boolean).join(", ");
  const mapQuery = exact && hasPin
    ? `${s.latitude},${s.longitude}`
    : [exact ? s.address : null, s.neighborhood, `${s.city} - ${s.state}`, "Brasil"].filter(Boolean).join(", ");
  const mapZoom = exact ? 16 : s.neighborhood ? 14 : 12;
  const amenities = [
    s.pool && { icon: Waves, label: "Piscina" },
    s.grill && { icon: Flame, label: "Churrasqueira" },
    s.parking && { icon: Car, label: "Estacionamento" },
    s.leisureArea && { icon: TreePalm, label: "Área de lazer" },
  ].filter(Boolean) as { icon: typeof Waves; label: string }[];
  const viewer = !user ? "guest" : user.role === "customer" ? "customer" : "staff";
  const hostPage = row.features?.publicPage;
  const wa = whatsappHref(t.whatsapp, `Olá! Vi o espaço ${s.name} no Meu Cantinho e gostaria de mais informações.`);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <nav aria-label="Trilha" className="flex flex-wrap items-center gap-1 text-sm text-muted">
        <Link href="/espacos" className="hover:text-ink">Espaços</Link><ChevronRight className="size-3.5" />
        <Link href={`/espacos?cidade=${encodeURIComponent(s.city)}`} className="hover:text-ink">{s.city}</Link><ChevronRight className="size-3.5" />
        <span className="text-ink">{s.name}</span>
      </nav>
      <div className="mt-3 flex items-start justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">{s.name}</h1>
        <div className="flex shrink-0 gap-2">
          <FavoriteButton spaceId={s.id} initial={fav.length > 0} loginHref={loginHref} />
          <ShareButton title={s.name} />
        </div>
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        {rating.count > 0 && (
          <a href="#avaliacoes" className="flex items-center gap-1 font-medium text-ink hover:underline">
            <Star className="size-4 fill-[#f5a524] text-[#f5a524]" /> {fmtRating(rating.avg)} <span className="font-normal text-muted">({rating.count} {rating.count === 1 ? "avaliação" : "avaliações"})</span>
          </a>
        )}
        <span className="flex items-center gap-1"><MapPin className="size-4" /> {s.neighborhood ? `${s.neighborhood}, ` : ""}{s.city}-{s.state}</span>
        <span>{s.category}</span>
        <span className="flex items-center gap-1"><Users className="size-4" /> até {s.capacity} pessoas</span>
      </p>
      <div className="mt-6"><Gallery photos={photos.map((p) => p.id)} name={s.name} /></div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <div className="flex items-center gap-4 border-b border-line pb-6">
            <Avatar name={t.name} className="size-12 text-sm" />
            <div>
              <h2 className="text-lg font-semibold">{s.category} em {s.city}, {s.state}</h2>
              <p className="text-sm text-muted">Anunciado por {t.name} · Capacidade até {s.capacity} pessoas{s.bedrooms ? ` · ${s.bedrooms} quartos` : ""}{s.bathrooms ? ` · ${s.bathrooms} banheiros` : ""}</p>
            </div>
          </div>

          <div className="grid gap-4 border-b border-line py-6 sm:grid-cols-3">
            <Feature icon={Users} title={`${s.capacity} pessoas`} text="Capacidade máxima" />
            {s.bedrooms > 0 && <Feature icon={BedDouble} title={`${s.bedrooms} quartos`} text="Para hospedagem" />}
            {s.bathrooms > 0 && <Feature icon={Bath} title={`${s.bathrooms} banheiros`} text="No espaço" />}
            <Feature icon={Store} title={`Entrada ${s.checkInTime}`} text={`Saída ${s.checkOutTime}`} />
          </div>

          {s.description && (
            <section className="border-b border-line py-6">
              <h2 className="text-xl font-semibold">Sobre este espaço</h2>
              <p className="mt-3 leading-relaxed whitespace-pre-line text-ink/90">{s.description}</p>
            </section>
          )}

          {(amenities.length > 0 || s.customAmenities.length > 0) && (
            <section className="border-b border-line py-6">
              <h2 className="text-xl font-semibold">O que este lugar oferece</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {amenities.map((a) => <li key={a.label} className="flex items-center gap-3"><a.icon className="size-5 text-navy-800" /> {a.label}</li>)}
                {s.customAmenities.map((a) => <li key={a} className="flex items-center gap-3"><Check className="size-5 text-navy-800" /> {a}</li>)}
              </ul>
            </section>
          )}

          {(rules.length > 0 || fees.length > 0) && (
            <section className="border-b border-line py-6">
              <h2 className="text-xl font-semibold">Valores</h2>
              <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
                {(s.offerBasePrice ? [baseOption(s), ...rules] : rules).map((r) => (
                  <li key={r.id} className="flex items-start justify-between gap-4 px-4 py-3.5 text-sm">
                    <span className="min-w-0">
                      <span className="block font-medium text-ink">{r.label}</span>
                      <span className="mt-0.5 block text-[13px] text-muted">{describeOption(r, s)}</span>
                      {r.description && <span className="mt-0.5 block text-[13px] text-muted">{r.description}</span>}
                    </span>
                    <span className="shrink-0 text-right">
                      <b className="block text-[15px] text-ink">{brl(r.priceCents)}</b>
                      <span className="text-xs text-muted">{isFixedPrice(r) && r.id !== "base" ? "valor fechado" : `por ${PRICE_KIND_LABEL[r.kind]}`}</span>
                    </span>
                  </li>
                ))}
              </ul>
              {fees.length > 0 && (
                <>
                  <h3 className="mt-6 text-base font-semibold">Taxas e caução</h3>
                  <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
                    {fees.map((f) => (
                      <li key={f.id} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 font-medium text-ink">{f.refundable && <ShieldCheck className="size-4 text-ok" />}{f.label}</span>
                          <span className="mt-0.5 block text-[13px] text-muted">{f.refundable ? "Caução: devolvida após o evento" : f.required ? "Incluída na reserva" : "Opcional"}{f.description ? ` · ${f.description}` : ""}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          <b className="block text-[15px] text-ink">{brl(f.amountCents)}</b>
                          <span className="text-xs text-muted">{FEE_CHARGE_LABEL[f.charge]}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}

          <section className="border-b border-line py-6">
            <h2 className="text-xl font-semibold">Disponibilidade</h2>
            <div className="mt-4"><AvailabilityCalendar busy={busy} today={today} /></div>
            <WaitlistBox spaceId={s.id} busy={busy} mine={mine} viewer={viewer} loginHref={loginHref} />
          </section>

          {s.showMap && (
            <section className="border-b border-line py-6">
              <h2 className="text-xl font-semibold">Onde fica</h2>
              <p className="mt-1 text-sm text-muted">
                {placeText}
                {!exact && " · localização aproximada. O endereço completo aparece depois da confirmação da reserva."}
              </p>
              <div className="mt-4 overflow-hidden rounded-2xl border border-line">
                <iframe
                  title={`Mapa da região de ${s.name}`}
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=${mapZoom}&output=embed`}
                  className="h-72 w-full sm:h-80"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
              {exact && (
                <a
                  href={hasPin ? `https://www.google.com/maps/dir/?api=1&destination=${s.latitude},${s.longitude}` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapQuery)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2 text-sm font-semibold text-ink transition hover:border-brand-400 hover:text-brand-700"
                >
                  <Navigation className="size-4" /> Como chegar
                </a>
              )}
            </section>
          )}

          {s.rules && (
            <section className="border-b border-line py-6">
              <h2 className="text-xl font-semibold">Regras de utilização</h2>
              <p className="mt-3 leading-relaxed whitespace-pre-line text-ink/90">{s.rules}</p>
            </section>
          )}
          {t.cancelPolicy && (
            <section className="border-b border-line py-6">
              <h2 className="text-xl font-semibold">Cancelamento</h2>
              <p className="mt-3 leading-relaxed whitespace-pre-line text-ink/90">{t.cancelPolicy}</p>
            </section>
          )}

          <section id="avaliacoes" className="scroll-mt-24 border-b border-line py-6">
            <h2 className="flex items-center gap-2 text-xl font-semibold">
              {rating.count > 0 ? <><Star className="size-5 fill-[#f5a524] text-[#f5a524]" /> {fmtRating(rating.avg)} · {rating.count} {rating.count === 1 ? "avaliação" : "avaliações"}</> : "Avaliações"}
            </h2>
            {revs.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Este espaço ainda não tem avaliações. Quem reserva pelo Meu Cantinho pode avaliar depois do evento.</p>
            ) : (
              <ul className="mt-5 grid gap-6 sm:grid-cols-2">
                {revs.map((r) => (
                  <li key={r.id}>
                    <div className="flex items-center gap-3">
                      <Avatar name={r.author} className="size-10 text-sm" />
                      <div>
                        <p className="text-sm font-semibold text-ink">{r.author}</p>
                        <p className="text-xs text-muted">{new Date(r.createdAt).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" })}</p>
                      </div>
                    </div>
                    <Stars value={r.rating} className="mt-2" />
                    {r.comment && <p className="mt-2 text-sm leading-relaxed text-ink/90">{r.comment}</p>}
                    {r.reply && <p className="mt-2 rounded-lg bg-canvas px-3 py-2 text-sm text-muted"><b className="text-ink">Resposta de {t.name}:</b> {r.reply}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="py-6">
            <h2 className="text-xl font-semibold">Sobre o proprietário</h2>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <Avatar name={t.name} className="size-14 text-base" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{t.name}</p>
                {hostPage && <Link href={`/anfitriao/${t.slug}`} className="text-sm text-muted underline-offset-2 hover:text-ink hover:underline">Ver todos os espaços</Link>}
                <p className="text-sm text-muted">{t.city ? `${t.city}-${t.state}` : `${s.city}-${s.state}`}</p>
                {t.about && <p className="mt-2 max-w-2xl text-sm text-ink/85">{t.about}</p>}
              </div>
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-medium hover:bg-canvas"><MessageCircle className="size-4" /> Tirar dúvidas</a>}
            </div>
          </section>
        </div>

        <aside id="reservar" className="scroll-mt-24 lg:sticky lg:top-24 lg:h-fit lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:overscroll-contain lg:rounded-2xl">
          <BookingWidget
            space={{ id: s.id, capacity: s.capacity, basePriceCents: s.basePriceCents, priceKind: s.priceKind, depositPercent: s.depositPercent, checkInTime: s.checkInTime, checkOutTime: s.checkOutTime, offerBasePrice: s.offerBasePrice }}
            options={rules}
            fees={fees}
            busy={busy}
            today={today}
            viewer={viewer}
            loginHref={loginHref}
          />
        </aside>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        {(() => {
          const offered = s.offerBasePrice || rules.length === 0 ? [baseOption(s), ...rules] : rules;
          const low = offered.reduce((m, r) => (r.priceCents < m.priceCents ? r : m), offered[0]!);
          return (
            <p className="text-lg font-semibold">
              {offered.length > 1 && <span className="mr-1 text-sm font-normal text-muted">a partir de</span>}
              {brl(low.priceCents)} {!(isFixedPrice(low) && low.id !== "base") && <span className="text-sm font-normal text-muted">/ {PRICE_KIND_LABEL[low.kind]}</span>}
            </p>
          );
        })()}
        <a href="#reservar" className="inline-flex h-11 items-center rounded-xl bg-brand-600 px-6 font-semibold text-white">Reservar</a>
      </div>
      <div className="h-16 lg:hidden" />
    </div>
  );
}

function Feature({ icon: Icon, title, text }: { icon: typeof Users; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-5 text-navy-800" />
      <div><p className="text-sm font-semibold">{title}</p><p className="text-xs text-muted">{text}</p></div>
    </div>
  );
}
