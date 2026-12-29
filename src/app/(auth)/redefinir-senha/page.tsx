import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/register-forms";

export const metadata = { title: "Nova senha" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell title="Criar nova senha" subtitle="Escolha uma senha que você não usa em outros sites">
      {token ? <ResetForm token={token} /> : (
        <p className="text-center text-sm text-muted">Link inválido. <Link href="/esqueci-senha" className="text-brand-600">Peça um novo</Link>.</p>
      )}
    </AuthShell>
  );
}
