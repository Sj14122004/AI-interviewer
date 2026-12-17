import { CirclePlay } from "lucide-react";
import { Link } from "react-router-dom";
import { isSignedIn } from "@/lib/session";

export default function TopNav({ onWatch }: { onWatch?: () => void }) {
  return (
    <header className="top">
      <Link to="/" className="brand">AI Interviewer</Link>
      <nav aria-label="Main">
        <a href="/#how">How it works</a>
        <a href="/#stages">Interview stages</a>
        <a href="/#reviews">Reviews</a>
        <Link to="/faq">FAQ</Link>
      </nav>
      <div className="top-actions">
        {onWatch && (
          <button type="button" className="top-watch" onClick={onWatch}>
            <CirclePlay size={20} aria-hidden />
            Watch video
          </button>
        )}
        {isSignedIn() ? (
          <Link to="/home" className="btn btn-light">My home</Link>
        ) : (
          <Link to="/login" className="btn btn-light">Log in or sign up</Link>
        )}
      </div>
    </header>
  );
}
