import { generateQuestions } from "@/lib/ai/planner";
import { AiError, providerInfo } from "@/lib/ai/providers";
import { QuestionsInputSchema } from "@/lib/planner/schema";

/** Preguntas adaptadas al objetivo para personalizar el plan. */
export async function POST(request: Request) {
  if (!providerInfo().available) {
    return Response.json({ error: "La IA no está configurada en el servidor." }, { status: 503 });
  }
  const body = await request.json().catch(() => null);
  const parsed = QuestionsInputSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Datos del objetivo incompletos o no válidos." }, { status: 400 });
  try {
    const { category, questions } = await generateQuestions(parsed.data);
    return Response.json({ category, questions });
  } catch (error) {
    const e = error instanceof AiError ? error : new AiError("No se pudieron generar las preguntas.");
    return Response.json({ error: e.message }, { status: e.status });
  }
}
