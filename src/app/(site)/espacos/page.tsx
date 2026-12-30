import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { favoriteIdsFor } from "@/lib/public-queries";
import { FilterDateField } from "@/components/public/date-field";
import { SearchX, SlidersHorizontal } from "lucide-react";
import { SpaceCard } from "@/components/public/space-card";
import { buttonClass } from "@/components/ui/button";
import { searchSpaces, publicCities, type CatalogFilters } from "@/lib/public-queries";
import { CATEGORIES, cn, fmtDate } from "@/lib/utils";

export const metadata = { title: "Espaços para alugar" };
export const dynamic = "force-dynamic";

export default async function Catalog({ searchParams }: { searchParams: Promise<CatalogFilters> }) {
  const f = await searchParams;
  const [{ rows, total, page, pages }, cities, user] = await Promise.all([searchSpaces(f), publicCities(), getCurrentUser()]);
  const favs = await favoriteIdsFor(user);
  const showFav = !user || user.role === "customer";
  const qs = (patch: Partial<CatalogFilters>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...f, ...patch })) if (v) p.set(k, String(v));
    return `/espacos?${p.toString()}`;
  };
  const active = Boolean(f.cidade || f.categoria || f.min || f.max || f.pessoas || f.data);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">{f.categoria ? `${f.categoria} para alugar` : "Espaços para alugar"}{f.cidade ? ` em ${f.cidade}` : ""}</h1>
      <p className="mt-2 text-muted">{total} {total === 1 ? "espaço encontrado" : "espaços encontrados"}{f.data ? ` livres em ${fmtDate(f.data)}` : ""}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside>
          <form className="card space-y-4 p-5 lg:sticky lg:top-24" action="/espacos">
            <p className="flex items-center gap-2 font-semibold"><SlidersHorizontal className="size-4" /> Filtros</p>
            <div>
              <label htmlFor="cidade" className="label">Cidade</label>
              <input id="cidade" name="cidade" list="cat-cities" defaultValue={f.cidade} className="input" placeholder="Qualquer cidade" />
              <datalist id="cat-cities">{cities.map((c) => <option key={`${c.city}${c.state}`} value={c.city}>{c.city}-{c.state}</option>)}</datalist>
            </div>
            <div>
              <label htmlFor="categoria" className="label">Categoria</label>
              <select id="categoria" name="categoria" defaultValue={f.categoria ?? ""} className="input">
                <option value="">Todas</option>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="data" className="label">Data livre</label>
              <FilterDateField id="data" name="data" defaultValue={f.data} />
            </div>
            <div>
              <label htmlFor="pessoas" className="label">Pessoas</label>
              <input id="pessoas" type="number" min={1} name="pessoas" defaultValue={f.pessoas} className="input" placeholder="Capacidade mínima" />
            </div>
            <fieldset>
              <legend className="label">Preço (R$)</legend>
              <div className="grid grid-cols-2 gap-2">
                <input aria-label="Preço mínimo" type="number" min={0} name="min" defaultValue={f.min} className="input" placeholder="Mín." />
                <input aria-label="Preço máximo" type="number" min={0} name="max" defaultValue={f.max} className="input" placeholder="Máx." />
              </div>
            </fieldset>
            <div>
              <label htmlFor="ordem" className="label">Ordenar por</label>
              <select id="ordem" name="ordem" defaultValue={f.ordem ?? ""} className="input">
                <option value="">Relevância</option>
                <option value="recentes">Mais recentes</option>
                <option value="menor">Menor preço</option>
                <option value="maior">Maior preço</option>
              </select>
            </div>
            <button className={buttonClass({ className: "w-full" })}>Aplicar filtros</button>
            {active && <Link href="/espacos" className="block text-center text-sm font-medium text-brand-600">Limpar filtros</Link>}
          </form>
        </aside>
        <section>
          {rows.length === 0 ? (
            <div className="card flex flex-col items-center px-6 py-16 text-center">
              <SearchX className="size-10 text-muted" />
              <h2 className="mt-4 text-lg font-semibold">Nenhum espaço com esses filtros</h2>
              <p className="mt-1 max-w-sm text-sm text-muted">Experimente outra data, aumente a faixa de preço ou procure em cidades próximas.</p>
              {active && <Link href="/espacos" className={buttonClass({ variant: "outline", className: "mt-5" })}>Ver todos os espaços</Link>}
            </div>
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{rows.map((s) => <SpaceCard key={s.slug} s={s} fav={showFav ? Boolean(favs?.has(s.id)) : undefined} />)}</div>
              {pages > 1 && (
                <nav className="mt-10 flex justify-center gap-2" aria-label="Paginação">
                  {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                    <Link key={n} href={qs({ pagina: String(n) })} aria-current={n === page ? "page" : undefined} className={cn("grid size-10 place-items-center rounded-lg border text-sm", n === page ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white hover:bg-canvas")}>{n}</Link>
                  ))}
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
