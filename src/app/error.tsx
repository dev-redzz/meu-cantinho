"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="grid min-h-[60dvh] place-items-center p-6 text-center">
      <div>
        <h1 className="text-xl font-semibold">Algo deu errado ao carregar esta página</h1>
        <p className="mt-2 text-sm text-muted">Tente novamente. Se continuar, avise o suporte{error.digest ? ` informando o código ${error.digest}` : ""}.</p>
        <Button className="mt-5" onClick={reset}>Tentar novamente</Button>
      </div>
    </div>
  );
}
