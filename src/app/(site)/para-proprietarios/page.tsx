import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { CalendarRange, Wallet, FileText, QrCode, Globe, Users } from "lucide-react";
import { db } from "@/db";
import { plans } from "@/db/schema";
import { PlanCard } from "@/components/plans/plan-card";
import { buttonClass } from "@/components/ui/button";


export const metadata = { title: "Para proprietários" };
export const dynamic = "force-dynamic";

const FEATURES = [
  [CalendarRange, "Calendário sem conflitos", "Reservas e bloqueios num só calendário. O sistema não deixa duas reservas no mesmo período."],
  [Wallet, "Financeiro organizado", "Sinais, saldos, despesas e o que está previsto, recebido e pendente em cada mês."],
  [FileText, "Contratos em PDF", "Contrato de locação gerado com seus dados, os do cliente e as regras do espaço."],
  [QrCode, "Pix com QR Code", "O cliente paga pela sua chave Pix e envia o comprovante. Você confere e confirma com um clique."],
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
      <div id="planos" className="mt-24 scroll-mt-24 text-center">
        <h2 className="font-display text-3xl font-semibold text-navy-900 sm:text-4xl">Planos para cada tamanho</h2>
        <p className="mx-auto mt-3 max-w-xl text-muted">Comece com 14 dias grátis, sem cartão. Troque de plano quando quiser, direto no painel.</p>
      </div>
      <div className="mt-12 grid items-start gap-6 lg:grid-cols-3">
        {list.map((p) => (
          <PlanCard key={p.id} plan={p} popular={p.slug === "profissional"}>
            <Link href={`/cadastro?plano=${p.slug}`} className={buttonClass({ variant: p.slug === "profissional" ? "primary" : "secondary", size: "lg", className: "w-full" })}>Começar grátis no {p.name}</Link>
          </PlanCard>
        ))}
      </div>
      <p className="mt-6 text-center text-sm text-muted">Sem fidelidade. A mensalidade é paga por Pix, cartão ou boleto.</p>
    </div>
  );
}
