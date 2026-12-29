import Image from "next/image";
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
import { publicSpaceFields, visibleSpaceConds, publicCities } from "@/lib/public-queries";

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
    db.select(publicSpaceFields).from(spaces).innerJoin(tenants, eq(tenants.id, spaces.tenantId)).where(and(...visibleSpaceConds())).orderBy(desc(spaces.createdAt)).limit(8),
    publicCities(),
  ]);

  return (
    <>
      {/* Destaque */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 via-white to-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-10 pb-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-14 lg:pb-16">
          <div className="relative z-10">
            <h1 className="font-display text-[40px] leading-[1.04] font-bold tracking-tight text-navy-900 sm:text-[54px] xl:text-[60px]">
              Encontre o espaço perfeito <span className="text-brand-600">para o seu momento!</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">Chácaras, sítios, salões e casas de temporada em um só lugar. Veja fotos, preços e datas livres e peça sua reserva direto ao proprietário.</p>
                        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
              <span className="flex items-center gap-1.5"><Send className="size-4 text-brand-600" /> Pedido sem compromisso</span>
              <span className="flex items-center gap-1.5"><MessageCircle className="size-4 text-brand-600" /> Fale direto com o proprietário</span>
              <span className="flex items-center gap-1.5"><FileSignature className="size-4 text-brand-600" /> Contrato e comprovantes</span>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-[560px]">
            <svg aria-hidden viewBox="0 0 600 220" className="absolute -bottom-14 -left-10 w-[115%]" fill="none">
              <path d="M10 40 C 60 210 360 230 590 90" stroke="#0b5fe8" strokeWidth="14" strokeLinecap="round" />
            </svg>
            <div className="relative aspect-[4/3.4] overflow-hidden rounded-[32px] shadow-lift">
              <Image src="/img/hero.jpg" alt="Chácara com casa de telhado colonial, coqueiros e piscina" fill priority sizes="(min-width:1024px) 560px, 100vw" className="object-cover" />
            </div>
            <div className="absolute -bottom-5 left-6 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-lift">
              <span className="grid size-10 place-items-center rounded-xl bg-brand-600 text-white"><CalendarCheck className="size-5" /></span>
              <span>
                <span className="block text-sm font-semibold text-ink">Calendário sempre atualizado</span>
                <span className="block text-xs text-muted">Veja as datas livres antes de pedir</span>
              </span>
            </div>
          </div>
        </div>
        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-4 sm:px-6">
          <SearchBar cities={cities} />
        </div>
      </section>

      {/* Categorias */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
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
            {latest.map((s) => <SpaceCard key={s.slug} s={s} />)}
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

      {/* Para proprietários (compacto) */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex flex-col gap-6 rounded-[28px] border border-line bg-white p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-navy-900">Tem um espaço para alugar?</h2>
            <p className="mt-2 text-muted">Anuncie no Meu Cantinho e organize reservas, pagamentos e contratos em um painel só. Teste grátis por 14 dias.</p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink">
              <span className="flex items-center gap-1.5"><CalendarRange className="size-4 text-brand-600" /> Calendário sem conflitos</span>
              <span className="flex items-center gap-1.5"><Wallet className="size-4 text-brand-600" /> Controle de sinais e pagamentos</span>
              <span className="flex items-center gap-1.5"><BarChart3 className="size-4 text-brand-600" /> Relatórios financeiros</span>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href="/para-proprietarios" className={buttonClass({ variant: "secondary", size: "lg" })}>Ver planos</Link>
            <Link href="/cadastro" className={buttonClass({ size: "lg" })}>Cadastrar meu espaço</Link>
          </div>
        </div>
      </section>
    </>
  );
}
