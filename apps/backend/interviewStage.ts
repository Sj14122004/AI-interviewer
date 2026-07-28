export function getNextStage(
  currentStage: string,
  totalMessages: number
): string {

  switch (currentStage) {

    case "Introduction":
      if (totalMessages >= 2) {
        return "Resume";
      }
      break;

    case "Resume":
      if (totalMessages >= 4) {
        return "GitHub";
      }
      break;


    case "GitHub":
      if (totalMessages >= 8) {
        return "Technical";
      }
      break;

    case "Technical":
      if (totalMessages >= 16) {
        return "HR";
      }
      break;

    case "HR":
      if (totalMessages >= 20) {
        return "Feedback";
      }
      break;
  }

  return currentStage;
}