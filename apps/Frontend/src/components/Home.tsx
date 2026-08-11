import "../../styles/Home.css";
import heroImage from "../assets/img.png";
import { useNavigate } from "react-router-dom";

export default function Home() {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  return (
    <main className="home-content">

      {/* Account Actions */}
      <div className="account-actions">
        
        <button onClick={handleLogout}>
          Logout
        </button>
      </div>

      {/* Welcome Section */}
      <div className="welcome-section">
        <h1>Welcome to InterviewAI</h1>

        <p>
          Practice AI-powered interviews, improve your communication,
          and track your progress over time.
        </p>
      </div>

      {/* Hero Section */}
      <div className="hero-wrapper">
        <div className="hero-left">
          <img
            src={heroImage}
            alt="AI Interviewer"
            className="hero-image"
          />
        </div>
      </div>

      {/* Recent Interviews */}
      <div className="recent">
        <h2>Recent Interviews</h2>

        <ul>
          <li>Google SDE Interview</li>
          <li>Amazon Internship</li>
          <li>Microsoft Backend</li>
        </ul>
      </div>

      <div className="space"></div>

    </main>
  );
}