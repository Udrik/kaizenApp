"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { useStore } from "@/lib/store";
import type { Habit, Phase } from "@/lib/types";
import { CheckCircle } from "@/components/habits/habit-item";

export function PhaseCompleteDialog({
  phase,
  habits,
  nextPhase,
  open,
  onOpenChange,
}: {
  phase: Phase;
  habits: Habit[];
  nextPhase: Phase | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const completePhase = useStore((s) => s.completePhase);
  const [keep, setKeep] = useState<string[]>([]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={`Completar «${phase.title}»`}
        description={
          nextPhase
            ? `Pasarás a la fase ${nextPhase.order + 1}: ${nextPhase.title}. Sus hábitos se activarán desde hoy.`
            : "Es la última fase del plan."
        }
      >
        {habits.length > 0 && (
          <div>
            <p className="text-sm font-medium">¿Quieres mantener algún hábito de esta fase?</p>
            <p className="mt-0.5 text-xs text-fg-muted">Los que no marques dejarán de aparecer en tu lista diaria. Su historial se conserva.</p>
            <ul className="mt-3 space-y-1">
              {habits.map((h) => {
                const on = keep.includes(h.id);
                return (
                  <li key={h.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-2">
                    <CheckCircle
                      size="sm"
                      checked={on}
                      label={`Mantener ${h.title}`}
                      onToggle={() => setKeep((k) => (on ? k.filter((x) => x !== h.id) : [...k, h.id]))}
                    />
                    <span className="text-sm">{h.title}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={() => {
              completePhase(phase.id, keep);
              toast.success("Fase completada", {
                description: nextPhase ? `Empieza: ${nextPhase.title}` : "Has completado todas las fases del plan.",
              });
              onOpenChange(false);
            }}
          >
            Completar fase
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
