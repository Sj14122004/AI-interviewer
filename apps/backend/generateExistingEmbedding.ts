import { prisma } from "./db";
import { generateEmbedding } from "./Embedding";

async function main() {
  const chunks = await prisma.resumeChunk.findMany();

const chunksWithoutEmbeddings = chunks.filter(
  (chunk) => chunk.embedding === null
);

  console.log(
  `Found ${chunksWithoutEmbeddings.length} chunks without embeddings.`
);

for (const chunk of chunksWithoutEmbeddings) {
    const embedding = await generateEmbedding(chunk.content);

    await prisma.resumeChunk.update({
      where: {
        id: chunk.id,
      },
      data: {
        embedding: embedding as any,
      },
    });

    console.log(`Embedded chunk: ${chunk.id}`);
  }

  console.log("All existing chunks processed.");
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });