import { Link } from "react-router-dom";
import { SOCIAL_LINKS } from "@/lib/links";
import RobotFace from "./RobotFace";

export default function Footer() {
  // Links without an address are hidden from visitors, but developers see
  // where to add them.
  const socials = SOCIAL_LINKS.filter((link) => link.url || process.env.NODE_ENV !== "production");

  return (
    <footer className="foot">
      <div className="foot-main">
        <div className="foot-robot"><RobotFace speech={null} /></div>
        <div className="foot-brand">
          <strong>AI Interviewer</strong>
          <p>Practise out loud, so the real interview feels familiar.</p>
        </div>
        <nav aria-label="Explore">
          <h2>Explore</h2>
          <a href="/#how">How it works</a>
          <a href="/#stages">Interview stages</a>
          <a href="/#reviews">Reviews</a>
        </nav>
        <nav aria-label="Help">
          <h2>Help</h2>
          <Link to="/faq">Questions and answers</Link>
          <Link to="/contact">Contact</Link>
        </nav>
        <nav aria-label="Follow">
          <h2>Follow</h2>
          {socials.map(({ name, url }) =>
            url ? (
              <a key={name} href={url} target="_blank" rel="noreferrer">{name}</a>
            ) : (
              <span key={name} title="Add the address in src/lib/links.ts">{name} (add link)</span>
            ),
          )}
        </nav>
      </div>
      <p className="foot-end">© {new Date().getFullYear()} AI Interviewer</p>
    </footer>
  );
}
