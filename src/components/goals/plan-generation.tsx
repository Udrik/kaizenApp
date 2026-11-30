"use client";

import { Bot, Check, LayoutTemplate, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { ChoiceCards } from "@/components/ui/segmented";
import { fetchAiStatus, type AiStatus, type PlannerMode } from "@/lib/planner";
import type { PlanSource } from "@/lib/types";
import { cn } from "@/lib/utils";

export function useAiStatus() {
  const [status, setStatus] = useState<AiStatus | null>(null);
  useEffect(() => {
    let alive = true;
    fetchAiStatus().then((s) => alive && setStatus(s));
    return () => {
      alive = false;
    };
  }, []);
  return status;
}

export function PlannerChoice({
  value,
  onChange,
  ai,
}: {
  value: PlannerMode;
  onChange: (m: PlannerMode) => void;
  ai: AiStatus | null;
}) {
  return (
    <div className="space-y-2">
      <ChoiceCards<PlannerMode>
        ariaLabel="Método de generación"
        value={value}
        onChange={(m) => {
          if (m === "ai" && !ai?.available) return;
          onChange(m);
        }}
        options={[
          {
            value: "template",
            label: "Plantillas Kaizen",
            hint: "Instantáneo y sin conexión. Planes probados por tipo de objetivo, ajustados a tu tiempo y nivel.",
            icon: <LayoutTemplate />,
          },
          {
            value: "ai",
            label: ai?.available ? "Inteligencia artificial" : "Inteligencia artificial · no conectada",
            hint: ai?.available
              ? "Plan personalizado generado por un modelo de lenguaje a partir de todo lo que has contado."
              : "Para activarla, configura ANTHROPIC_API_KEY en el servidor. Mientras tanto, usa las plantillas.",
            icon: <Bot />,
          },
        ]}
      />
    </div>
  );
}

const STEPS = ["Analizando tu objetivo", "Dividiéndolo en fases", "Ajustando a tu tiempo diario", "Creando hábitos pequeños"];

export function GeneratingState({ mode }: { mode: PlannerMode }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), mode === "ai" ? 2200 : 160);
    return () => clearInterval(id);
  }, [mode]);
  return (
    <div className="flex flex-col items-center py-14 text-center animate-fade-in" role="status" aria-live="polite">
      <div className="relative flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent-soft-fg">
        <Loader2 className="size-6 animate-spin" />
      </div>
      <p className="mt-5 text-base font-semibold">Desglosando tu objetivo</p>
      <p className="mt-1 text-sm text-fg-muted">
        {mode === "ai" ? "El modelo está preparando tu plan. Puede tardar unos segundos." : "Aplicando la plantilla Kaizen."}
      </p>
      <ul className="mt-6 space-y-2 text-left">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className={cn(
              "flex items-center gap-2.5 text-sm transition-colors",
              i < step ? "text-fg" : i === step ? "text-fg" : "text-fg-subtle",
            )}
          >
            <span
              className={cn(
                "flex size-5 items-center justify-center rounded-full border",
                i < step ? "border-accent bg-accent text-accent-fg" : "border-border",
              )}
            >
              {i < step ? <Check className="size-3" strokeWidth={3} /> : i === step ? <span className="size-1.5 rounded-full bg-accent animate-pulse" /> : null}
            </span>
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SourceNote({ source }: { source: PlanSource }) {
  if (source === "ai") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
        <Bot className="size-3.5" /> Generado con IA. Revísalo: tú decides el plan final.
      </span>
    );
  }
  if (source === "template") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
        <LayoutTemplate className="size-3.5" /> Generado con plantillas Kaizen (sin IA). Ajústalo a tu medida.
      </span>
    );
  }
  return null;
}
