import { Shell, type NavItem } from "@/components/panel/shell";
import { requireSuperadmin } from "@/lib/auth";
import { logoutAction } from "@/app/(auth)/actions";
import { loadNotifications } from "@/lib/notifications-query";

const NAV: NavItem[] = [
  { href: "/admin", label: "Visão geral", icon: "dashboard", exact: true },
  { href: "/admin/empresas", label: "Empresas", icon: "building" },
  { href: "/admin/planos", label: "Planos", icon: "plans" },
  { href: "/admin/pagamentos", label: "Pagamentos SaaS", icon: "subscription" },
  { href: "/admin/espacos", label: "Espaços", icon: "spaces" },
  { href: "/admin/usuarios", label: "Usuários", icon: "clients" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSuperadmin();
  const notif = await loadNotifications({ userId: user.id });
  return (
    <Shell nav={NAV} subtitle="Super Admin" user={{ name: user.name, email: user.email }} roleLabel="Administrador geral" notifications={notif.items} unread={notif.unread} logoutAction={logoutAction} searchAction="/admin/empresas" searchPlaceholder="Buscar empresas..." notificationsHref="/admin">
      {children}
    </Shell>
  );
}
