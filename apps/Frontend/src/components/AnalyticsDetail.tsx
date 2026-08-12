import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "../../styles/AnalyticsDetails.css";
type AnalyticsData = {
  id: string;
  interviewId: string;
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

export default function AnalyticsDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [analytics, setAnalytics] =
    useState<AnalyticsData | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        const token = localStorage.getItem("token");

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
            data.message || "Failed to fetch analytics"
          );
        }

        setAnalytics(data.analytics);
      } catch (error) {
        console.error(
          "Analytics detail error:",
          error
        );

        setError(
          "Failed to load interview analytics."
        );
      } finally {
        setLoading(false);
      }
    }

    if (id) {
      fetchAnalytics();
    }
  }, [id]);

  if (loading) {
    return (
      <div className="analytics-detail-loading">
        <h2>Loading Analytics...</h2>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="analytics-detail-page">
        <div className="analytics-detail-container">
          <div className="analytics-detail-error">
            <h1>Analytics</h1>

            <p>
              {error || "Analytics not found."}
            </p>

            <button
              className="analytics-back-btn"
              onClick={() =>
                navigate("/analytics")
              }
            >
              ← Back to Analytics
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="analytics-detail-page">

      <div className="analytics-detail-container">

        {/* BACK BUTTON */}

        <button
          className="analytics-back-btn"
          onClick={() =>
            navigate("/analytics")
          }
        >
          ← Back
        </button>


        {/* HEADER */}

        <div className="analytics-detail-header">

          <h1>Interview Analytics</h1>

          <p>
            Interview date:{" "}
            {new Date(
              analytics.createdAt
            ).toLocaleString()}
          </p>

        </div>


        {/* OVERALL SCORE */}

        <div className="analytics-score">

          <h2>Overall Score</h2>

          <div className="analytics-score-value">
            {analytics.overallScore}

            <span>/100</span>
          </div>

        </div>


        {/* INDIVIDUAL SCORES */}

        <div className="analytics-scores">

          <div className="analytics-score-card">
            <h3>Technical</h3>

            <strong>
              {analytics.technicalScore}/100
            </strong>
          </div>


          <div className="analytics-score-card">
            <h3>Communication</h3>

            <strong>
              {analytics.communicationScore}/100
            </strong>
          </div>


          <div className="analytics-score-card">
            <h3>Confidence</h3>

            <strong>
              {analytics.confidenceScore}/100
            </strong>
          </div>


          <div className="analytics-score-card">
            <h3>Problem Solving</h3>

            <strong>
              {analytics.problemSolvingScore}/100
            </strong>
          </div>

        </div>


        {/* STRENGTHS */}

        <div className="analytics-section">

          <h2>Strengths</h2>

          <div className="analytics-list">

            {analytics.strengths.map(
              (strength, index) => (
                <p key={index}>
                  <span className="strength-icon">
                    ✓
                  </span>

                  {strength}
                </p>
              )
            )}

          </div>

        </div>


        {/* IMPROVEMENTS */}

        <div className="analytics-section">

          <h2>Areas for Improvement</h2>

          <div className="analytics-list">

            {analytics.improvements.map(
              (improvement, index) => (
                <p key={index}>
                  <span className="improvement-icon">
                    •
                  </span>

                  {improvement}
                </p>
              )
            )}

          </div>

        </div>


        {/* AI FEEDBACK */}

        <div className="analytics-section feedback-section">

          <h2>AI Feedback</h2>

          <p className="analytics-feedback">
            {analytics.feedback}
          </p>

        </div>

      </div>

    </div>
  );
}