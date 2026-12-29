import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { plans } from "@/db/schema";
import { AuthShell } from "./auth-shell";
import { SignupTabs } from "./signup-tabs";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { googleConfigured } from "@/lib/mail";

export async function SignupView({ sp, tab }: { sp: Record<string, string | undefined>; tab: "proprietario" | "cliente" }) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  const list = await db
    .select({ id: plans.id, name: plans.name, priceCents: plans.priceCents, description: plans.description, maxSpaces: plans.maxSpaces })
    .from(plans)
    .where(eq(plans.active, true))
    .orderBy(asc(plans.sortOrder));
  return (
    <AuthShell wide title="Crie sua conta" subtitle="Escolha como você vai usar o Meu Cantinho">
      <SignupTabs
        initialTab={next ? "cliente" : tab}
        plans={list}
        defaults={{ name: sp.nome, email: sp.email, plan: sp.plano }}
        next={next}
        google={googleConfigured()}
      />
    </AuthShell>
  );
}
