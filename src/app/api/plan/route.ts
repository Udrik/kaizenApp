import { connection } from "next/server";
import { generatePlanAi } from "@/lib/ai/planner";
import { AiError, providerInfo } from "@/lib/ai/providers";
import { PlanInputSchema } from "@/lib/planner/schema";

/** Estado de la integración de IA (sin exponer secretos). */
export async function GET() {
  await connection();
  return Response.json(providerInfo());
}

/** Genera el plan de un objetivo. */
export async function POST(request: Request) {
  if (!providerInfo().available) {
    return Response.json({ error: "La IA no está configurada en el servidor." }, { status: 503 });
  }
  const body = await request.json().catch(() => null);
  const parsed = PlanInputSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Datos del objetivo incompletos o no válidos." }, { status: 400 });
  try {
    const { plan } = await generatePlanAi(parsed.data);
    return Response.json({ plan });
  } catch (error) {
    const e = error instanceof AiError ? error : new AiError("No se pudo generar el plan. Inténtalo de nuevo.");
    return Response.json({ error: e.message }, { status: e.status });
  }
}
