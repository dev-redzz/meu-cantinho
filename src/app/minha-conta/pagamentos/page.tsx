import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Wallet, Receipt } from "lucide-react";
import { db } from "@/db";
import { payments, reservations, customers, spaces } from "@/db/schema";
import { requireCustomer } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { brl, fmtDate, KIND_LABEL, METHOD_LABEL } from "@/lib/utils";

export const metadata = { title: "Pagamentos" };

export default async function MyPayments() {
  const user = await requireCustomer();
  const rows = await db
    .select({ p: payments, code: reservations.code, rid: reservations.id, space: spaces.name })
    .from(payments)
    .innerJoin(reservations, eq(reservations.id, payments.reservationId))
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .innerJoin(spaces, eq(spaces.id, reservations.spaceId))
    .where(eq(customers.userId, user.id))
    .orderBy(desc(payments.paidAt));
  return (
    <>
      <PageHeader title="Pagamentos" crumbs={[{ label: "Início", href: "/minha-conta" }, { label: "Pagamentos" }]} />
      <div className="card overflow-x-auto p-2">
        {rows.length === 0 ? <EmptyState icon={Wallet} title="Nenhum pagamento" description="Pagamentos e comprovantes das suas reservas aparecem aqui." /> : (
          <table className="table-base min-w-[640px]">
            <thead><tr><th>Data</th><th>Reserva</th><th>Referente</th><th>Forma</th><th className="text-right">Valor</th><th>Situação</th><th /></tr></thead>
            <tbody>
              {rows.map(({ p, code, rid, space }) => (
                <tr key={p.id}>
                  <td>{fmtDate(p.paidAt)}</td>
                  <td><Link href={`/minha-conta/reservas/${rid}`} className="font-medium hover:text-brand-600">{space}</Link><span className="block text-xs text-muted">{code}</span></td>
                  <td>{KIND_LABEL[p.kind]}</td><td>{METHOD_LABEL[p.method]}</td><td className="text-right">{brl(p.amountCents)}</td>
                  <td>{p.status === "confirmed" ? <Badge tone="ok">Confirmado</Badge> : p.status === "pending_review" ? <Badge tone="warn">Em análise</Badge> : <Badge tone="bad">Recusado</Badge>}</td>
                  <td className="text-right">{p.status === "confirmed" && <a href={`/api/pdf/pagamento/${p.id}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600"><Receipt className="size-4" /> Recibo</a>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
