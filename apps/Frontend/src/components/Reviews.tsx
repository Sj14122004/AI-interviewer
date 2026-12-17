import { useEffect, useState } from "react";
import { apiJson } from "@/lib/api";
import Stars from "./Stars";

type Review = { id: string; name: string; rating: number; text: string; date: string };
type ReviewList = { reviews: Review[]; count: number; average: number | null };

export default function Reviews() {
  const [list, setList] = useState<ReviewList | null>(null);

  useEffect(() => {
    apiJson<ReviewList>("/reviews").then(setList, () => {});
  }, []);

  return (
    <section className="reviews" id="reviews">
      <h2>Reviews</h2>
      {list?.average ? (
        <p>{list.average.toFixed(1)} out of 5, from {list.count} {list.count === 1 ? "person who" : "people who"} finished an interview.</p>
      ) : (
        <p>Written only by people who have finished an interview.</p>
      )}
      {list?.reviews.length ? (
        <ul>
          {list.reviews.map((review) => (
            <li key={review.id}>
              <Stars rating={review.rating} />
              <blockquote>{review.text}</blockquote>
              <span>{review.name}, {new Date(review.date).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="reviews-empty">
          <strong>No reviews yet</strong>
          <p>Finish an interview, then write the first one from your results page.</p>
        </div>
      )}
    </section>
  );
}
