import { prisma } from "./db";
import { generateEmbedding } from "./Embedding";

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    const valueA = a[i]!;
    const valueB = b[i]!;

    dot += valueA * valueB;
    normA += valueA * valueA;
    normB += valueB * valueB;
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function retrieveRelevantChunks(
  resumeId: string,
  query: string,
  topK = 3
) {
  const queryEmbedding = await generateEmbedding(query);

  const chunks = await prisma.resumeChunk.findMany({
    where: {
      resumeId,
    },
  });

  const results = chunks
    .filter((chunk) => chunk.embedding !== null)
    .map((chunk) => {
      const embedding = chunk.embedding as number[];

      return {
        content: chunk.content,
        score: cosineSimilarity(queryEmbedding, embedding),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return results;
}