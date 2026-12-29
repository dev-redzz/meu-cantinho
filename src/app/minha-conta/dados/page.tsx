import { requireCustomer } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { CustomerProfileForm } from "@/components/customer/profile-form";
import { PasswordForm } from "@/components/panel/settings-forms";

export const metadata = { title: "Meus dados" };

export default async function MyData() {
  const user = await requireCustomer();
  return (
    <>
      <PageHeader title="Meus dados" crumbs={[{ label: "Início", href: "/minha-conta" }, { label: "Meus dados" }]} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="pb-5"><CardHeader title="Dados pessoais" /><div className="px-5 pt-5"><CustomerProfileForm name={user.name} phone={user.phone} document={user.document} email={user.email} /></div></Card>
        <Card className="h-fit pb-5"><CardHeader title="Senha" /><div className="px-5 pt-5"><PasswordForm /></div></Card>
      </div>
    </>
  );
}
