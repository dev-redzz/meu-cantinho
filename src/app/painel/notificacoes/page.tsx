import { desc, eq } from "drizzle-orm";
import { CheckCheck } from "lucide-react";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { NotificationList } from "@/components/panel/notification-list";
import { markAllReadAction } from "@/app/notification-actions";

export const metadata = { title: "Notificações" };

export default async function NotificationsPage() {
  const ctx = await requireTenant();
  const items = await db.select().from(notifications).where(eq(notifications.tenantId, ctx.tenant.id)).orderBy(desc(notifications.createdAt)).limit(100);
  return (
    <>
      <PageHeader
        title="Notificações"
        crumbs={[{ label: "Início", href: "/painel" }, { label: "Notificações" }]}
        actions={items.some((i) => !i.readAt) && <ConfirmAction action={markAllReadAction} size="md" icon={<CheckCheck className="size-4" />} label="Marcar todas como lidas" title="Marcar todas como lidas?" confirmLabel="Marcar como lidas" confirmVariant="primary" />}
      />
      <div className="card overflow-hidden"><NotificationList items={items} /></div>
    </>
  );
}
