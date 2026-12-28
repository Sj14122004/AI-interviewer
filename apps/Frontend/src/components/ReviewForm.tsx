import { Star } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { apiFetch, apiJson } from "@/lib/api";

export default function ReviewForm() {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiJson("/reviews/mine").then(({ review }) => {
      if (!review) return;
      setRating(review.rating);
      setText(review.text);
      setSaved(true);
    }, () => {});
  }, []);

  // The form shows the result straight away, and goes back to how it was if
  // the server refuses.
  async function send(method: "PUT" | "DELETE") {
    if (busy) return;
    const before = { rating, text, saved };
    setBusy(true);
    setError("");
    setSaved(method === "PUT");
    if (method === "DELETE") { setRating(0); setText(""); }
    try {
      await apiFetch("/reviews/mine", {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "PUT" ? JSON.stringify({ rating, text }) : undefined,
      });
      toast.success(method === "PUT" ? "Review posted" : "Review deleted");
    } catch (err) {
      setRating(before.rating);
      setText(before.text);
      setSaved(before.saved);
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!rating) return setError("Choose between 1 and 5 stars.");
    send("PUT");
  }

  return (
    <form className="card review-form" onSubmit={submit}>
      <h2>{saved ? "Your review" : "Review AI Interviewer"}</h2>
      <fieldset>
        <legend>Rating</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n}>
            <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} aria-label={`${n} ${n === 1 ? "star" : "stars"}`} />
            <Star size={28} className={n <= rating ? "star-on" : ""} aria-hidden />
          </label>
        ))}
      </fieldset>
      <label className="review-text">
        What was it like?
        <textarea rows={3} minLength={10} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} required />
      </label>
      <p className="hint">Your first name and review appear on the public landing page.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="btn" disabled={busy}>{saved ? "Update review" : "Post review"}</button>
        {saved && <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => send("DELETE")}>Delete review</button>}
      </div>
    </form>
  );
}
