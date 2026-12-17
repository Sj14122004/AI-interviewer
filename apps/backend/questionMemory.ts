import { prisma } from "./db";
import { generateEmbedding } from "./Embedding";
import { MessageType } from "./generated/prisma/client";
import { cosineSimilarity } from "./Retrieval";

// Above this similarity two questions are asking for the same thing.
const REPEAT_THRESHOLD = 0.8;

const cache = new Map<string, number[]>();

async function embed(text: string) {
  let vector = cache.get(text);

  if (!vector) {
    vector = await generateEmbedding(text);
    if (cache.size > 2000) cache.clear();
    cache.set(text, vector);
  }

  return vector;
}

// Finds the earlier question closest to `question`.
export async function closestQuestion(question: string, asked: string[]) {
  const vector = await embed(question);
  let closest = { question: "", similarity: 0 };

  for (const earlier of asked) {
    const similarity = cosineSimilarity(vector, await embed(earlier));
    if (similarity > closest.similarity) {
      closest = { question: earlier, similarity };
    }
  }

  return { ...closest, isRepeat: closest.similarity >= REPEAT_THRESHOLD };
}

// What the interviewer remembers from this user's recent interviews.
export async function loadPastInterviews(userId: string, interviewId: string) {
  const interviews = await prisma.interview.findMany({
    where: {
      userId,
      id: { not: interviewId },
      conversations: { some: { type: MessageType.User } },
    },
    orderBy: { createdAt: "desc" },
    take: 5,
    include: {
      analytics: true,
      conversations: {
        where: { type: MessageType.Assistant },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  return {
    pastQuestions: interviews.flatMap((interview) =>
      interview.conversations
        .map((message) => message.message)
        .filter((message) => message.includes("?") && !isOpening(message))
    ),
    weakAreas: interviews
      // Older versions saved an all-zero row when an evaluation failed.
      .filter((interview) => (interview.analytics?.overallScore ?? 0) > 0)
      .slice(0, 3)
      .flatMap(
        (interview) => (interview.analytics?.improvements as string[]) ?? []
      ),
  };
}

// The greeting and "introduce yourself" open every interview on purpose.
export function isOpening(question: string) {
  return (
    question.includes("How are you doing today?") ||
    question.startsWith("Could you please introduce yourself")
  );
}
