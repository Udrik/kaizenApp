"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { addDaysISO, fmt, weekStartISO } from "@/lib/dates";
import type { DayStat } from "@/lib/stats";
import { cn } from "@/lib/utils";

export function heatLevel(d: Pick<DayStat, "scheduled" | "done" | "rate">) {
  if (d.done === 0) return 0;
  if (d.rate >= 1) return 4;
  if (d.rate >= 0.67) return 3;
  if (d.rate >= 0.34) return 2;
  return 1;
}

export const HEAT_CLASSES = ["bg-heat-0", "bg-heat-1", "bg-heat-2", "bg-heat-3", "bg-heat-4"];

export function HeatLegend({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-1.5 text-[11px] text-fg-subtle", className)} aria-hidden>
      Menos
      {HEAT_CLASSES.map((c) => (
        <span key={c} className={cn("size-2.5 rounded-[3px]", c)} />
      ))}
      Más
    </div>
  );
}

function describe(d: DayStat) {
  const date = fmt(d.date, "EEE d 'de' MMM");
  if (d.scheduled === 0) return `${date} · sin hábitos programados`;
  return `${date} · ${d.done} de ${d.scheduled} hábitos (${Math.round(d.rate * 100)} %)`;
}

/**
 * Mapa de actividad estilo calendario: columnas = semanas (lunes arriba).
 * Escala secuencial de un único tono.
 */
export function ActivityHeatmap({
  days,
  today,
  onSelect,
  selected,
  cell: fixedCell,
}: {
  days: DayStat[];
  today: string;
  onSelect?: (date: string) => void;
  selected?: string | null;
  cell?: number;
}) {
  const [hover, setHover] = useState<DayStat | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  // En pantallas estrechas, mostrar primero las semanas más recientes.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [width, days.length]);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || fixedCell) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [fixedCell]);
  const weeks = useMemo(() => {
    if (!days.length) return [];
    const byDate = new Map(days.map((d) => [d.date, d]));
    const start = weekStartISO(days[0].date);
    const out: { date: string; stat: DayStat | null }[][] = [];
    let cur = start;
    const last = days[days.length - 1].date;
    while (cur <= last) {
      const col: { date: string; stat: DayStat | null }[] = [];
      for (let i = 0; i < 7; i++) {
        const d = addDaysISO(cur, i);
        col.push({ date: d, stat: byDate.get(d) ?? null });
      }
      out.push(col);
      cur = addDaysISO(cur, 7);
    }
    return out;
  }, [days]);

  const gap = 3;
  // Celdas adaptadas al ancho disponible (entre 10 y 20 px).
  const cell =
    fixedCell ?? (width ? Math.max(10, Math.min(20, Math.floor((width - 26) / Math.max(1, weeks.length)) - gap)) : 12);
  const months = weeks.map((w, i) => {
    const first = w[0].date;
    const prev = weeks[i - 1]?.[0].date;
    return !prev || first.slice(5, 7) !== prev.slice(5, 7) ? fmt(first, "MMM") : "";
  });

  return (
    <div ref={wrapRef}>
      <div ref={scrollRef} className="scrollbar-none overflow-x-auto pb-1">
        <div className="inline-flex flex-col" style={{ gap }}>
          <div className="flex pl-6" style={{ gap }} aria-hidden>
            {months.map((m, i) => (
              <span key={i} className="text-[10px] capitalize text-fg-subtle" style={{ width: cell, overflow: "visible", whiteSpace: "nowrap" }}>
                {m}
              </span>
            ))}
          </div>
          <div className="flex" style={{ gap }}>
            <div className="flex w-5 flex-col text-[10px] text-fg-subtle" style={{ gap }} aria-hidden>
              {["L", "", "X", "", "V", "", "D"].map((l, i) => (
                <span key={i} style={{ height: cell, lineHeight: `${cell}px` }}>
                  {l}
                </span>
              ))}
            </div>
            {weeks.map((w, wi) => (
              <div key={wi} className="flex flex-col" style={{ gap }}>
                {w.map(({ date, stat }) => {
                  const future = date > today;
                  const level = stat ? heatLevel(stat) : 0;
                  const common = cn(
                    "rounded-[3px] transition-[transform,box-shadow]",
                    !stat || future ? "bg-transparent border border-dashed border-border" : HEAT_CLASSES[level],
                    stat && !future && stat.scheduled === 0 && stat.done === 0 && "opacity-50",
                    selected === date && "ring-2 ring-accent ring-offset-1 ring-offset-surface",
                    date === today && "outline outline-1 outline-offset-1 outline-fg-subtle",
                  );
                  const label = stat ? describe(stat) : fmt(date, "EEE d 'de' MMM");
                  return onSelect && stat && !future ? (
                    <button
                      key={date}
                      type="button"
                      aria-label={label}
                      aria-pressed={selected === date}
                      onClick={() => onSelect(date)}
                      onMouseEnter={() => setHover(stat)}
                      onFocus={() => setHover(stat)}
                      onMouseLeave={() => setHover(null)}
                      className={cn(common, "hover:scale-125 focus-visible:outline-2 focus-visible:outline-accent")}
                      style={{ width: cell, height: cell }}
                    />
                  ) : (
                    <span
                      key={date}
                      role="img"
                      aria-label={label}
                      onMouseEnter={() => stat && setHover(stat)}
                      onMouseLeave={() => setHover(null)}
                      className={common}
                      style={{ width: cell, height: cell }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="min-h-4 text-xs text-fg-muted tabular" aria-live="polite">
          {hover ? describe(hover) : "Pasa por encima de un día para ver el detalle"}
        </p>
        <HeatLegend />
      </div>
    </div>
  );
}
