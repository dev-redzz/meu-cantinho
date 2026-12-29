import { CalendarDays, MapPin, Search, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export function SearchBar({ cities, defaults = {}, className }: { cities: { city: string; state: string }[]; defaults?: { cidade?: string; data?: string; pessoas?: string }; className?: string }) {
  return (
    <form action="/espacos" role="search" className={cn("grid gap-1 rounded-2xl border border-line bg-white p-2 shadow-lift sm:grid-cols-[1.3fr_1fr_0.9fr_auto] sm:items-center", className)}>
      <label className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-canvas sm:border-r sm:border-line sm:rounded-none">
        <MapPin className="size-5 shrink-0 text-brand-600" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Cidade ou região</span>
          <input name="cidade" list="mc-cities" defaultValue={defaults.cidade} placeholder="Ex.: Caxias" className="w-full bg-transparent text-sm text-muted outline-none placeholder:text-muted/70" />
          <datalist id="mc-cities">{cities.map((c) => <option key={`${c.city}-${c.state}`} value={c.city}>{c.city}-{c.state}</option>)}</datalist>
        </span>
      </label>
      <label className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-canvas sm:border-r sm:border-line sm:rounded-none">
        <CalendarDays className="size-5 shrink-0 text-brand-600" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Data</span>
          <input type="date" name="data" defaultValue={defaults.data} className="w-full bg-transparent text-sm text-muted outline-none" />
        </span>
      </label>
      <label className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-canvas">
        <Users className="size-5 shrink-0 text-brand-600" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Pessoas</span>
          <input type="number" min={1} name="pessoas" defaultValue={defaults.pessoas} placeholder="Nº de pessoas" className="w-full bg-transparent text-sm text-muted outline-none placeholder:text-muted/70" />
        </span>
      </label>
      <button className="flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 font-semibold text-white transition hover:bg-brand-700">
        <Search className="size-5" /> Buscar
      </button>
    </form>
  );
}
