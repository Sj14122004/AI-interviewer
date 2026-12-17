import { Star } from "lucide-react";

export default function Stars({ rating }: { rating: number }) {
  return (
    <span className="stars" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={18} className={n <= rating ? "star-on" : ""} aria-hidden />)}
    </span>
  );
}
