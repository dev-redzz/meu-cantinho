import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { CustomerRegisterForm } from "@/components/auth/register-forms";
import { GoogleButton } from "@/components/auth/google-button";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { googleConfigured } from "@/lib/mail";

export const metadata = { title: "Criar conta" };

export default async function CustomerSignup({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  return (
    <AuthShell wide title="Crie sua conta" subtitle="Acompanhe reservas, pagamentos e contratos">
      <CustomerRegisterForm next={next} />
      {googleConfigured() && <GoogleButton tipo="cliente" />}
    </AuthShell>
  );
}
