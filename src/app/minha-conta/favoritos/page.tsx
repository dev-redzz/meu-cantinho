import Link from "next/link";
import { and, asc, desc, eq, gte, isNull } from "drizzle-orm";
import { BellRing, Heart } from "lucide-react";
import { db } from "@/db";
import { favorites, spaces, tenants, waitlist } from "@/db/schema";
import { requireCustomer } from "@/lib/auth";
import { publicSpaceFields, visibleSpaceConds } from "@/lib/public-queries";
import { PageHeader } from "@/components/ui/page-header";
import { SpaceCard } from "@/components/public/space-card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { localDateISO } from "@/lib/utils";

export const metadata = { title: "Favoritos" };

export default async function FavoritesPage() {
  const user = await requireCustomer();
  const [list, waits] = await Promise.all([
    db
      .select(publicSpaceFields)
      .from(favorites)
      .innerJoin(spaces, eq(spaces.id, favorites.spaceId))
      .innerJoin(tenants, eq(tenants.id, spaces.tenantId))
      .where(and(eq(favorites.userId, user.id), ...visibleSpaceConds()))
      .orderBy(desc(favorites.createdAt)),
    db
      .select({ id: waitlist.id, day: waitlist.day, name: spaces.name, slug: spaces.slug })
      .from(waitlist)
      .innerJoin(spaces, eq(spaces.id, waitlist.spaceId))
      .where(and(eq(waitlist.userId, user.id), gte(waitlist.day, localDateISO()), isNull(waitlist.notifiedAt)))
      .orderBy(asc(waitlist.day)),
  ]);
  return (
    <>
      <PageHeader title="Favoritos" description="Os espaços que você salvou e as datas em que está na lista de espera." crumbs={[{ label: "Início", href: "/minha-conta" }, { label: "Favoritos" }]} />
      {list.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Nenhum espaço salvo"
          description="Toque no coração de um espaço para guardar aqui e comparar depois."
          action={<Link href="/espacos" className={buttonClass()}>Ver espaços</Link>}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{list.map((s) => <SpaceCard key={s.slug} s={s} fav />)}</div>
      )}
      {waits.length > 0 && (
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><BellRing className="size-5 text-brand-600" /> Lista de espera</h2>
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-white">
            {waits.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <Link href={`/espacos/${w.slug}`} className="font-medium text-ink hover:text-brand-600">{w.name}</Link>
                <span className="text-muted">{new Date(`${w.day}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", timeZone: "UTC" })}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Avisamos por e-mail e aqui no Meu Cantinho se a data for liberada.</p>
        </section>
      )}
    </>
  );
}
