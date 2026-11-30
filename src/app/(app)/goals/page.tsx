"use client";

import { Plus, Search, Target } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { GoalCard } from "@/components/goals/goal-card";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { useToday } from "@/lib/hooks";
import { goalProgress } from "@/lib/stats";
import { useStore } from "@/lib/store";
import type { GoalStatus } from "@/lib/types";

type Filter = "active" | "paused" | "completed" | "archived" | "all";

const EMPTY: Record<Filter, string> = {
  active: "No tienes objetivos activos.",
  paused: "No tienes objetivos en pausa.",
  completed: "Todavía no has completado ningún objetivo. Cada paso cuenta.",
  archived: "No hay objetivos archivados.",
  all: "No hay objetivos que coincidan.",
};

export default function GoalsPage() {
  const goals = useStore((s) => s.goals);
  const phases = useStore((s) => s.phases);
  const milestones = useStore((s) => s.milestones);
  const actions = useStore((s) => s.actions);
  const today = useToday();
  const [filter, setFilter] = useState<Filter>("active");
  const [q, setQ] = useState("");

  const counts = useMemo(() => {
    const c: Record<string, number> = { active: 0, paused: 0, completed: 0, all: 0 };
    for (const g of goals) {
      if (g.status !== "archived") c.all++;
      c[g.status] = (c[g.status] ?? 0) + 1;
    }
    return c;
  }, [goals]);

  const list = useMemo(() => {
    const prio = { high: 0, medium: 1, low: 2 };
    return goals
      .filter((g) => (filter === "all" ? g.status !== "archived" : g.status === (filter as GoalStatus)))
      .filter((g) => !q.trim() || g.title.toLowerCase().includes(q.trim().toLowerCase()))
      .sort((a, b) => prio[a.priority] - prio[b.priority] || b.createdAt.localeCompare(a.createdAt))
      .map((g) => ({ goal: g, progress: goalProgress(g.id, { phases, milestones, actions }) }));
  }, [goals, phases, milestones, actions, filter, q]);

  return (
    <div>
      <PageHeader
        title="Mis objetivos"
        description="Lo que quieres conseguir, dividido en pasos que puedes dar hoy."
        actions={
          <Button asChild>
            <Link href="/goals/new">
              <Plus /> Nuevo objetivo
            </Link>
          </Button>
        }
      />
      {goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="Tu primer objetivo te está esperando"
          description="Escribe algo ambicioso. Lo desglosaremos en fases, hitos y hábitos pequeños."
          action={
            <Button asChild>
              <Link href="/goals/new">
                <Plus /> Crear objetivo
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Segmented<Filter>
              ariaLabel="Filtrar objetivos"
              value={filter}
              onChange={setFilter}
              className="w-full sm:w-auto"
              options={[
                { value: "active", label: `Activos · ${counts.active}` },
                { value: "paused", label: `En pausa · ${counts.paused}` },
                { value: "completed", label: `Conseguidos · ${counts.completed}` },
                ...(counts.archived ? [{ value: "archived" as Filter, label: `Archivados · ${counts.archived}` }] : []),
                { value: "all", label: "Todos" },
              ]}
            />
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar objetivo"
                aria-label="Buscar objetivo"
                className="pl-9"
              />
            </div>
          </div>
          {list.length === 0 ? (
            <EmptyState icon={Target} title="Nada por aquí" description={q ? "No hay objetivos que coincidan con la búsqueda." : EMPTY[filter]} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
              {list.map(({ goal, progress }) => (
                <GoalCard key={goal.id} goal={goal} progress={progress} today={today} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
