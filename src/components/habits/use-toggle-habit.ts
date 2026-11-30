"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { todayISO } from "@/lib/dates";
import { buildCtx, dayStat } from "@/lib/stats";
import { useStore } from "@/lib/store";

const CLOSERS = [
  "Un día más sumando. Mañana, otro pequeño paso.",
  "Constancia antes que intensidad. Buen trabajo.",
  "Lo pequeño, repetido, se vuelve enorme.",
  "Hoy has cumplido contigo.",
];

/** Marca/desmarca un hábito y celebra (con mesura) el día completado. */
export function useToggleHabit() {
  const toggle = useStore((s) => s.toggleHabit);
  return useCallback(
    (habitId: string, date: string = todayISO()) => {
      const completed = toggle(habitId, date);
      if (!completed || date !== todayISO()) return;
      const s = useStore.getState();
      const stat = dayStat(buildCtx(s), date);
      if (stat.scheduled > 0 && stat.done === stat.scheduled) {
        toast.success("Día completado", {
          description: CLOSERS[new Date().getDate() % CLOSERS.length],
        });
      }
    },
    [toggle],
  );
}
