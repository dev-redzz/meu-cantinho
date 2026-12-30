import Image from "next/image";
import Link from "next/link";
import { ImageIcon, MapPin, Star, Users } from "lucide-react";
import { brl, PRICE_KIND_LABEL } from "@/lib/utils";
import { FavoriteButton } from "./favorite-button";

export type PublicSpace = {
  id?: string; slug: string; name: string; category: string; city: string; state: string; capacity: number; basePriceCents: number; priceKind: string; cover: string | null;
  featured?: boolean; fromPrice?: boolean; ratingAvg?: number | null; ratingCount?: number;
};

export function SpaceCard({ s, fav }: { s: PublicSpace; fav?: boolean }) {
  return (
    <div className="group relative">
      <Link href={`/espacos/${s.slug}`} className="block overflow-hidden rounded-2xl border border-line bg-white shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift focus-visible:ring-4 focus-visible:ring-brand-100">
        <div className="relative aspect-[4/3] overflow-hidden bg-canvas">
          {s.cover ? (
            <Image src={`/api/img/${s.cover}`} alt={s.name} fill sizes="(min-width:1024px) 25vw, (min-width:640px) 50vw, 100vw" className="object-cover transition duration-500 group-hover:scale-[1.04]" unoptimized />
          ) : (
            <div className="grid h-full place-items-center text-muted"><ImageIcon className="size-8" /></div>
          )}
          <span className="absolute top-3 left-3 rounded-full bg-navy-900/90 px-3 py-1 text-xs font-medium text-white">{s.category}</span>
          {s.featured && (
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#ffb020] px-2.5 py-1 text-xs font-semibold text-[#4a2a00] shadow-sm">
              <Star className="size-3 fill-current" /> Destaque
            </span>
          )}
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 truncate text-[17px] font-semibold text-ink">{s.name}</h3>
            {s.ratingCount ? (
              <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-ink">
                <Star className="size-3.5 fill-[#f5a524] text-[#f5a524]" /> {(s.ratingAvg ?? 0).toFixed(1).replace(".", ",")}
                <span className="font-normal text-muted">({s.ratingCount})</span>
              </span>
            ) : null}
          </div>
          <div className="mt-1 flex items-center gap-3 text-sm text-muted">
            <span className="flex items-center gap-1"><MapPin className="size-3.5" /> {s.city}-{s.state}</span>
            <span className="flex items-center gap-1"><Users className="size-3.5" /> até {s.capacity}</span>
          </div>
          <p className="mt-2 text-lg font-semibold text-brand-600">{s.fromPrice && <span className="mr-1 text-sm font-normal text-muted">a partir de</span>}{brl(s.basePriceCents)} {!(s.fromPrice && (s.priceKind === "periodo" || s.priceKind === "evento")) && <span className="text-sm font-normal text-muted">/ {PRICE_KIND_LABEL[s.priceKind]}</span>}</p>
        </div>
      </Link>
      {s.id && fav !== undefined && (
        <FavoriteButton spaceId={s.id} initial={fav} loginHref={`/entrar?tipo=cliente&next=${encodeURIComponent(`/espacos/${s.slug}`)}`} variant="icon" className="absolute top-3 right-3 z-10" />
      )}
    </div>
  );
}
