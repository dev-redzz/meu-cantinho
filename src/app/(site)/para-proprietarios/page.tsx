import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { Check, CalendarRange, Wallet, FileText, BellRing, Globe, Users } from "lucide-react";
import { db } from "@/db";
import { plans } from "@/db/schema";
import { planFeatureList } from "@/lib/plans";
import { buttonClass } from "@/components/ui/button";
import { brl, cn } from "@/lib/utils";

export const metadata = { title: "Para proprietários" };
export const dynamic = "force-dynamic";

const FEATURES = [
  [CalendarRange, "Calendário sem conflitos", "Reservas e bloqueios num só calendário. O sistema não deixa duas reservas no mesmo período."],
  [Wallet, "Financeiro organizado", "Sinais, saldos, despesas e o que está previsto, recebido e pendente em cada mês."],
  [FileText, "Contratos em PDF", "Contrato de locação gerado com seus dados, os do cliente e as regras do espaço."],
  [BellRing, "Pix e cartão com confirmação automática", "Conecte seu Mercado Pago: o cliente paga pelo QR Code e a reserva se confirma sozinha."],
  [Globe, "Vitrine pública", "Seus espaços no catálogo do Meu Cantinho, com página própria para divulgar."],
  [Users, "Equipe com permissões", "Funcionários acessam só o que você liberar."],
] as const;

export default async function OwnersPage() {
  const list = await db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.sortOrder));
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-navy-900 sm:text-5xl">Seu espaço alugado com menos planilha e mais agenda cheia</h1>
        <p className="mt-4 text-lg text-muted">Divulgue, receba pedidos e cuide das reservas e do dinheiro em um painel feito para chácaras, sítios, salões e casas de temporada.</p>
        <Link href="/cadastro" className={buttonClass({ size: "lg", className: "mt-6" })}>Começar 14 dias grátis</Link>
      </div>
      <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(([Icon, title, text]) => (
          <div key={title} className="rounded-2xl border border-line p-6">
            <Icon className="size-6 text-brand-600" />
            <h2 className="mt-4 font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted">{text}</p>
          </div>
        ))}
      </div>
      <h2 className="mt-20 font-display text-3xl font-semibold text-navy-900">Planos</h2>
      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        {list.map((p) => (
          <div key={p.id} className={cn("flex flex-col rounded-2xl border p-6", p.slug === "profissional" ? "border-2 border-brand-500 bg-brand-50/40" : "border-line")}>
            <h3 className="text-lg font-semibold text-navy-900">Plano {p.name}</h3>
            <p className="mt-1 text-sm text-muted">{p.description}</p>
            <p className="mt-4 text-3xl font-semibold">{brl(p.priceCents)}<span className="text-base font-normal text-muted"> / mês</span></p>
            <ul className="mt-5 flex-1 space-y-2 text-sm">{planFeatureList(p).map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ok" />{f}</li>)}</ul>
            <Link href={`/cadastro?plano=${p.slug}`} className={buttonClass({ variant: p.slug === "profissional" ? "primary" : "secondary", className: "mt-6" })}>Escolher {p.name}</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
