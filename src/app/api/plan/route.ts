import { connection } from "next/server";
import { AiPlanError, AI_MODEL, generateAiPlan, isAiConfigured } from "@/lib/ai/plan";
import { PlanInputSchema } from "@/lib/planner/schema";

/** Estado de la integración de IA (sin exponer secretos). */
export async function GET() {
  await connection();
  return Response.json({ available: isAiConfigured(), model: isAiConfigured() ? AI_MODEL : null });
}

/** Genera un plan con IA a partir de los datos del asistente. */
export async function POST(request: Request) {
  if (!isAiConfigured()) {
    return Response.json(
      { error: "La IA no está configurada. Define ANTHROPIC_API_KEY en el servidor." },
      { status: 503 },
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Petición no válida." }, { status: 400 });
  }
  const parsed = PlanInputSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Datos del objetivo incompletos o no válidos." }, { status: 400 });
  }
  try {
    const plan = await generateAiPlan(parsed.data);
    return Response.json({ plan });
  } catch (error) {
    const e = error instanceof AiPlanError ? error : new AiPlanError("Error inesperado.");
    return Response.json({ error: e.message }, { status: e.status });
  }
}
