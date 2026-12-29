import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { googleConfigured } from "@/lib/mail";

export const metadata = { title: "Entrar" };

const notices: Record<string, string> = {
  redefinida: "Senha redefinida. Entre com a nova senha.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const errorMsg = sp.erro === "google" ? "Não foi possível entrar com o Google. Tente novamente." : undefined;
  return (
    <AuthShell title="Acesse sua conta" subtitle="Entre para gerenciar seus espaços ou fazer reservas">
      {errorMsg && <p className="mb-4 rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad">{errorMsg}</p>}
      <LoginForm
        initialTab={sp.tipo === "cliente" ? "cliente" : "proprietario"}
        next={sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined}
        google={googleConfigured()}
        notice={sp.senha ? notices[sp.senha] : undefined}
      />
    </AuthShell>
  );
}
