import { z } from "zod";
import type { Difficulty, PlanDraft, PlanInput } from "../types";
import { uid } from "../utils";

/** Esquema que debe devolver el modelo de lenguaje (salida estructurada). */
export const AiPlanSchema = z.object({
  summary: z.string().describe("Resumen del plan en 1-2 frases, en español de España"),
  phases: z
    .array(
      z.object({
        title: z.string(),
        description: z.string(),
        durationWeeks: z.number().int(),
        milestones: z.array(z.object({ title: z.string(), description: z.string() })),
        habits: z.array(
          z.object({
            title: z.string(),
            description: z.string(),
            minutes: z.number().int(),
            frequency: z.enum(["daily", "weekdays", "custom"]),
            days: z.array(z.number().int()).describe("Días 0=domingo..6=sábado, sólo si frequency=custom"),
            difficulty: z.number().int().describe("1 fácil, 2 media, 3 exigente"),
          }),
        ),
        actions: z.array(z.object({ title: z.string() })),
      }),
    ),
});

export type AiPlan = z.infer<typeof AiPlanSchema>;

export const PlanInputSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().max(2000),
  category: z.enum(["health", "learning", "finance", "career", "personal", "relationships", "projects", "other"]),
  motivation: z.string().max(2000),
  outcome: z.string().max(1000),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  totalWeeks: z.number().int().min(1).max(260),
  dailyMinutes: z.number().int().min(5).max(480),
  level: z.enum(["beginner", "intermediate", "advanced"]),
}) satisfies z.ZodType<PlanInput>;

/** Normaliza la salida del modelo a un borrador editable, acotando valores. */
export function aiPlanToDraft(plan: AiPlan): PlanDraft {
  return {
    summary: plan.summary,
    source: "ai",
    phases: plan.phases.slice(0, 6).map((p) => ({
      key: uid(),
      title: p.title,
      description: p.description,
      durationWeeks: Math.min(104, Math.max(1, p.durationWeeks)),
      milestones: p.milestones.slice(0, 8).map((m) => ({ key: uid(), title: m.title, description: m.description })),
      actions: p.actions.slice(0, 8).map((a) => ({ key: uid(), title: a.title })),
      habits: p.habits.slice(0, 8).map((h) => {
        const days = [...new Set(h.days.filter((d) => d >= 0 && d <= 6))];
        const custom = h.frequency === "custom" && days.length > 0;
        return {
          key: uid(),
          title: h.title,
          description: h.description,
          minutes: Math.min(240, Math.max(1, h.minutes)),
          frequency: custom ? { type: "custom", days } : { type: h.frequency === "custom" ? "daily" : h.frequency, days: [] },
          difficulty: Math.min(3, Math.max(1, h.difficulty)) as Difficulty,
        };
      }),
    })),
  };
}
