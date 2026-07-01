export function getNextStage(
  currentStage: string,
  totalMessages: number
) {

  if (currentStage === "Introduction") {
    return "Technical"; // Move after introduction
  }

  if (
    currentStage === "Technical" &&
    totalMessages >= 8
  ) {
    return "Advanced"; // After enough technical questions
  }

  if (
    currentStage === "Advanced" &&
    totalMessages >= 14
  ) {
    return "HR"; // Move to HR
  }

  if (
    currentStage === "HR" &&
    totalMessages >= 18
  ) {
    return "Completed"; // Finish interview
  }

  return currentStage; // No change
}