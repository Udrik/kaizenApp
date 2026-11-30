"use client";

import { Bot, Check, Loader2, PenLine, PlugZap } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchAiStatus, type AiStatus } from "@/lib/planner";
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

/** Aviso honesto cuando la IA no está configurada en el servidor. */
export function AiUnavailable() {
  return (
    <div className="flex gap-3 rounded-xl border border-warning/40 bg-warning-soft p-4">
      <PlugZap className="mt-0.5 size-5 shrink-0 text-warning-fg" />
      <div className="text-sm">
        <p className="font-medium text-fg">La IA no está conectada</p>
        <p className="mt-1 text-fg-muted">
          Sin IA no podemos hacerte preguntas ni desglosar el objetivo automáticamente. Puedes crear el plan a mano con el editor.
          Para activarla, define <code className="rounded bg-surface-3 px-1 text-xs">GEMINI_API_KEY</code> en el servidor (gratis
          en Google AI Studio).
        </p>
      </div>
    </div>
  );
}

const STEPS = ["Analizando tu objetivo y tus respuestas", "Dividiéndolo en fases", "Definiendo hitos medibles", "Creando hábitos pequeños"];

export function GeneratingState() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), 2500);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="flex flex-col items-center py-14 text-center animate-fade-in" role="status" aria-live="polite">
      <div className="relative flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent-soft-fg">
        <Loader2 className="size-6 animate-spin" />
      </div>
      <p className="mt-5 text-base font-semibold">Desglosando tu objetivo</p>
      <p className="mt-1 text-sm text-fg-muted">La IA está preparando tu plan. Suele tardar entre 10 y 40 segundos.</p>
      <ul className="mt-6 space-y-2 text-left">
        {STEPS.map((s, i) => (
          <li key={s} className={cn("flex items-center gap-2.5 text-sm transition-colors", i <= step ? "text-fg" : "text-fg-subtle")}>
            <span
              className={cn(
                "flex size-5 items-center justify-center rounded-full border",
                i < step ? "border-accent bg-accent text-accent-fg" : "border-border",
              )}
            >
              {i < step ? (
                <Check className="size-3" strokeWidth={3} />
              ) : i === step ? (
                <span className="size-1.5 animate-pulse rounded-full bg-accent" />
              ) : null}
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
  if (source === "manual") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
        <PenLine className="size-3.5" /> Plan creado a mano.
      </span>
    );
  }
  return null;
}
