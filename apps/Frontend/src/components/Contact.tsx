import "../../styles/Contact.css";
import {
  Mail,
  Phone,
  MapPin,
  Globe,
  User,
} from "lucide-react";

export default function Contact() {
  return (
    <div className="contact-page">
      <div className="contact-header">
        <h1>Contact Us</h1>
        <p>
          Have questions, feedback, or suggestions? We'd love to hear from you.
        </p>
      </div>

      <div className="contact-grid">
        <div className="contact-card">
          <Mail size={30} />
          <h3>Email</h3>
          <p>joshishivam2004@gmail.com</p>
        </div>

        <div className="contact-card">
          <Phone size={30} />
          <h3>Phone</h3>
          <p>+91 9022803081</p>
        </div>

        <div className="contact-card">
          <MapPin size={30} />
          <h3>Location</h3>
          <p>India</p>
        </div>

        <div className="contact-card">
          <Globe size={30} />
          <h3>GitHub</h3>
          <a
            href="https://github.com/Sj14122004"
            target="_blank"
            rel="noreferrer"
          >
            github.com/yourusername
          </a>
        </div>
        <div className="contact-card">
          <Globe size={30} />
          <h3>Linkedin</h3>
          <a
            href="https://www.linkedin.com/in/shivam-joshi-35a657401/"
            target="_blank"
            rel="noreferrer"
          >
            github.com/yourusername
          </a>
        </div>
      </div>
    </div>
  );
}