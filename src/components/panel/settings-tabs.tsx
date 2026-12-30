import Link from "next/link";
import { cn } from "@/lib/utils";

const tabs = [
  { key: "geral", href: "/painel/configuracoes", label: "Geral" },
  { key: "integracoes", href: "/painel/configuracoes/integracoes", label: "Integrações" },
  { key: "mensagens", href: "/painel/configuracoes/mensagens", label: "Mensagens automáticas" },
] as const;

export function SettingsTabs({ active }: { active: (typeof tabs)[number]["key"] }) {
  return (
    <nav aria-label="Seções das configurações" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={active === t.key ? "page" : undefined}
          className={cn(
            "-mb-px shrink-0 border-b-2 px-4 py-2.5 text-[15px] font-medium transition-colors",
            active === t.key ? "border-brand-600 text-brand-700" : "border-transparent text-muted hover:text-ink",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
