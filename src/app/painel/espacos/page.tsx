import Image from "next/image";
import Link from "next/link";
import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { Home, ImageIcon, MapPin, Pencil, Users, BadgeDollarSign } from "lucide-react";
import { db } from "@/db";
import { spaces } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { NewSpaceDrawer } from "@/components/spaces/new-space-drawer";
import { CopyLinkButton } from "@/components/spaces/share-link";
import { appUrl } from "@/lib/mercadopago";
import { brl, cn, PRICE_KIND_LABEL, CATEGORIES } from "@/lib/utils";

export const metadata = { title: "Meus espaços" };

export default async function SpacesPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; novo?: string }> }) {
  const ctx = await requireTenant("espacos");
  const sp = await searchParams;
  const conds = [eq(spaces.tenantId, ctx.tenant.id)];
  if (sp.q) conds.push(or(ilike(spaces.name, `%${sp.q}%`), ilike(spaces.city, `%${sp.q}%`))!);
  if (sp.cat && CATEGORIES.includes(sp.cat)) conds.push(eq(spaces.category, sp.cat));
  const list = await db
    .select({
      id: spaces.id, name: spaces.name, category: spaces.category, city: spaces.city, state: spaces.state, capacity: spaces.capacity,
      basePriceCents: spaces.basePriceCents, priceKind: spaces.priceKind, status: spaces.status, slug: spaces.slug,
      cover: sql<string | null>`(SELECT id FROM space_images WHERE space_id = "spaces"."id" ORDER BY position LIMIT 1)`,
      photos: sql<number>`(SELECT count(*)::int FROM space_images WHERE space_id = "spaces"."id")`,
    })
    .from(spaces)
    .where(and(...conds))
    .orderBy(asc(spaces.status), desc(spaces.createdAt));
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(spaces).where(eq(spaces.tenantId, ctx.tenant.id));
  const limit = ctx.plan?.maxSpaces;
  const base = appUrl();
  const atLimit = Boolean(limit && total >= limit);
  const usedCats = CATEGORIES.filter((c) => c !== "Outro");

  return (
    <>
      <PageHeader
        title="Meus espaços"
        description={limit ? `${total} de ${limit} espaços do seu plano` : "Gerencie e cadastre os espaços para aluguel"}
        crumbs={[{ label: "Início", href: "/painel" }, { label: "Meus espaços" }]}
        actions={<NewSpaceDrawer disabledReason={atLimit ? `Limite de ${limit} espaços do plano atingido` : undefined} defaultOpen={sp.novo === "1"} />}
      />
      <form className="mb-4 flex flex-col gap-3 sm:flex-row" role="search">
        <input name="q" defaultValue={sp.q} placeholder="Buscar espaços pelo nome ou cidade..." className="input max-w-md" />
        {sp.cat && <input type="hidden" name="cat" value={sp.cat} />}
      </form>
      <div className="mb-6 flex flex-wrap gap-2">
        <Link href="/painel/espacos" className={cn("rounded-full border px-3 py-1 text-sm", !sp.cat ? "border-brand-200 bg-brand-50 text-brand-700" : "border-line bg-white text-muted hover:text-ink")}>Todos</Link>
        {usedCats.map((c) => (
          <Link key={c} href={`/painel/espacos?cat=${encodeURIComponent(c)}`} className={cn("rounded-full border px-3 py-1 text-sm", sp.cat === c ? "border-brand-200 bg-brand-50 text-brand-700" : "border-line bg-white text-muted hover:text-ink")}>
            {c}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Home}
            title={sp.q || sp.cat ? "Nenhum espaço encontrado" : "Cadastre seu primeiro espaço"}
            description={sp.q || sp.cat ? "Tente outro termo ou limpe os filtros." : "Com o espaço cadastrado, ele aparece no catálogo e você começa a receber pedidos de reserva."}
            action={!(sp.q || sp.cat) && <NewSpaceDrawer disabledReason={atLimit ? "Limite do plano atingido" : undefined} />}
          />
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => (
            <article key={s.id} className="card overflow-hidden">
              <div className="relative aspect-[16/10] bg-canvas">
                {s.cover ? (
                  <Image src={`/api/img/${s.cover}`} alt={s.name} fill sizes="(min-width:1280px) 33vw, 50vw" className="object-cover" unoptimized />
                ) : (
                  <div className="grid h-full place-items-center text-muted"><ImageIcon className="size-8" /></div>
                )}
                <Badge tone="navy" className="absolute top-3 left-3">{s.category}</Badge>
                <Badge tone={s.status === "active" ? "ok" : "neutral"} dot className="absolute top-3 right-3 bg-white">
                  {s.status === "active" ? "Ativo" : "Inativo"}
                </Badge>
              </div>
              <div className="p-4">
                <h3 className="text-[17px] font-semibold text-ink">{s.name}</h3>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><MapPin className="size-3.5" /> {s.city}-{s.state}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted"><Users className="size-3.5" /> Até {s.capacity} pessoas · {s.photos} fotos</p>
                <p className="mt-2 text-lg font-semibold text-brand-600">{brl(s.basePriceCents)} <span className="text-sm font-normal text-muted">/ {PRICE_KIND_LABEL[s.priceKind]}</span></p>
                <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                  <Link href={`/painel/espacos/${s.id}`} className={buttonClass({ variant: "secondary", size: "sm" })}><Pencil className="size-3.5" /> Editar</Link>
                  <Link href={`/painel/espacos/${s.id}#precos`} className={buttonClass({ variant: "secondary", size: "sm" })}><BadgeDollarSign className="size-3.5" /> Preços</Link>
                  <Link href={`/painel/espacos/${s.id}#fotos`} className={buttonClass({ variant: "secondary", size: "sm" })}><ImageIcon className="size-3.5" /> Fotos</Link>
                  {s.status === "active" && <CopyLinkButton url={`${base}/espacos/${s.slug}`} />}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
