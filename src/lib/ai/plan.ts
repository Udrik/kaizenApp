/**
 * Generación de planes con un modelo de lenguaje (Claude, API de Anthropic).
 * Sólo se ejecuta en el servidor. Se activa definiendo ANTHROPIC_API_KEY.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { CATEGORIES, LEVELS } from "../constants";
import { AiPlanSchema, aiPlanToDraft } from "../planner/schema";
import type { PlanDraft, PlanInput } from "../types";

export const AI_MODEL = process.env.KAIZEN_AI_MODEL || "claude-opus-5-5";

export function isAiConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

const SYSTEM = `Eres el planificador de KAIZEN, una aplicación de crecimiento personal basada en la mejora continua.
Tu tarea: convertir un objetivo ambicioso en un plan de 3 fases (excepcionalmente 4) con hitos, hábitos y acciones.

Principios:
- Pequeños pasos constantes. La fase 1 debe usar en torno al 70 % del tiempo diario disponible para que empezar cueste poco; la carga sube de forma gradual.
- Todo debe ser específico, medible, realista y progresivo. Prohibido lo genérico ("esfuérzate más", "sé constante", "mantén la motivación").
- Hábitos: acciones recurrentes concretas con duración en minutos y frecuencia (daily, weekdays o custom con días 0=domingo…6=sábado). Entre 2 y 4 por fase. El tiempo medio diario de los hábitos de una fase no debe superar el tiempo disponible.
- Hitos: resultados verificables (números, entregables, pruebas). Entre 1 y 3 por fase. El último hito de la última fase es el resultado final que busca la persona.
- Acciones: tareas puntuales de una sola vez (comprar, configurar, reservar, decidir). Entre 1 y 3 por fase.
- Adapta el contenido al nivel actual y a la duración total. La suma de durationWeeks debe coincidir con la duración total indicada.
- Títulos breves (máximo 60 caracteres) y descripciones de una frase práctica.
- Escribe en español de España.`;

function describe(input: PlanInput) {
  return [
    `Objetivo: ${input.title}`,
    input.description && `Descripción: ${input.description}`,
    `Categoría: ${CATEGORIES[input.category].label}`,
    input.outcome && `Resultado concreto deseado: ${input.outcome}`,
    input.motivation && `Motivación: ${input.motivation}`,
    `Duración total: ${input.totalWeeks} semanas (inicio ${input.startDate}${input.deadline ? `, fecha límite ${input.deadline}` : ""})`,
    `Tiempo disponible: ${input.dailyMinutes} minutos al día`,
    `Nivel actual: ${LEVELS[input.level].label} — ${LEVELS[input.level].hint}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export class AiPlanError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}

export async function generateAiPlan(input: PlanInput): Promise<PlanDraft> {
  const client = new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(AiPlanSchema) },
      system: SYSTEM,
      messages: [{ role: "user", content: describe(input) }],
    });
    if (response.stop_reason === "refusal") {
      throw new AiPlanError("El modelo no ha podido generar este plan. Prueba a reformular el objetivo.", 422);
    }
    if (response.stop_reason === "max_tokens" || !response.parsed_output) {
      throw new AiPlanError("La respuesta del modelo llegó incompleta. Inténtalo de nuevo.");
    }
    return aiPlanToDraft(response.parsed_output);
  } catch (error) {
    if (error instanceof AiPlanError) throw error;
    if (error instanceof Anthropic.AuthenticationError) {
      throw new AiPlanError("La clave de la API de Anthropic no es válida.", 401);
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new AiPlanError("Límite de peticiones alcanzado. Espera un momento.", 429);
    }
    if (error instanceof Anthropic.APIError) {
      throw new AiPlanError(`Error del servicio de IA (${error.status ?? "red"}).`, 502);
    }
    throw new AiPlanError("No se pudo generar el plan con IA.");
  }
}
