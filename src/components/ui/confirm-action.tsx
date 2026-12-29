"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import type { ActionState } from "@/lib/actions";
import { Button, type ButtonVariant } from "./button";
import { Modal } from "./overlay";

/** Botão que executa uma server action após confirmação (ações destrutivas ou irreversíveis). */
export function ConfirmAction({
  action,
  label,
  title,
  description,
  confirmLabel,
  variant = "secondary",
  confirmVariant = "danger",
  size = "sm",
  icon,
  className,
  withReason,
  reasonLabel = "Motivo (opcional)",
}: {
  action: (fd: FormData) => Promise<ActionState>;
  label: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  confirmLabel: string;
  variant?: ButtonVariant;
  confirmVariant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  icon?: React.ReactNode;
  className?: string;
  withReason?: boolean;
  reasonLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <Button variant={variant} size={size} className={className} onClick={() => setOpen(true)}>
        {icon}
        {label}
      </Button>
      <Modal open={open} onClose={() => !pending && setOpen(false)} title={title}>
        <form
          action={(fd) =>
            start(async () => {
              const res = await action(fd);
              if (res?.ok) {
                if (res.message) toast.success(res.message);
                setOpen(false);
                router.refresh();
              } else if (res?.error) toast.error(res.error);
            })
          }
        >
          {description && <div className="text-sm leading-relaxed text-muted">{description}</div>}
          {withReason && (
            <div className="mt-4">
              <label className="label" htmlFor="reason">{reasonLabel}</label>
              <textarea id="reason" name="reason" className="input" maxLength={500} />
            </div>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Voltar
            </Button>
            <Button type="submit" variant={confirmVariant} disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {confirmLabel}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
