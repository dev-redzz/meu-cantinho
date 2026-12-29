import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ href = "/", tone = "dark", size = "md", subtitle, className }: {
  href?: string | null;
  tone?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  className?: string;
}) {
  const icon = { sm: 34, md: 44, lg: 64 }[size];
  const text = { sm: "text-[17px]", md: "text-[21px]", lg: "text-3xl" }[size];
  const content = (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Image src={tone === "light" ? "/img/logo-icon-white.png" : "/img/logo-icon.png"} alt="" width={icon} height={icon} priority />
      <span className="flex flex-col leading-none">
        <span className={cn("font-display font-bold tracking-tight leading-[0.92]", text, tone === "light" ? "text-white" : "text-navy-900")}>
          Meu
          <br />
          Cantinho
        </span>
        {subtitle && (
          <span className={cn("mt-1 w-fit rounded-full px-2 py-0.5 text-[10.5px] font-medium", tone === "light" ? "bg-white/15 text-white" : "bg-brand-50 text-navy-800")}>
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
  if (!href) return content;
  return (
    <Link href={href} aria-label="Meu Cantinho — início" className="rounded-lg">
      {content}
    </Link>
  );
}
