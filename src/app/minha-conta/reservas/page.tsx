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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((r) => (
            <Link key={r.id} href={`/minha-conta/reservas/${r.id}`} className="card overflow-hidden transition hover:shadow-lift">
              <div className="relative aspect-[16/9] bg-canvas">{r.cover && <Image src={`/api/img/${r.cover}`} alt="" fill sizes="33vw" className="object-cover" unoptimized />}</div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2"><p className="truncate font-semibold">{r.spaceName}</p><StatusBadge status={r.status} /></div>
                <p className="mt-1 text-sm text-muted">{fmtDate(r.startAt)} – {fmtDate(r.endAt)} · {r.code}</p>
                <p className="mt-2 font-semibold">{brl(r.total)} <span className="text-sm font-normal text-muted">· pago {brl(r.paid)}</span></p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
