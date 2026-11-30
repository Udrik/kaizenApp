"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useShallow } from "zustand/react/shallow";
import { todayISO } from "./dates";
import { buildCtx } from "./stats";
import { useStore } from "./store";

const noopSubscribe = () => () => {};

function subscribeHydration(cb: () => void) {
  return useStore.persist.onFinishHydration(cb);
}

/** true sólo en cliente y cuando los datos persistidos ya están cargados. */
export function useHydrated() {
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => useStore.persist.hasHydrated(),
    () => false,
  );
  return mounted && hydrated;
}

/** Fecha de hoy que se actualiza sola al cambiar el día. */
export function useToday() {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const id = setInterval(() => {
      const t = todayISO();
      setToday((prev) => (prev === t ? prev : t));
    }, 60_000);
    return () => clearInterval(id);
  }, []);
  return today;
}

/** Contexto de estadísticas memoizado sobre el estado actual. */
export function useStatsCtx() {
  const data = useStore(
    useShallow((s) => ({
      goals: s.goals,
      phases: s.phases,
      habits: s.habits,
      logs: s.logs,
      milestones: s.milestones,
      actions: s.actions,
    })),
  );
  return useMemo(() => buildCtx(data), [data]);
}

export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
