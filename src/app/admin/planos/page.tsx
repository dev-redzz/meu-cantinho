import { asc, eq, sql } from "drizzle-orm";
import { Check } from "lucide-react";
import { db } from "@/db";
import { plans } from "@/db/schema";
import { requireSuperadmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { PlanButton } from "@/components/admin/forms";
import { planFeatureList } from "@/lib/plans";
import { brl, cn } from "@/lib/utils";

export const metadata = { title: "Planos" };

export default async function PlansAdmin() {
  await requireSuperadmin();
  const list = await db.select({ p: plans, tenants: sql<number>`(SELECT count(*)::int FROM tenants WHERE plan_id = "plans"."id")` }).from(plans).orderBy(asc(plans.sortOrder));
  void eq;
  return (
    <>
      <PageHeader title="Planos e assinaturas" description="Defina preços, limites e recursos de cada plano" crumbs={[{ label: "Administração", href: "/admin" }, { label: "Planos" }]} actions={<PlanButton />} />
      <div className="grid gap-5 lg:grid-cols-3">
        {list.map(({ p, tenants }) => (
          <div key={p.id} className={cn("card flex flex-col p-6", !p.active && "opacity-60")}>
            <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-navy-900">Plano {p.name}</h2>{p.active ? <Badge tone="ok">Ativo</Badge> : <Badge>Inativo</Badge>}</div>
            <p className="mt-1 text-sm text-muted">{p.description}</p>
            <p className="mt-4 text-3xl font-semibold">{brl(p.priceCents)} <span className="text-base font-normal text-muted">/ mês</span></p>
            <p className="mt-1 text-sm text-muted">{tenants} empresa(s) neste plano</p>
            <ul className="mt-4 flex-1 space-y-1.5 text-sm">{planFeatureList(p).map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ok" />{f}</li>)}</ul>
            <div className="mt-5"><PlanButton plan={p} /></div>
          </div>
        ))}
      </div>
    </>
  );
}
