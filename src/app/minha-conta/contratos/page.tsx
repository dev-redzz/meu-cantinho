import { FileText } from "lucide-react";
import { requireCustomer } from "@/lib/auth";
import { myReservations } from "@/lib/customer-queries";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { brl, fmtDate } from "@/lib/utils";

export const metadata = { title: "Contratos" };

export default async function MyContracts() {
  const user = await requireCustomer();
  const list = (await myReservations(user.id)).filter((r) => r.contracts && ["awaiting_payment", "confirmed", "completed"].includes(r.status));
  return (
    <>
      <PageHeader title="Contratos" description="Contratos das reservas aprovadas pelos proprietários" crumbs={[{ label: "Início", href: "/minha-conta" }, { label: "Contratos" }]} />
      <div className="card">
        {list.length === 0 ? <EmptyState icon={FileText} title="Nenhum contrato disponível" description="O contrato fica disponível quando o proprietário aprova a sua reserva." /> : (
          <ul className="divide-y divide-line">
            {list.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <span className="flex items-start gap-3">
                  <FileText className="mt-0.5 size-5 text-bad" />
                  <span><span className="block font-medium">Contrato {r.code} · {r.spaceName}</span><span className="text-sm text-muted">{fmtDate(r.startAt)} – {fmtDate(r.endAt)} · {brl(r.total)}</span></span>
                </span>
                <span className="flex items-center gap-3"><StatusBadge status={r.status} /><a href={`/api/pdf/contrato/${r.id}`} target="_blank" className="text-sm font-medium text-brand-600">Baixar PDF</a></span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
