import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import "../styles/Result.css";

type Analytics = {
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  confidenceScore: number;
  problemSolvingScore: number;
  strengths: string[];
  improvements: string[];
  feedback: string;
  createdAt: string;
};

type ResultData = {
  analytics: Analytics;
  questionCount: number;
  duration: number;
  date: string;
};

export function Result() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();

  const completed = location.state?.completed ?? false;
  const questionsAnswered = location.state?.questionsAnswered ?? 0;

  const [result, setResult] = useState<ResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchResult() {
      try {
        if (!id || !completed) {
          setLoading(false);
          return;
        }

        const token = localStorage.getItem("token");

if (!token) {
  throw new Error("Authentication required");
}

      const response = await fetch(
        `http://localhost:3001/api/v1/interview/${id}/analytics`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Failed to fetch interview result"
          );
        }

        setResult({
          analytics: data.analytics,
          questionCount: data.questionCount,
          duration:
            data.duration > 0
              ? data.duration
              : location.state?.duration ?? 0,
          date: data.date,
        });

      } catch (error) {
        console.error("Result error:", error);
        setError("Failed to load interview result.");
      } finally {
        setLoading(false);
      }
    }

    fetchResult();
  }, [id, completed]);

  // =====================================================
  // INTERVIEW ENDED WITHOUT COMPLETION
  // =====================================================

  if (!completed) {
    return (
      <div className="result-page">
        <div className="result-card">

          <h1 className="result-title">
            ⚠️ No Evaluation Available
          </h1>

          <p className="result-subtitle">
            You ended the interview before completing it.
          </p>

          <div className="feedback-card">
            <h2>Interview Ended Early</h2>

            <p>
              No evaluation was generated because there wasn't
              enough information to assess your performance.
            </p>

            <p>
              Questions Answered:{" "}
              <strong>{questionsAnswered}</strong>
            </p>
          </div>

          <div className="result-buttons">
            <button onClick={() => navigate("/")}>
              Home
            </button>

            <button onClick={() => navigate("/analytics")}>
              Analytics
            </button>
          </div>

        </div>
      </div>
    );
  }

  // =====================================================
  // LOADING
  // =====================================================

  if (loading) {
    return (
      <div className="result-page">
        <div className="result-card">
          <h1>Loading Interview Result...</h1>
        </div>
      </div>
    );
  }

  // =====================================================
  // ERROR
  // =====================================================

  if (error || !result) {
    return (
      <div className="result-page">
        <div className="result-card">

          <h1>Unable to load result</h1>

          <p>
            {error || "Interview result not found."}
          </p>

          <button onClick={() => navigate("/")}>
            Home
          </button>

        </div>
      </div>
    );
  }

  const { analytics, questionCount, duration, date } = result;

  // =====================================================
  // COMPLETED INTERVIEW
  // =====================================================

  return (
    <div className="result-page">

      <div className="result-card">

        <h1 className="result-title">
          🎉 Interview Completed
        </h1>

        <p className="result-subtitle">
          Great job! Here is your interview performance.
        </p>

        {/* ================= OVERALL SCORE ================= */}

        <div className="overall-score">

          <div className="score-circle">

            <h2>{analytics.overallScore}</h2>

            <span>/100</span>

          </div>

          <h3>Overall Performance</h3>

        </div>

        {/* ================= SKILLS ================= */}

        <div className="skills-section">

          <div className="skill">

            <span>Communication</span>

            <div className="progress">

              <div
                className="fill"
                style={{
                  width: `${analytics.communicationScore}%`,
                }}
              />

            </div>

            <span>
              {analytics.communicationScore}%
            </span>

          </div>


          <div className="skill">

            <span>Technical</span>

            <div className="progress">

              <div
                className="fill"
                style={{
                  width: `${analytics.technicalScore}%`,
                }}
              />

            </div>

            <span>
              {analytics.technicalScore}%
            </span>

          </div>


          <div className="skill">

            <span>Confidence</span>

            <div className="progress">

              <div
                className="fill"
                style={{
                  width: `${analytics.confidenceScore}%`,
                }}
              />

            </div>

            <span>
              {analytics.confidenceScore}%
            </span>

          </div>


          <div className="skill">

            <span>Problem Solving</span>

            <div className="progress">

              <div
                className="fill"
                style={{
                  width: `${analytics.problemSolvingScore}%`,
                }}
              />

            </div>

            <span>
              {analytics.problemSolvingScore}%
            </span>

          </div>

        </div>

        {/* ================= FEEDBACK ================= */}

        <div className="feedback-card">

          <h2>🤖 AI Feedback</h2>

          <p>
            {analytics.feedback}
          </p>

        </div>

        {/* ================= SUMMARY ================= */}

        <div className="summary-card">

          <h2>Interview Summary</h2>

          <div className="summary-row">
            <span>Duration</span>
            <span>
              {Math.floor(duration / 60)} min {duration % 60} sec
            </span>
          </div>


          <div className="summary-row">

            <span>Questions</span>

            <span>
              {questionCount}
            </span>

          </div>


          <div className="summary-row">

            <span>Date</span>

            <span>
              {new Date(date).toLocaleString()}
            </span>

          </div>

        </div>

        {/* ================= BUTTONS ================= */}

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