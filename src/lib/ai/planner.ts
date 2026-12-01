/** Casos de uso de IA del planificador (sólo servidor). */
import { aiPlanToDraft, AiPlanSchema, AiQuestionsSchema, normalizeQuestions, type QuestionsInput } from "../planner/schema";
import type { PlanInput } from "../types";
import { planPrompt, PLAN_SYSTEM, questionsPrompt, QUESTIONS_SYSTEM } from "./prompts";
import { generateJson } from "./providers";

export async function generateQuestions(input: QuestionsInput) {
  const { data, model } = await generateJson({
    system: QUESTIONS_SYSTEM,
    prompt: questionsPrompt(input),
    schema: AiQuestionsSchema,
    maxOutputTokens: 4000,
    thinking: "low",
  });
  return { ...normalizeQuestions(data), model };
}

export async function generatePlanAi(input: PlanInput) {
  const { data, model } = await generateJson({
    system: PLAN_SYSTEM,
    prompt: planPrompt(input),
    schema: AiPlanSchema,
    maxOutputTokens: 16000,
  });
  if (data.phases.length === 0) throw new Error("Plan vacío");
  return { plan: aiPlanToDraft(data, input.totalWeeks), model };
}
