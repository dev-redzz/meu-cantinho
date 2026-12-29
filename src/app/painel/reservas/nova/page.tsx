import { asc, eq, inArray } from "drizzle-orm";
import { Home } from "lucide-react";
import { db } from "@/db";
import { spaces, priceRules, customers } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { ManualReservationForm } from "@/components/reservations/reservation-form";

export const metadata = { title: "Nova reserva" };

export default async function NewReservation({ searchParams }: { searchParams: Promise<{ espaco?: string; cliente?: string }> }) {
  const ctx = await requireTenant("reservas");
  const sp = await searchParams;
  const list = await db.select().from(spaces).where(eq(spaces.tenantId, ctx.tenant.id)).orderBy(asc(spaces.name));
  const rules = list.length ? await db.select().from(priceRules).where(inArray(priceRules.spaceId, list.map((s) => s.id))) : [];
  const custs = await db.select({ id: customers.id, name: customers.name, phone: customers.phone }).from(customers).where(eq(customers.tenantId, ctx.tenant.id)).orderBy(asc(customers.name));
  return (
    <>
      <PageHeader title="Nova reserva" description="Registre uma reserva feita por telefone, WhatsApp ou pessoalmente." crumbs={[{ label: "Início", href: "/painel" }, { label: "Calendário e reservas", href: "/painel/reservas" }, { label: "Nova reserva" }]} />
      {list.length === 0 ? (
        <div className="card"><EmptyState icon={Home} title="Nenhum espaço cadastrado" description="Cadastre um espaço antes de registrar reservas." action={<ButtonLink href="/painel/espacos?novo=1">Cadastrar espaço</ButtonLink>} /></div>
      ) : (
        <ManualReservationForm
          defaultSpace={list.find((s) => s.id === sp.espaco)?.id}
          customers={custs}
          spaces={list.map((s) => ({ id: s.id, name: s.name, capacity: s.capacity, basePriceCents: s.basePriceCents, priceKind: s.priceKind, depositPercent: s.depositPercent, checkInTime: s.checkInTime, checkOutTime: s.checkOutTime, rules: rules.filter((r) => r.spaceId === s.id).map((r) => ({ id: r.id, label: r.label, kind: r.kind, priceCents: r.priceCents })) }))}
        />
      )}
    </>
  );
}
