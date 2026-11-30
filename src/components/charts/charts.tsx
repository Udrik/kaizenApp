"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

/* Estilo común: marcas finas, rejilla recesiva, texto con tokens de texto. */
const axisTick = { fill: "var(--fg-subtle)", fontSize: 11 };

export interface SeriesPoint {
  label: string;
  value: number;
  /** texto secundario del tooltip */
  detail?: string;
  /** etiqueta larga para el tooltip */
  fullLabel?: string;
}

function ChartTooltip({
  active,
  payload,
  unit,
}: {
  active?: boolean;
  payload?: { payload: SeriesPoint }[];
  unit: string;
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 shadow-md">
      <p className="text-xs text-fg-muted">{p.fullLabel ?? p.label}</p>
      <p className="mt-0.5 text-sm font-semibold text-fg tabular">
        {p.value}
        {unit}
      </p>
      {p.detail && <p className="text-xs text-fg-muted tabular">{p.detail}</p>}
    </div>
  );
}

export function BarSeries({
  data,
  unit = "%",
  max = 100,
  height = 220,
  ariaLabel,
}: {
  data: SeriesPoint[];
  unit?: string;
  max?: number | "auto";
  height?: number;
  ariaLabel: string;
}) {
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="0" />
          <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} />
          <YAxis
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            domain={[0, max === "auto" ? "auto" : max]}
            ticks={max === 100 ? [0, 50, 100] : undefined}
            allowDecimals={false}
            width={44}
          />
          <Tooltip
            cursor={{ fill: "var(--surface-2)" }}
            content={<ChartTooltip unit={unit} />}
            isAnimationActive={false}
          />
          <Bar dataKey="value" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={36} animationDuration={600} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AreaSeries({
  data,
  unit = "%",
  max = 100,
  height = 220,
  ariaLabel,
}: {
  data: SeriesPoint[];
  unit?: string;
  max?: number | "auto";
  height?: number;
  ariaLabel: string;
}) {
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="kz-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
          <YAxis
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            domain={[0, max === "auto" ? "auto" : max]}
            ticks={max === 100 ? [0, 50, 100] : undefined}
            width={44}
          />
          <Tooltip
            cursor={{ stroke: "var(--border-strong)", strokeWidth: 1 }}
            content={<ChartTooltip unit={unit} />}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="var(--accent)"
            strokeWidth={2}
            fill="url(#kz-area)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)", fill: "var(--accent)" }}
            animationDuration={700}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
