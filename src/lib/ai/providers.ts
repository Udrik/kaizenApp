/**
 * Proveedores de modelos de lenguaje (sólo servidor).
 *
 * - Gemini (Google): por defecto, tiene plan gratuito. Variable GEMINI_API_KEY.
 * - Claude (Anthropic): de pago. Variable ANTHROPIC_API_KEY.
 * Con las dos definidas se usa Gemini, salvo que AI_PROVIDER=anthropic.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ApiError, GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";

export type ProviderId = "gemini" | "anthropic";

export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.6-flash";
export const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

export function activeProvider(): ProviderId | null {
  const forced = process.env.AI_PROVIDER;
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  if (forced === "anthropic" && hasAnthropic) return "anthropic";
  if (forced === "gemini" && hasGemini) return "gemini";
  if (hasGemini) return "gemini";
  if (hasAnthropic) return "anthropic";
  return null;
}

export function providerInfo() {
  const p = activeProvider();
  return {
    available: p !== null,
    provider: p,
    model: p === "gemini" ? GEMINI_MODEL : p === "anthropic" ? ANTHROPIC_MODEL : null,
  };
}

export class AiError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}

interface JsonRequest<T> {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  maxOutputTokens?: number;
  /** Cuánto debe razonar el modelo: menos es más rápido. */
  thinking?: "low" | "medium" | "high";
}

export interface JsonResult<T> {
  data: T;
  model: string;
}

/* ------------------------------- Gemini ------------------------------- */

function toGeminiSchema(schema: z.ZodType) {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

/** Modelos de reserva si el principal está saturado (503), sin cuota (429) o retirado (404). Cada modelo tiene su propia cuota gratuita. */
const GEMINI_FALLBACKS = (process.env.GEMINI_FALLBACK_MODELS ?? "gemini-flash-latest,gemini-3.5-flash")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function geminiError(error: ApiError): AiError {
  const msg = error.message ?? "";
  if (error.status === 429) {
    console.error("Gemini: límite alcanzado", msg.slice(0, 300));
    return new AiError("Se ha alcanzado el límite gratuito de la IA. Espera un minuto o crea el plan a mano.", 429);
  }
  if (/API key|API_KEY/i.test(msg) || error.status === 401 || error.status === 403) {
    return new AiError("La clave de Gemini no es válida o no tiene permiso para usar el modelo.", 401);
  }
  if (error.status >= 500) return new AiError("La IA está saturada en este momento. Prueba de nuevo en unos minutos.", 503);
  if (error.status === 404) return new AiError("Ningún modelo de IA configurado está disponible.", 502);
  console.error("Gemini rechazó la petición", error.status, msg.slice(0, 500));
  return new AiError(`El servicio de IA rechazó la petición (${error.status}).`, 502);
}

async function geminiJson<T>({ system, prompt, schema, maxOutputTokens = 16000, thinking }: JsonRequest<T>): Promise<JsonResult<T>> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const models = [GEMINI_MODEL, ...GEMINI_FALLBACKS.filter((m) => m !== GEMINI_MODEL)];
  const jsonSchema = toGeminiSchema(schema);
  let lastError: unknown;
  let invalidOutputs = 0;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    // Hasta 2 intentos por modelo: saturación momentánea o salida que no cumple el esquema.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction: system,
            responseMimeType: "application/json",
            responseJsonSchema: jsonSchema,
            maxOutputTokens,
            ...(thinking
              ? { thinkingConfig: { thinkingLevel: thinking === "low" ? ThinkingLevel.LOW : thinking === "medium" ? ThinkingLevel.MEDIUM : ThinkingLevel.HIGH } }
              : {}),
          },
        });
        const text = res.text;
        if (!text) {
          const reason = res.candidates?.[0]?.finishReason;
          if (reason === "SAFETY" || reason === "PROHIBITED_CONTENT") {
            throw new AiError("El modelo no ha podido responder a este objetivo. Prueba a reformularlo.", 422);
          }
          lastError = new Error(`Respuesta vacía (${reason ?? "sin motivo"})`);
          invalidOutputs++;
          continue;
        }
        let raw: unknown;
        try {
          raw = JSON.parse(text);
        } catch (e) {
          lastError = e;
          invalidOutputs++;
          continue;
        }
        const parsed = schema.safeParse(raw);
        if (parsed.success) return { data: parsed.data, model: res.modelVersion ?? model };
        lastError = parsed.error;
        invalidOutputs++;
      } catch (error) {
        if (error instanceof AiError) throw error;
        if (error instanceof ApiError) {
          lastError = error;
          if (error.status >= 500) {
            await sleep(1500 * (attempt + 1));
            continue;
          }
          // Sin cuota, retirado o no disponible para la cuenta: probar el siguiente.
          if (error.status === 429 || error.status === 404) break;
          throw geminiError(error);
        }
        console.error("Error de conexión con Gemini", error);
        throw new AiError("No se pudo conectar con el servicio de IA.");
      }
    }
  }
  console.error("Gemini no devolvió una respuesta válida", lastError);
  if (lastError instanceof ApiError) throw geminiError(lastError);
  throw new AiError(
    invalidOutputs ? "La respuesta de la IA llegó incompleta. Inténtalo de nuevo." : "No se pudo generar la respuesta.",
  );
}

/* ------------------------------ Anthropic ------------------------------ */

async function anthropicJson<T>({ system, prompt, schema, maxOutputTokens = 16000, thinking = "medium" }: JsonRequest<T>): Promise<JsonResult<T>> {
  const client = new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: ANTHROPIC_MODEL,
      max_tokens: maxOutputTokens,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: thinking, format: betaZodOutputFormat(schema) },
      system,
      messages: [{ role: "user", content: prompt }],
    });
    if (response.stop_reason === "refusal") {
      throw new AiError("El modelo no ha podido responder a este objetivo. Prueba a reformularlo.", 422);
    }
    if (response.stop_reason === "max_tokens" || !response.parsed_output) {
      throw new AiError("La respuesta de la IA llegó incompleta. Inténtalo de nuevo.");
    }
    return { data: response.parsed_output as T, model: response.model };
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (error instanceof Anthropic.AuthenticationError) throw new AiError("La clave de Anthropic no es válida.", 401);
    if (error instanceof Anthropic.RateLimitError) throw new AiError("Límite de peticiones alcanzado. Espera un momento.", 429);
    if (error instanceof Anthropic.APIError) throw new AiError(`Error del servicio de IA (${error.status ?? "red"}).`, 502);
    throw new AiError("No se pudo conectar con el servicio de IA.");
  }
}

/* ------------------------------- Público ------------------------------- */

export async function generateJson<T>(req: JsonRequest<T>): Promise<JsonResult<T>> {
  const provider = activeProvider();
  if (provider === "gemini") return geminiJson(req);
  if (provider === "anthropic") return anthropicJson(req);
  throw new AiError("La IA no está configurada en el servidor.", 503);
}
