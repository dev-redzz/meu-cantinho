import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { getTenantContext } from "@/lib/auth";
import { logoutAction } from "@/app/(auth)/actions";

export const metadata = { title: "Conta suspensa" };

export default async function Suspended() {
  const ctx = await getTenantContext();
  if (!ctx) redirect("/entrar");
  if (ctx.tenant.status !== "suspended") redirect("/painel");
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas p-6">
      <div className="card w-full max-w-md p-8 text-center">
        <div className="flex justify-center"><Logo /></div>
        <div className="mx-auto mt-8 grid size-14 place-items-center rounded-2xl bg-warn-bg text-warn"><ShieldAlert className="size-6" /></div>
        <h1 className="mt-4 text-xl font-semibold">A conta de {ctx.tenant.name} está suspensa</h1>
        <p className="mt-2 text-sm text-muted">Seus dados continuam guardados. Entre em contato com o suporte do Meu Cantinho para regularizar a assinatura e reativar o acesso.</p>
        <form action={logoutAction} className="mt-6"><button className="text-sm font-medium text-brand-600">Sair</button></form>
      </div>
    </div>
  );
}
