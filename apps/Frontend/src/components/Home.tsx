import "../../styles/Home.css";
import heroImage from '../assets/img.png';
import "../../styles/Home.css";
export default function Home() {
  return (
    <main className="home-content">

  <div className="welcome-section">
    <h1>Welcome to InterviewAI </h1>

    <p>
      Practice AI-powered interviews, improve your communication,
      and track your progress over time.
    </p>
  </div>

  <div className="hero-wrapper">

  <div className="hero-left">
    <img
      src={heroImage}
      alt="AI Interviewer"
      className="hero-image"
    />
  </div>

  <div className="hero-right">

    <div className="stat-card">
      <h2>12</h2>
      <p>Interviews</p>
    </div>

    <div className="stat-card">
      <h2>8.7</h2>
      <p>Average Score</p>
    </div>

    <div className="stat-card">
      <h2>92%</h2>
      <p>Confidence</p>
    </div>

    

  </div>

</div>
<div className="recent">

<h2>Recent Interviews</h2>

<ul>
<li>Google SDE Interview</li>
<li>Amazon Internship</li>
<li>Microsoft Backend</li>
</ul>

</div>
<div className = "space"></div>
</main>

  );
}