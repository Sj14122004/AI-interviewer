import {
  Mail,
  Phone,
  MapPin,
  Globe,
} from "lucide-react";

export default function Contact() {
  return (
    <div className="page">
      <div className="page-head">
        <h1>Contact</h1>
        <p>
          Send a question, a bug or an idea.
        </p>
      </div>

      <h2 className="sr-only">Ways to reach us</h2>
      <div className="contact-grid">
        <div className="card contact-card">
          <Mail size={22} />
          <h3>Email</h3>
          <p>joshishivam2004@gmail.com</p>
        </div>

        <div className="card contact-card">
          <Phone size={22} />
          <h3>Phone</h3>
          <p>+91 9022803081</p>
        </div>

        <div className="card contact-card">
          <MapPin size={22} />
          <h3>Location</h3>
          <p>India</p>
        </div>

        <div className="card contact-card">
          <Globe size={22} />
          <h3>GitHub</h3>
          <a
            href="https://github.com/Sj14122004"
            target="_blank"
            rel="noreferrer"
          >
            github.com/Sj14122004
          </a>
        </div>
        <div className="card contact-card">
          <Globe size={22} />
          <h3>LinkedIn</h3>
          <a
            href="https://www.linkedin.com/in/shivam-joshi-35a657401/"
            target="_blank"
            rel="noreferrer"
          >
            linkedin.com/in/shivam-joshi-35a657401
          </a>
        </div>
      </div>
    </div>
  );
}