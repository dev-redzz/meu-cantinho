import Link from "next/link";
import { FileSpreadsheet, Lock } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

export function ExportButton({ tipo, enabled }: { tipo: "reservas" | "clientes"; enabled: boolean }) {
  if (enabled)
    return (
      <a href={`/api/exportar/${tipo}`} download className={buttonClass({ variant: "secondary" })}>
        <FileSpreadsheet className="size-4" /> Exportar planilha
      </a>
    );
  return (
    <Link href="/painel/assinatura?recurso=advancedReports" className={buttonClass({ variant: "secondary" })} title="Disponível no plano Empresarial">
      <Lock className="size-4" /> Exportar planilha
    </Link>
  );
}
