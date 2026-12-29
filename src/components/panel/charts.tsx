"use client";

import { Bar, BarChart, CartesianGrid, Line, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend, Area } from "recharts";

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const fmt = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const short = (c: number) => {
  const v = c / 100;
  return v >= 1000 ? `R$${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}k` : `R$${v.toFixed(0)}`;
};
const label = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1] ?? ym;

type Point = { ym: string; income: number; expense: number; reserved: number };

function TooltipBox({ active, payload, label: l }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lift">
      <p className="mb-1 font-semibold text-ink">{l && label(l)}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-muted">
          <span className="size-2 rounded-full" style={{ background: p.color }} /> {p.name}: <b className="text-ink">{fmt(p.value)}</b>
        </p>
      ))}
    </div>
  );
}

export function RevenueChart({ data }: { data: Point[] }) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1a6dff" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#1a6dff" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#eef1f6" vertical={false} />
          <XAxis dataKey="ym" tickFormatter={label} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#5f6c86" }} />
          <YAxis tickFormatter={short} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#5f6c86" }} width={64} />
          <Tooltip content={<TooltipBox />} />
          <Area type="monotone" dataKey="income" name="Recebido" stroke="#0b5fe8" strokeWidth={2.5} fill="url(#rev)" />
          <Line type="monotone" dataKey="reserved" name="Reservado" stroke="#9fc0ff" strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function IncomeExpenseChart({ data }: { data: Point[] }) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }} barGap={4}>
          <CartesianGrid stroke="#eef1f6" vertical={false} />
          <XAxis dataKey="ym" tickFormatter={label} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#5f6c86" }} />
          <YAxis tickFormatter={short} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#5f6c86" }} width={64} />
          <Tooltip content={<TooltipBox />} cursor={{ fill: "#f6f8fc" }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="income" name="Receitas" fill="#0b5fe8" radius={[6, 6, 0, 0]} maxBarSize={34} />
          <Bar dataKey="expense" name="Despesas" fill="#0a1f5c" radius={[6, 6, 0, 0]} maxBarSize={34} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GrowthChart({ data }: { data: { ym: string; tenants: number; reservations: number }[] }) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 10, right: 8, left: -12, bottom: 0 }} barGap={4}>
          <CartesianGrid stroke="#eef1f6" vertical={false} />
          <XAxis dataKey="ym" tickFormatter={label} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#5f6c86" }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#5f6c86" }} width={40} />
          <Tooltip cursor={{ fill: "#f6f8fc" }} labelFormatter={(l) => label(String(l))} contentStyle={{ borderRadius: 10, border: "1px solid #e5eaf2", fontSize: 12 }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="tenants" name="Novas empresas" fill="#0a1f5c" radius={[6, 6, 0, 0]} maxBarSize={28} />
          <Bar dataKey="reservations" name="Reservas" fill="#0b5fe8" radius={[6, 6, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
