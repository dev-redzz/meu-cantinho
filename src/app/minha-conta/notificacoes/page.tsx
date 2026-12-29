import { desc, eq } from "drizzle-orm";
import { CheckCheck } from "lucide-react";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireCustomer } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { NotificationList } from "@/components/panel/notification-list";
import { markAllReadAction } from "@/app/notification-actions";

export const metadata = { title: "Notificações" };

export default async function MyNotifications() {
  const user = await requireCustomer();
  const items = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(100);
  return (
    <>
      <PageHeader title="Notificações" crumbs={[{ label: "Início", href: "/minha-conta" }, { label: "Notificações" }]} actions={items.some((i) => !i.readAt) && <ConfirmAction action={markAllReadAction} size="md" icon={<CheckCheck className="size-4" />} label="Marcar todas como lidas" title="Marcar todas como lidas?" confirmLabel="Marcar" confirmVariant="primary" />} />
      <div className="card overflow-hidden"><NotificationList items={items} /></div>
    </>
  );
}
