"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/overlay";
import { SpaceForm } from "./space-form";

export function NewSpaceDrawer({ disabledReason, defaultOpen }: { disabledReason?: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(Boolean(defaultOpen) && !disabledReason);
  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={Boolean(disabledReason)} title={disabledReason}>
        <Plus className="size-4" /> Novo espaço
      </Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Cadastrar novo espaço"
        description="Depois de salvar, você adiciona as fotos e os preços."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <SaveBtn />
          </>
        }
      >
        <SpaceForm formId="new-space" compact />
      </Drawer>
    </>
  );
}

function SaveBtn() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" form="new-space" disabled={pending}>
      {pending ? "Salvando..." : "Salvar espaço"}
    </Button>
  );
}
