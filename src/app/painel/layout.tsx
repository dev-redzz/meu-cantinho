import Link from "next/link";
import { and, count, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { reservations, payments } from "@/db/schema";
import { Shell, type NavItem } from "@/components/panel/shell";
import { requireTenant, can } from "@/lib/auth";
import { logoutAction } from "@/app/(auth)/actions";
import { loadNotifications } from "@/lib/notifications-query";
import { fmtDate } from "@/lib/utils";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireTenant();
  const [notif, [{ pending }], [{ receipts }]] = await Promise.all([
    loadNotifications({ tenantId: ctx.tenant.id }),
    db.select({ pending: count() }).from(reservations).where(and(eq(reservations.tenantId, ctx.tenant.id), eq(reservations.status, "requested"))),
    db.select({ receipts: count() }).from(payments).where(and(eq(payments.tenantId, ctx.tenant.id), inArray(payments.status, ["pending_review"]))),
  ]);

  const nav: NavItem[] = [{ href: "/painel", label: "Dashboard", icon: "dashboard", exact: true }];
  if (can(ctx, "espacos")) nav.push({ href: "/painel/espacos", label: "Meus espaços", icon: "spaces" });
  if (can(ctx, "reservas")) nav.push({ href: "/painel/reservas", label: "Calendário e reservas", icon: "calendar", badge: Number(pending) || undefined });
  if (can(ctx, "clientes")) nav.push({ href: "/painel/clientes", label: "Clientes", icon: "clients" });
  if (can(ctx, "financeiro")) nav.push({ href: "/painel/financeiro", label: "Financeiro e contratos", icon: "finance", badge: Number(receipts) || undefined });
  nav.push({ href: "/painel/notificacoes", label: "Notificações", icon: "bell", badge: notif.unread || undefined });
  if (ctx.user.role === "owner") {
    if (ctx.features.staff) nav.push({ href: "/painel/equipe", label: "Equipe", icon: "team" });
    nav.push({ href: "/painel/assinatura", label: "Assinatura", icon: "subscription" });
  }
  if (can(ctx, "configuracoes")) nav.push({ href: "/painel/configuracoes", label: "Configurações", icon: "settings" });

  const t = ctx.tenant;
  let banner: React.ReactNode = null;
  if (t.subscriptionStatus === "trial" && t.trialEndsAt) {
    const expired = t.trialEndsAt < new Date();
    banner = (
      <div className={expired ? "bg-warn-bg px-6 py-2.5 text-center text-sm text-warn" : "bg-brand-50 px-6 py-2.5 text-center text-sm text-navy-800"}>
        {expired ? "Seu período de teste terminou." : `Você está no período de teste até ${fmtDate(t.trialEndsAt)}.`}{" "}
        {ctx.user.role === "owner" && <Link href="/painel/assinatura" className="font-semibold underline">Ver assinatura</Link>}
      </div>
    );
  } else if (t.subscriptionStatus === "past_due") {
    banner = <div className="bg-warn-bg px-6 py-2.5 text-center text-sm text-warn">Há uma mensalidade em aberto. Regularize para evitar a suspensão da conta.</div>;
  }

  return (
    <Shell
      nav={nav}
      subtitle="Painel do Proprietário"
      user={{ name: ctx.user.name, email: ctx.user.email }}
      roleLabel={ctx.user.role === "owner" ? "Proprietário" : "Equipe"}
      notifications={notif.items}
      unread={notif.unread}
      logoutAction={logoutAction}
      searchAction="/painel/busca"
      searchPlaceholder="Buscar reservas, clientes..."
      notificationsHref="/painel/notificacoes"
      banner={banner}
    >
      {children}
    </Shell>
  );
}
