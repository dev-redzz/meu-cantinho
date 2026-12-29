import { SiteHeader } from "@/components/public/site-header";
import { SiteFooter } from "@/components/public/site-footer";
import { getCurrentUser, homeFor } from "@/lib/auth";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const account = user ? { href: homeFor(user.role), label: user.role === "customer" ? "Minha conta" : user.role === "superadmin" ? "Administração" : "Meu painel" } : null;
  return (
    <>
      <SiteHeader account={account} />
      <main>{children}</main>
      <SiteFooter />
    </>
  );
}
