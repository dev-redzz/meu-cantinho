"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { ActionState } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { Button, type ButtonVariant } from "./button";

const ErrorsCtx = createContext<Record<string, string>>({});

export function ActionForm({
  action,
  children,
  className,
  onSuccess,
  resetOnSuccess,
  successToast = true,
  ...rest
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
  onSuccess?: (s: ActionState) => void;
  resetOnSuccess?: boolean;
  successToast?: boolean;
} & Omit<React.FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit">) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      if (successToast && state.message) toast.success(state.message);
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.(state);
      router.refresh();
    } else if (state.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <ErrorsCtx.Provider value={state?.fieldErrors ?? {}}>
      <form ref={ref} action={formAction} className={className} noValidate={false} {...rest}>
        {children}
      </form>
    </ErrorsCtx.Provider>
  );
}

export function useFieldError(name?: string) {
  const errs = useContext(ErrorsCtx);
  return name ? errs[name] : undefined;
}

export function Field({ label, name, hint, children, className, aside }: {
  label?: React.ReactNode;
  name?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  aside?: React.ReactNode;
}) {
  const error = useFieldError(name);
  return (
    <div className={className} data-invalid={error ? "" : undefined}>
      {(label || aside) && (
        <div className="flex items-center justify-between">
          {label && (
            <label htmlFor={name} className="label">
              {label}
            </label>
          )}
          {aside}
        </div>
      )}
      <div className={cn(error && "[&_.input]:input-error [&_.input]:border-bad")}>{children}</div>
      {error ? (
        <p className="mt-1.5 text-[13px] text-bad" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[13px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  if (props.type === "password") return <PasswordInput {...props} />;
  return <BaseInput {...props} />;
}

function PasswordInput({ className, ...p }: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <BaseInput {...p} type={show ? "text" : "password"} className={cn("pr-11", className)} />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted transition hover:bg-canvas hover:text-ink"
        aria-label={show ? "Esconder senha" : "Mostrar senha"}
        aria-pressed={show}
        tabIndex={-1}
      >
        {show ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
      </button>
    </div>
  );
}

function BaseInput({ className, onClick, ...p }: React.InputHTMLAttributes<HTMLInputElement>) {
  const picker = p.type === "date" || p.type === "time";
  return (
    <input
      id={p.id ?? p.name}
      className={cn("input", picker && "cursor-pointer", className)}
      onClick={(e) => {
        if (picker && !p.disabled && !p.readOnly) {
          try { e.currentTarget.showPicker(); } catch {}
        }
        onClick?.(e);
      }}
      {...p}
    />
  );
}

export function Textarea({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea id={p.id ?? p.name} className={cn("input", className)} {...p} />;
}

export function Select({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select id={p.id ?? p.name} className={cn("input appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 fill=%22none%22 stroke=%22%235f6c86%22 stroke-width=%222%22 viewBox=%220 0 24 24%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_0.75rem_center] bg-no-repeat pr-9", className)} {...p}>
      {children}
    </select>
  );
}

export function Checkbox({ label, className, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { label: React.ReactNode }) {
  return (
    <label className={cn("inline-flex cursor-pointer items-center gap-2.5 text-sm text-ink select-none", className)}>
      <input type="checkbox" className="size-4.5 rounded border-line accent-brand-600" {...p} />
      {label}
    </label>
  );
}

export function SubmitButton({ children, variant, className, size, pendingText }: {
  children: React.ReactNode;
  variant?: ButtonVariant;
  className?: string;
  size?: "sm" | "md" | "lg";
  pendingText?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} size={size} className={className} disabled={pending} aria-busy={pending}>
      {pending && <Loader2 className="size-4 animate-spin" />}
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}

export function FormError() {
  const err = useFieldError("_");
  if (!err) return null;
  return <p className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad">{err}</p>;
}
