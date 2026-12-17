import { prisma } from "./db";

export const REVIEW_LENGTH = { min: 10, max: 300 };

export class ReviewError extends Error {}

// Shown to everyone on the landing page, so only the first name goes out.
export async function listReviews() {
  const [reviews, summary] = await Promise.all([
    prisma.review.findMany({
      orderBy: { updatedAt: "desc" },
      take: 6,
      include: { user: { select: { name: true } } },
    }),
    prisma.review.aggregate({ _avg: { rating: true }, _count: true }),
  ]);

  return {
    count: summary._count,
    average: summary._avg.rating,
    reviews: reviews.map(({ id, rating, text, updatedAt, user }) => ({
      id,
      rating,
      text,
      date: updatedAt,
      name: user.name.trim().split(/\s+/)[0],
    })),
  };
}

export function getReview(userId: string) {
  return prisma.review.findUnique({
    where: { userId },
    select: { rating: true, text: true },
  });
}

// One review per person, and only after an interview that was scored.
export async function saveReview(userId: string, body: any) {
  const rating = body?.rating;
  const text = typeof body?.text === "string" ? body.text.trim() : "";

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ReviewError("Choose between 1 and 5 stars.");
  }
  if (text.length < REVIEW_LENGTH.min || text.length > REVIEW_LENGTH.max) {
    throw new ReviewError(
      `Write between ${REVIEW_LENGTH.min} and ${REVIEW_LENGTH.max} characters.`
    );
  }

  const scored = await prisma.interviewAnalytics.findFirst({
    where: { interview: { userId }, overallScore: { gt: 0 } },
    select: { id: true },
  });
  if (!scored) throw new ReviewError("Finish an interview before you review it.");

  await prisma.review.upsert({
    where: { userId },
    create: { userId, rating, text },
    update: { rating, text },
  });
}

export async function deleteReview(userId: string) {
  await prisma.review.deleteMany({ where: { userId } });
}
