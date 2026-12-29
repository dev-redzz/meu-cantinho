import { requireCustomer } from "@/lib/auth";
import { loadNotifications } from "@/lib/notifications-query";
import { logoutAction } from "@/app/(auth)/actions";
import { CustomerShell } from "@/components/customer/customer-shell";

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireCustomer();
  const notif = await loadNotifications({ userId: user.id });
  return (
    <CustomerShell user={{ name: user.name, email: user.email }} notifications={notif.items} unread={notif.unread} logoutAction={logoutAction}>
      {children}
    </CustomerShell>
  );
}
