import Image from "next/image";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { requireCustomer } from "@/lib/auth";
import { myReservations } from "@/lib/customer-queries";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { brl, fmtDate } from "@/lib/utils";

export const metadata = { title: "Minhas reservas" };

export default async function MyReservations() {
  const user = await requireCustomer();
  const list = await myReservations(user.id);
  return (
    <>
      <PageHeader title="Minhas reservas" crumbs={[{ label: "Início", href: "/minha-conta" }, { label: "Minhas reservas" }]} />
      {list.length === 0 ? (
        <div className="card"><EmptyState icon={CalendarDays} title="Nenhuma reserva" description="Suas solicitações e reservas aparecem aqui." action={<Link href="/espacos" className={buttonClass({})}>Ver espaços</Link>} /></div>
      ) : (
        <div className="space-y-10">
          {[
            ["Próximas", list.filter((r) => ["requested", "awaiting_payment", "confirmed"].includes(r.status) && r.endAt.getTime() > Date.now()).reverse()],
            ["Anteriores e canceladas", list.filter((r) => !(["requested", "awaiting_payment", "confirmed"].includes(r.status) && r.endAt.getTime() > Date.now()))],
          ].map(([title, items]) => {
            const rows = items as typeof list;
            if (!rows.length) return null;
            return (
              <section key={title as string}>
                <h2 className="mb-4 text-lg font-semibold">{title as string} <span className="text-sm font-normal text-muted">({rows.length})</span></h2>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {rows.map((r) => (
                    <Link key={r.id} href={`/minha-conta/reservas/${r.id}`} className="group card overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift">
                      <div className="relative aspect-[16/9] bg-canvas">
                        {r.cover && <Image src={`/api/img/${r.cover}`} alt="" fill sizes="33vw" className="object-cover" unoptimized />}
                        <span className="absolute top-3 left-3"><StatusBadge status={r.status} /></span>
                      </div>
                      <div className="p-4">
                        <p className="truncate text-[17px] font-semibold group-hover:text-brand-600">{r.spaceName}</p>
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><CalendarDays className="size-3.5" /> {fmtDate(r.startAt)} – {fmtDate(r.endAt)}</p>
                        <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-sm">
                          <span className="text-muted">{r.code}</span>
                          <span className="font-semibold tabular-nums">{brl(r.total)}</span>
                        </div>
                        {r.total > r.paid && r.status !== "canceled" && r.status !== "requested" && <p className="mt-1 text-right text-xs text-warn">Falta {brl(r.total - r.paid)}</p>}
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
