"use client";

import type { PlanDraft, PlanInput } from "../types";
import { generateTemplatePlan } from "./templates";

export { dailyLoad, detectTemplate, generateTemplatePlan, scalePlan, splitWeeks, suggestCategory } from "./templates";

export type PlannerMode = "template" | "ai";

export interface AiStatus {
  available: boolean;
  model: string | null;
}

let statusPromise: Promise<AiStatus> | null = null;

export function fetchAiStatus(): Promise<AiStatus> {
  statusPromise ??= fetch("/api/plan", { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<AiStatus>) : { available: false, model: null }))
    .catch(() => ({ available: false, model: null }));
  return statusPromise;
}

/**
 * Punto único de generación de planes. La IA se usa sólo si está realmente
 * configurada en el servidor; nunca se simula.
 */
export async function generatePlan(input: PlanInput, mode: PlannerMode): Promise<PlanDraft> {
  if (mode === "template") {
    // Pequeña espera para que la transición se perciba (el cálculo es instantáneo).
    await new Promise((r) => setTimeout(r, 650));
    return generateTemplatePlan(input);
  }
  const res = await fetch("/api/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const json = (await res.json().catch(() => ({}))) as { plan?: PlanDraft; error?: string };
  if (!res.ok || !json.plan) throw new Error(json.error ?? "No se pudo generar el plan con IA.");
  return json.plan;
}
