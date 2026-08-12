import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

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

  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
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
          throw new Error(data.message || "Failed to fetch analytics");
        }

        setAnalytics(data.analytics);
      } catch (error) {
        console.error("Analytics detail error:", error);
        setError("Failed to load interview analytics.");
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
      <div className="analytics-detail-page">
        <h1>Loading Analytics...</h1>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="analytics-detail-page">
        <h1>Analytics</h1>
        <p>{error || "Analytics not found."}</p>

        <button onClick={() => navigate("/analytics")}>
          Back to Analytics
        </button>
      </div>
    );
  }

  return (
    <div className="analytics-detail-page">
      <button
        onClick={() => navigate("/analytics")}
        style={{
          marginBottom: "30px",
          padding: "10px 18px",
          borderRadius: "8px",
          border: "none",
          cursor: "pointer",
        }}
      >
        ← Back
      </button>

      <h1>Interview Analytics</h1>

      <p>
        Interview date:{" "}
        {new Date(analytics.createdAt).toLocaleString()}
      </p>

      {/* Overall Score */}
      <div className="analytics-score">
        <h2>Overall Score</h2>

        <div>
          {analytics.overallScore}
          <span>/100</span>
        </div>
      </div>

      {/* Individual Scores */}
      <div className="analytics-scores">
        <div>
          <h3>Technical</h3>
          <strong>{analytics.technicalScore}/100</strong>
        </div>

        <div>
          <h3>Communication</h3>
          <strong>{analytics.communicationScore}/100</strong>
        </div>

        <div>
          <h3>Confidence</h3>
          <strong>{analytics.confidenceScore}/100</strong>
        </div>

        <div>
          <h3>Problem Solving</h3>
          <strong>{analytics.problemSolvingScore}/100</strong>
        </div>
      </div>

      {/* Strengths */}
      <div className="analytics-section">
        <h2>Strengths</h2>

        {analytics.strengths.map((strength, index) => (
          <p key={index}>✓ {strength}</p>
        ))}
      </div>

      {/* Improvements */}
      <div className="analytics-section">
        <h2>Areas for Improvement</h2>

        {analytics.improvements.map((improvement, index) => (
          <p key={index}>• {improvement}</p>
        ))}
      </div>

      {/* AI Feedback */}
      <div className="analytics-section">
        <h2>AI Feedback</h2>

        <p>{analytics.feedback}</p>
      </div>
    </div>
  );
}