import Link from "next/link";
import { Bell, CalendarCheck, CircleDollarSign, Clock, XCircle, Inbox } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { cn, fmtDateTime } from "@/lib/utils";

const ICON: Record<string, typeof Bell> = {
  new_request: Inbox, confirmed: CalendarCheck, payment_received: CircleDollarSign, payment_pending: Clock, payment_review: CircleDollarSign,
  upcoming: Clock, cancel_requested: XCircle, canceled: XCircle,
};

export function NotificationList({ items }: { items: { id: string; type: string; title: string; body: string; link: string | null; createdAt: Date; readAt: Date | null }[] }) {
  if (!items.length) return <EmptyState icon={Bell} title="Nenhuma notificação" description="Avisos sobre reservas, pagamentos e cancelamentos aparecem aqui." />;
  return (
    <ul className="divide-y divide-line">
      {items.map((n) => {
        const Icon = ICON[n.type] ?? Bell;
        const inner = (
          <span className="flex gap-4 px-5 py-4">
            <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", n.readAt ? "bg-canvas text-muted" : "bg-brand-50 text-brand-600")}><Icon className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <span className={cn("block text-sm", n.readAt ? "text-ink" : "font-semibold text-ink")}>{n.title}</span>
              {n.body && <span className="block text-sm text-muted">{n.body}</span>}
              <span className="mt-0.5 block text-xs text-muted/80">{fmtDateTime(n.createdAt)}</span>
            </span>
            {!n.readAt && <span className="mt-2 size-2 rounded-full bg-brand-600" />}
          </span>
        );
        return <li key={n.id}>{n.link ? <Link href={n.link} className="block hover:bg-canvas">{inner}</Link> : inner}</li>;
      })}
    </ul>
  );
}
