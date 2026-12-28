import { Link } from "react-router-dom";
import { isSignedIn } from "@/lib/session";

// Shown for any address the site doesn't have.
export default function NotFound() {
  return (
    <div className="page">
      <div className="card empty">
        <h1>This page doesn't exist</h1>
        <p>The link may be old or mistyped. Check the address, or go back to the start.</p>
        <div className="actions">
          <Link to={isSignedIn() ? "/home" : "/"} className="btn">
            {isSignedIn() ? "Go to Home" : "Go to the home page"}
          </Link>
        </div>
      </div>
    </div>
  );
}
