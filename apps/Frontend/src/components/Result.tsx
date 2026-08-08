import { useLocation, useNavigate } from "react-router-dom";
import { useParams } from "react-router-dom";
import "../styles/Result.css";

export function Result() {
  const navigate = useNavigate();
const location = useLocation();

const completed = location.state?.completed ?? false;
const questionsAnswered = location.state?.questionsAnswered ?? 0;
const { id } = useParams();
if (!completed) {
  return (
    <div className="result-page">
      <div className="result-card">

        <h1 className="result-title">
          ⚠️ No Evaluation Available
        </h1>

        <p className="result-subtitle">
          You ended the interview before answering any questions.
        </p>

        <div className="feedback-card">
          <h2>Interview Ended Early</h2>

          <p>
            No evaluation was generated because there wasn't enough
            information to assess your performance.
          </p>

          <p>
            Questions Answered: <strong>{questionsAnswered}</strong>
          </p>
        </div>

        <div className="result-buttons">
          <button onClick={() => navigate("/")}>
            Home
          </button>

          <button onClick={() => navigate(`/analytics/${id}`)}>
            Analytics
          </button>
        </div>

      </div>
    </div>
  );
}
  return (
    <div className="result-page">

      <div className="result-card">

        <h1 className="result-title">
          🎉 Interview Completed
        </h1>

        <p className="result-subtitle">
          Great job! Here is your interview performance.
        </p>

        <div className="overall-score">

          <div className="score-circle">
            <h2>84</h2>
            <span>/100</span>
          </div>

          <h3>Overall Performance</h3>

        </div>

        <div className="skills-section">

          <div className="skill">
            <span>Communication</span>
            <div className="progress">
              <div className="fill" style={{ width: "82%" }}></div>
            </div>
            <span>82%</span>
          </div>

          <div className="skill">
            <span>Technical</span>
            <div className="progress">
              <div className="fill" style={{ width: "90%" }}></div>
            </div>
            <span>90%</span>
          </div>

          <div className="skill">
            <span>Confidence</span>
            <div className="progress">
              <div className="fill" style={{ width: "75%" }}></div>
            </div>
            <span>75%</span>
          </div>

          <div className="skill">
            <span>Problem Solving</span>
            <div className="progress">
              <div className="fill" style={{ width: "86%" }}></div>
            </div>
            <span>86%</span>
          </div>

        </div>

        <div className="feedback-card">

          <h2>🤖 AI Feedback</h2>

          <p>
            You demonstrated strong React and backend knowledge.
            Improve your communication by explaining your thinking
            process in more detail while solving problems.
          </p>

        </div>

        <div className="summary-card">

          <h2>Interview Summary</h2>

          <div className="summary-row">
            <span>Duration</span>
            <span>18 Minutes</span>
          </div>

          <div className="summary-row">
            <span>Questions</span>
            <span>12</span>
          </div>

          <div className="summary-row">
            <span>Date</span>
            <span>28 July 2026</span>
          </div>

        </div>

        <div className="result-buttons">

          <button
            onClick={() => navigate("/")}
          >
            Home
          </button>

          <button
            onClick={() => navigate("/analytics")}
          >
            Analytics
          </button>

        </div>

      </div>

    </div>
  );
}