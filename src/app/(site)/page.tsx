import Image from "next/image";
import Link from "next/link";
import { and, asc, desc, eq } from "drizzle-orm";
import { CalendarCheck, FileSignature, MessageCircle, Wallet, Home, Search, Send, PartyPopper } from "lucide-react";
import { db } from "@/db";
import { spaces, tenants, plans } from "@/db/schema";
import { SearchBar } from "@/components/public/search-bar";
import { SpaceCard } from "@/components/public/space-card";
import { buttonClass } from "@/components/ui/button";
import { publicSpaceFields, visibleSpaceConds, publicCities } from "@/lib/public-queries";
import { planFeatureList } from "@/lib/plans";
import { brl, CATEGORIES } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [latest, cities, planList] = await Promise.all([
    db.select(publicSpaceFields).from(spaces).innerJoin(tenants, eq(tenants.id, spaces.tenantId)).where(and(...visibleSpaceConds())).orderBy(desc(spaces.createdAt)).limit(8),
    publicCities(),
    db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.sortOrder)),
  ]);

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50/80 via-white to-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-12 pb-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-16 lg:pb-20">
          <div className="relative z-10">
            <h1 className="font-display text-[42px] leading-[1.02] font-bold tracking-tight text-navy-900 sm:text-6xl lg:text-[64px]">
              Encontre o espaço perfeito
              <span className="block text-brand-600">para o seu momento!</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">Chácaras, sítios, salões e muito mais, em um só lugar. Peça sua reserva direto ao proprietário, de forma rápida e organizada.</p>
            <SearchBar cities={cities} className="mt-8 lg:mr-[-120px]" />
          </div>
          <div className="relative h-[300px] sm:h-[400px] lg:h-[480px]">
            <div className="absolute inset-y-0 left-0 right-[-50vw] overflow-hidden rounded-l-[260px] sm:rounded-l-[320px]">
              <Image src="/img/hero.jpg" alt="Chácara com piscina e área gourmet" fill priority sizes="60vw" className="object-cover object-left" />
            </div>
            <div aria-hidden className="pointer-events-none absolute top-[-6%] bottom-[-6%] left-[-18px] w-[640px] rounded-l-[340px] border-y-0 border-r-0 border-l-[12px] border-solid border-brand-600" />
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-canvas/70">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-y-4 px-4 py-5 sm:px-6 lg:grid-cols-4">
          {[
            [Send, "Pedido sem compromisso"],
            [MessageCircle, "Contato direto com o proprietário"],
            [FileSignature, "Contrato e comprovantes"],
            [Wallet, "Pagamento combinado com quem aluga"],
          ].map(([Icon, label], i) => {
            const I = Icon as typeof Send;
            return (
              <div key={i} className="flex items-center justify-center gap-2.5 text-[15px] text-ink lg:border-r lg:border-line lg:last:border-0">
                <I className="size-5 text-brand-600" /> {label as string}
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-navy-900">Espaços disponíveis</h2>
            <span className="mt-2 block h-1 w-16 rounded-full bg-brand-600" />
          </div>
          {latest.length > 0 && <Link href="/espacos" className={buttonClass({ variant: "secondary", className: "rounded-full" })}>Ver todos os espaços</Link>}
        </div>
        {latest.length > 0 ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {latest.map((s) => <SpaceCard key={s.slug} s={s} />)}
          </div>
        ) : (
          <div className="mt-8 flex flex-col items-center rounded-3xl border border-dashed border-brand-200 bg-brand-50/40 px-6 py-16 text-center">
            <Home className="size-10 text-brand-600" />
            <h3 className="mt-4 text-xl font-semibold">Os primeiros espaços estão chegando</h3>
            <p className="mt-2 max-w-md text-muted">Tem uma chácara, sítio ou salão? Cadastre agora e apareça aqui para quem está procurando.</p>
            <Link href="/cadastro" className={buttonClass({ className: "mt-6 rounded-full" })}>Cadastrar meu espaço</Link>
          </div>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-navy-900">Procure por tipo</h2>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {CATEGORIES.filter((c) => c !== "Outro").map((c) => (
            <Link key={c} href={`/espacos?categoria=${encodeURIComponent(c)}`} className="rounded-full border border-line bg-white px-5 py-2.5 text-[15px] font-medium text-ink transition hover:border-brand-200 hover:bg-brand-50">{c}</Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <div className="grid gap-10 rounded-[28px] bg-navy-900 px-6 py-12 text-white sm:px-12 lg:grid-cols-[1fr_1.4fr] lg:items-center">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight">Reservar é simples</h2>
            <p className="mt-3 text-white/70">Do primeiro clique ao dia do evento, tudo fica registrado na sua área do cliente.</p>
          </div>
          <ol className="grid gap-5 sm:grid-cols-3">
            {[
              [Search, "Escolha o espaço", "Filtre por cidade, data, preço e número de convidados."],
              [CalendarCheck, "Solicite a data", "O proprietário recebe o pedido e responde com a confirmação."],
              [PartyPopper, "Aproveite", "Pague o sinal, receba contrato e comprovantes e curta o dia."],
            ].map(([Icon, title, text], i) => {
              const I = Icon as typeof Search;
              return (
                <li key={i} className="rounded-2xl bg-white/[0.06] p-5">
                  <span className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-full bg-brand-600 text-sm font-bold">{i + 1}</span><I className="size-5 text-brand-200" /></span>
                  <h3 className="mt-4 font-semibold">{title as string}</h3>
                  <p className="mt-1 text-sm text-white/65">{text as string}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {planList.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-navy-900">Para quem aluga espaços</h2>
            <p className="mt-3 text-muted">Calendário, reservas, pagamentos, contratos e relatórios em um painel feito para chácaras, sítios e salões. Teste grátis por 14 dias.</p>
          </div>
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {planList.map((p) => (
              <div key={p.id} className={p.slug === "profissional" ? "rounded-2xl border-2 border-brand-500 bg-brand-50/40 p-6" : "rounded-2xl border border-line bg-white p-6"}>
                <h3 className="text-lg font-semibold text-navy-900">Plano {p.name}</h3>
                <p className="mt-3 text-3xl font-semibold">{brl(p.priceCents)}<span className="text-base font-normal text-muted"> / mês</span></p>
                <ul className="mt-4 space-y-1.5 text-sm text-ink">{planFeatureList(p).slice(0, 6).map((f) => <li key={f}>· {f}</li>)}</ul>
                <Link href={`/cadastro?plano=${p.slug}`} className={buttonClass({ variant: p.slug === "profissional" ? "primary" : "secondary", className: "mt-6 w-full" })}>Começar teste grátis</Link>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
