/**
 * Proveedores de modelos de lenguaje (sólo servidor).
 *
 * - Gemini (Google): por defecto, tiene plan gratuito. Variable GEMINI_API_KEY.
 * - Claude (Anthropic): de pago. Variable ANTHROPIC_API_KEY.
 * Con las dos definidas se usa Gemini, salvo que AI_PROVIDER=anthropic.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ApiError, GoogleGenAI } from "@google/genai";
import { z } from "zod";

export type ProviderId = "gemini" | "anthropic";

export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";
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

async function geminiJson<T>({ system, prompt, schema, maxOutputTokens = 16000 }: JsonRequest<T>): Promise<JsonResult<T>> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  let lastError: unknown;
  // Un reintento si la respuesta no cumple el esquema.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction: system,
          responseMimeType: "application/json",
          responseJsonSchema: toGeminiSchema(schema),
          maxOutputTokens,
        },
      });
      const text = res.text;
      if (!text) {
        const reason = res.candidates?.[0]?.finishReason;
        if (reason === "SAFETY" || reason === "PROHIBITED_CONTENT") {
          throw new AiError("El modelo no ha podido responder a este objetivo. Prueba a reformularlo.", 422);
        }
        throw new AiError("El modelo no devolvió respuesta. Inténtalo de nuevo.");
      }
      const parsed = schema.safeParse(JSON.parse(text));
      if (parsed.success) return { data: parsed.data, model: res.modelVersion ?? GEMINI_MODEL };
      lastError = parsed.error;
    } catch (error) {
      if (error instanceof AiError) throw error;
      if (error instanceof ApiError) {
        if (error.status === 429) throw new AiError("Se ha alcanzado el límite gratuito de la IA. Prueba más tarde o crea el plan a mano.", 429);
        if (error.status === 400 || error.status === 401 || error.status === 403) {
          throw new AiError(`La clave de Gemini no es válida o no tiene acceso al modelo (${error.status}).`, 401);
        }
        if (error.status === 404) throw new AiError(`El modelo «${GEMINI_MODEL}» no está disponible.`, 502);
        throw new AiError(`Error del servicio de IA (${error.status}).`, 502);
      }
      if (error instanceof SyntaxError) {
        lastError = error;
        continue;
      }
      throw new AiError("No se pudo conectar con el servicio de IA.");
    }
  }
  console.error("Respuesta de Gemini no válida", lastError);
  throw new AiError("La respuesta de la IA llegó incompleta. Inténtalo de nuevo.");
}

/* ------------------------------ Anthropic ------------------------------ */

async function anthropicJson<T>({ system, prompt, schema, maxOutputTokens = 16000 }: JsonRequest<T>): Promise<JsonResult<T>> {
  const client = new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: ANTHROPIC_MODEL,
      max_tokens: maxOutputTokens,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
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
