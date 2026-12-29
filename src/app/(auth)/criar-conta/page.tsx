import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CalendarSearch, Home } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { CustomerRegisterForm } from "@/components/auth/register-forms";
import { GoogleButton } from "@/components/auth/google-button";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { googleConfigured } from "@/lib/mail";

export const metadata = { title: "Criar conta" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;

  if (sp.tipo !== "cliente" && !next) {
    return (
      <AuthShell title="Criar conta" subtitle="Como você quer usar o Meu Cantinho?">
        <div className="space-y-3">
          <Choice href="/criar-conta?tipo=cliente" icon={CalendarSearch} title="Quero reservar espaços" text="Encontre chácaras, sítios e salões, peça reservas e acompanhe pagamentos e contratos." />
          <Choice href="/cadastro" icon={Home} title="Tenho um espaço para alugar" text="Anuncie, receba pedidos e organize reservas e finanças. 14 dias grátis." />
        </div>
        <p className="mt-8 text-center text-sm text-muted">
          Já tem conta? <Link href="/entrar" className="font-medium text-brand-600 hover:text-brand-700">Entrar</Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell wide title="Crie sua conta" subtitle="Para reservar espaços e acompanhar pagamentos e contratos">
      <CustomerRegisterForm next={next} />
      {googleConfigured() && <GoogleButton tipo="cliente" />}
    </AuthShell>
  );
}

function Choice({ href, icon: Icon, title, text }: { href: string; icon: typeof Home; title: string; text: string }) {
  return (
    <Link href={href} className="group flex items-center gap-4 rounded-2xl border border-line p-5 transition hover:border-brand-500 hover:bg-brand-50/60 hover:shadow-soft">
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
        <Icon className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{text}</span>
      </span>
      <ArrowRight className="size-5 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
    </Link>
  );
}
