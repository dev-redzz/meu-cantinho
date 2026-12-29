import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { plans } from "@/db/schema";
import { AuthShell } from "@/components/auth/auth-shell";
import { OwnerRegisterForm } from "@/components/auth/register-forms";
import { GoogleButton } from "@/components/auth/google-button";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { googleConfigured } from "@/lib/mail";

export const metadata = { title: "Cadastre seu espaço" };

export default async function OwnerSignup({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const list = await db
    .select({ id: plans.id, name: plans.name, priceCents: plans.priceCents, description: plans.description, maxSpaces: plans.maxSpaces })
    .from(plans)
    .where(eq(plans.active, true))
    .orderBy(asc(plans.sortOrder));
  return (
    <AuthShell wide title="Cadastre seu espaço" subtitle="Crie sua conta de proprietário e comece a receber reservas">
      <OwnerRegisterForm plans={list} defaults={{ name: sp.nome, email: sp.email, plan: sp.plano }} />
      {googleConfigured() && !sp.email && <GoogleButton tipo="proprietario" label="Preencher com Google" />}
    </AuthShell>
  );
}
