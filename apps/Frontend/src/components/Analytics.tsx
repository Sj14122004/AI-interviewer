import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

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

export default function Analytics() {
  const [analytics, setAnalytics] = useState<AnalyticsData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        const token = localStorage.getItem("token");

const response = await fetch(
  "http://localhost:3001/api/v1/interviews/analytics",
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

        setAnalytics(data.analytics || []);
      } catch (error) {
        console.error("Analytics error:", error);
        setError("Failed to load analytics.");
      } finally {
        setLoading(false);
      }
    }

    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#0f172a",
          color: "white",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <h2>Loading Analytics...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#0f172a",
          color: "white",
          padding: "40px",
        }}
      >
        <h1>Analytics</h1>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        color: "white",
        padding: "40px",
      }}
    >
      <h1 style={{ fontSize: "32px", marginBottom: "10px" }}>
        Interview Analytics
      </h1>

      <p style={{ color: "#94a3b8", marginBottom: "30px" }}>
        Review your previous interview performances.
      </p>

      {analytics.length === 0 ? (
        <div
          style={{
            background: "#1e293b",
            padding: "30px",
            borderRadius: "12px",
          }}
        >
          <h2>No interview analytics yet.</h2>
          <p style={{ color: "#94a3b8" }}>
            Complete an interview to see your analytics here.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
            gap: "20px",
          }}
        >
          {analytics.map((item) => (
            <div
              key={item.id}
              style={{
                background: "#1e293b",
                borderRadius: "16px",
                padding: "24px",
                border: "1px solid #334155",
              }}
            >
              <h2 style={{ marginBottom: "8px" }}>
                Interview
              </h2>

              <p
                style={{
                  color: "#94a3b8",
                  fontSize: "14px",
                  marginBottom: "20px",
                }}
              >
                {new Date(item.createdAt).toLocaleString()}
              </p>

              <div
                style={{
                  fontSize: "42px",
                  fontWeight: "bold",
                  marginBottom: "20px",
                }}
              >
                {item.overallScore}
                <span
                  style={{
                    fontSize: "18px",
                    color: "#94a3b8",
                  }}
                >
                  /100
                </span>
              </div>

              <div style={{ marginBottom: "20px" }}>
                <p>Technical: {item.technicalScore}/100</p>
                <p>Communication: {item.communicationScore}/100</p>
                <p>Confidence: {item.confidenceScore}/100</p>
                <p>
                  Problem Solving: {item.problemSolvingScore}/100
                </p>
              </div>

              <button
                onClick={() =>
                  navigate(`/analytics/${item.interviewId}`)
                }
                style={{
                  width: "100%",
                  padding: "12px",
                  border: "none",
                  borderRadius: "8px",
                  cursor: "pointer",
                  fontSize: "15px",
                }}
              >
                View Full Analytics
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}