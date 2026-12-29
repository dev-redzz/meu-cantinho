import Link from "next/link";
import { Logo } from "@/components/ui/logo";

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-navy-950 text-white/80">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo tone="light" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/65">Chácaras, sítios, salões e casas de temporada para alugar, direto com quem cuida do lugar.</p>
        </div>
        <FooterCol title="Encontrar" links={[["/espacos", "Todos os espaços"], ["/espacos?categoria=Ch%C3%A1cara", "Chácaras"], ["/espacos?categoria=Sal%C3%A3o+de+festas", "Salões de festas"], ["/espacos?categoria=Casa+de+temporada", "Casas de temporada"]]} />
        <FooterCol title="Proprietários" links={[["/para-proprietarios", "Planos e recursos"], ["/cadastro", "Cadastrar meu espaço"], ["/entrar", "Acessar painel"]]} />
        <FooterCol title="Meu Cantinho" links={[["/como-funciona", "Como funciona"], ["/contato", "Contato"], ["/termos", "Termos de uso"], ["/privacidade", "Privacidade"]]} />
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">© {new Date().getFullYear()} Meu Cantinho. Todos os direitos reservados.</div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-white">{title}</h3>
      <ul className="space-y-2 text-sm">
        {links.map(([href, label]) => <li key={href}><Link href={href} className="hover:text-white">{label}</Link></li>)}
      </ul>
    </div>
  );
}
