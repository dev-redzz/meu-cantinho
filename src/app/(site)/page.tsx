import Image from "next/image";
import { getCurrentUser } from "@/lib/auth";
import { favoriteIdsFor } from "@/lib/public-queries";
import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import {
  CalendarCheck, FileSignature, MessageCircle, Wallet, Home, Search, Send, PartyPopper, Trees, Tent, PartyPopper as Party,
  Building2, Volleyball, Palmtree, ArrowRight, CalendarRange, BarChart3,
} from "lucide-react";
import { db } from "@/db";
import { spaces, tenants } from "@/db/schema";
import { SearchBar } from "@/components/public/search-bar";
import { SpaceCard } from "@/components/public/space-card";
import { buttonClass } from "@/components/ui/button";
import { featuredSql, publicSpaceFields, visibleSpaceConds, publicCities } from "@/lib/public-queries";

export const dynamic = "force-dynamic";

const CATS = [
  { label: "Chácara", icon: Trees },
  { label: "Sítio", icon: Tent },
  { label: "Salão de festas", icon: Party },
  { label: "Casa de temporada", icon: Palmtree },
  { label: "Espaço para eventos", icon: Building2 },
  { label: "Quadra esportiva", icon: Volleyball },
];

export default async function HomePage() {
  const [latest, cities] = await Promise.all([
    db.select(publicSpaceFields).from(spaces).innerJoin(tenants, eq(tenants.id, spaces.tenantId)).where(and(...visibleSpaceConds())).orderBy(desc(featuredSql), desc(spaces.createdAt)).limit(8),
    publicCities(),
  ]);
  const user = await getCurrentUser();
  const favs = await favoriteIdsFor(user);
  const showFav = !user || user.role === "customer";

  return (
    <>
      {/* Destaque */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50/80 via-white to-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-12 pb-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-16 lg:pb-20">
          <div className="relative z-10">
            <h1 className="font-display text-[42px] leading-[1.02] font-bold tracking-tight text-navy-900 sm:text-6xl lg:text-[64px]">
              Encontre o espaço perfeito
              <span className="block text-brand-600">para o seu momento!</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">Chácaras, sítios, salões e muito mais, em um só lugar. Peça sua reserva direto ao proprietário, de forma rápida e organizada.</p>
            <SearchBar cities={cities} className="mt-8 lg:mr-[-150px]" />
          </div>
          <div className="relative h-[300px] sm:h-[400px] lg:h-[480px]">
            <div className="absolute inset-y-0 left-0 right-[-50vw] overflow-hidden rounded-l-[260px] sm:rounded-l-[320px]">
              <Image src="/img/hero.jpg" alt="Chácara com piscina e área gourmet" fill priority sizes="60vw" className="object-cover object-center" />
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


      {/* Categorias */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CATS.map((c) => (
            <Link key={c.label} href={`/espacos?categoria=${encodeURIComponent(c.label)}`} className="group flex flex-col items-center gap-2 rounded-2xl border border-line bg-white px-3 py-5 text-center transition hover:border-brand-200 hover:bg-brand-50">
              <c.icon className="size-7 text-navy-800 transition group-hover:text-brand-600" strokeWidth={1.6} />
              <span className="text-sm font-medium text-ink">{c.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Espaços */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-navy-900">Espaços disponíveis</h2>
            <p className="mt-1 text-muted">Os anúncios mais recentes da plataforma</p>
          </div>
          {latest.length > 0 && <Link href="/espacos" className={buttonClass({ variant: "secondary", className: "rounded-full" })}>Ver todos <ArrowRight className="size-4" /></Link>}
        </div>
        {latest.length > 0 ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {latest.map((s) => <SpaceCard key={s.slug} s={s} fav={showFav ? Boolean(favs?.has(s.id)) : undefined} />)}
          </div>
        ) : (
          <div className="mt-8 flex flex-col items-center rounded-3xl border border-dashed border-brand-200 bg-brand-50/40 px-6 py-14 text-center">
            <Home className="size-10 text-brand-600" />
            <h3 className="mt-4 text-xl font-semibold">Os primeiros espaços estão chegando</h3>
            <p className="mt-2 max-w-md text-muted">Tem uma chácara, sítio ou salão? Cadastre e apareça aqui para quem está procurando.</p>
            <Link href="/cadastro" className={buttonClass({ className: "mt-6 rounded-full" })}>Cadastrar meu espaço</Link>
          </div>
        )}
      </section>

      {/* Como funciona */}
      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <div className="grid gap-10 rounded-[28px] bg-navy-900 px-6 py-12 text-white sm:px-12 lg:grid-cols-[1fr_1.5fr] lg:items-center">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight">Reservar é simples</h2>
            <p className="mt-3 text-white/70">Do primeiro clique ao dia do evento, tudo fica registrado na sua área do cliente.</p>
            <Link href="/como-funciona" className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-brand-200 hover:text-white">Saiba mais <ArrowRight className="size-4" /></Link>
          </div>
          <ol className="grid gap-4 sm:grid-cols-3">
            {[
              [Search, "Escolha o espaço", "Filtre por cidade, data, preço e número de convidados."],
              [CalendarCheck, "Solicite a data", "O proprietário recebe o pedido e confirma a disponibilidade."],
              [PartyPopper, "Aproveite", "Pague o sinal, receba o contrato e curta o seu dia."],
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

      {/* Para proprietários */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-600 to-navy-900 px-6 py-10 text-white sm:px-12 sm:py-12">
          <div className="relative grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
            <div>
              <h2 className="font-display text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">Tem um espaço para alugar?</h2>
              <p className="mt-3 max-w-lg text-white/80">Anuncie no Meu Cantinho e cuide das reservas, dos pagamentos e dos contratos em um painel só. Teste grátis por 14 dias, sem cartão.</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/cadastro" className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-[15px] font-semibold text-navy-900 transition hover:bg-brand-50">Cadastrar meu espaço <ArrowRight className="size-4" /></Link>
                <Link href="/para-proprietarios" className="inline-flex h-12 items-center rounded-xl border border-white/30 px-6 text-[15px] font-medium text-white transition hover:bg-white/10">Ver planos</Link>
              </div>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {[
                [CalendarRange, "Calendário sem conflitos", "Reservas e bloqueios num só lugar"],
                [Wallet, "Pix com QR Code", "Comprovante e confirmação no painel"],
                [FileSignature, "Contratos prontos", "PDF com seus dados e regras"],
                [BarChart3, "Financeiro claro", "Previsto, recebido e pendente"],
              ].map(([Icon, title, text]) => {
                const I = Icon as typeof Wallet;
                return (
                  <li key={title as string} className="rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
                    <I className="size-5 text-white" />
                    <p className="mt-3 font-semibold">{title as string}</p>
                    <p className="mt-0.5 text-sm text-white/70">{text as string}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
