"use client";

import type { Category, ClarifyingQuestion, PlanDraft, PlanInput } from "../types";
import type { QuestionsInput } from "./schema";

export { dailyLoad, scalePlan, weeksBetween } from "./utils";

export interface AiStatus {
  available: boolean;
  provider: "gemini" | "anthropic" | null;
  model: string | null;
}

let statusPromise: Promise<AiStatus> | null = null;

export function fetchAiStatus(): Promise<AiStatus> {
  const offline: AiStatus = { available: false, provider: null, model: null };
  statusPromise ??= fetch("/api/plan", { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<AiStatus>) : offline))
    .catch(() => offline);
  return statusPromise;
}

async function post<T>(url: string, body: unknown, fallbackError: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("Sin conexión. Comprueba tu red e inténtalo de nuevo.");
  }
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? fallbackError);
  return json;
}

/** Preguntas adaptadas al objetivo (requiere IA en el servidor). */
export function fetchQuestions(input: QuestionsInput) {
  return post<{ category: Category; questions: ClarifyingQuestion[] }>(
    "/api/plan/questions",
    input,
    "No se pudieron generar las preguntas.",
  );
}

/** Genera el plan con IA. Nunca se simula: sin IA se crea a mano. */
export async function generatePlan(input: PlanInput): Promise<PlanDraft> {
  const { plan } = await post<{ plan: PlanDraft }>("/api/plan", input, "No se pudo generar el plan.");
  return plan;
}
