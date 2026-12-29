import Link from "next/link";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-brand-600 text-white hover:bg-brand-700 shadow-[0_6px_16px_-8px_rgb(11_95_232/0.7)]",
  secondary: "border border-line bg-white text-ink hover:bg-canvas",
  outline: "border border-brand-200 bg-white text-brand-700 hover:bg-brand-50",
  ghost: "text-muted hover:bg-canvas hover:text-ink",
  danger: "bg-bad text-white hover:bg-[#a9262b]",
  "danger-ghost": "text-bad hover:bg-bad-bg",
  navy: "bg-navy-900 text-white hover:bg-navy-800",
};
const sizes = { sm: "h-8 px-3 text-[13px] gap-1.5 rounded-lg", md: "h-10 px-4 text-sm gap-2 rounded-lg", lg: "h-12 px-6 text-[15px] gap-2 rounded-xl" };

export type ButtonVariant = keyof typeof variants;
type Common = { variant?: ButtonVariant; size?: keyof typeof sizes; className?: string };

export function buttonClass({ variant = "primary", size = "md", className }: Common = {}) {
  return cn(
    "inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition active:translate-y-px disabled:pointer-events-none disabled:opacity-55",
    variants[variant],
    sizes[size],
    className,
  );
}

export const Button = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & Common>(
  ({ variant, size, className, type = "button", ...props }, ref) => (
    <button ref={ref} type={type} className={buttonClass({ variant, size, className })} {...props} />
  ),
);
Button.displayName = "Button";

export function ButtonLink({ href, variant, size, className, children, ...rest }: Common & { href: string; children: React.ReactNode; target?: string; prefetch?: boolean }) {
  return (
    <Link href={href} className={buttonClass({ variant, size, className })} {...rest}>
      {children}
    </Link>
  );
}
