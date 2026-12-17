// Number of questions asked in each stage, in interview order.
export const STAGES = [
  { name: "Introduction", questions: 1 },
  { name: "Resume", questions: 3 },
  { name: "Broken code", questions: 2 },
  { name: "Technical", questions: 8 },
  { name: "HR", questions: 3 },
] as const;

export const FINAL_STAGE = "Feedback";

// Called after a question in `stage` was answered or skipped.
export function advanceStage(stage: string, answeredInStage: number) {
  const index = STAGES.findIndex((item) => item.name === stage);
  const answered = answeredInStage + 1;

  if (index === -1) {
    return { stage: FINAL_STAGE, count: 0 };
  }

  if (answered < STAGES[index]!.questions) {
    return { stage, count: answered };
  }

  return { stage: STAGES[index + 1]?.name ?? FINAL_STAGE, count: 0 };
}
