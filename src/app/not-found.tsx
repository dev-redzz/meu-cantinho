import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas p-6 text-center">
      <div>
        <div className="flex justify-center"><Logo /></div>
        <p className="mt-10 font-display text-7xl font-bold text-brand-600">404</p>
        <h1 className="mt-2 text-xl font-semibold">Esta página não existe ou foi removida</h1>
        <p className="mt-2 text-muted">Confira o endereço ou volte para o início.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/" className={buttonClass({})}>Ir para o início</Link>
          <Link href="/espacos" className={buttonClass({ variant: "secondary" })}>Ver espaços</Link>
        </div>
      </div>
    </div>
  );
}
