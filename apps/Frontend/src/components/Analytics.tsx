import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../../styles/Analytics.css";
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
          throw new Error(
            data.message || "Failed to fetch analytics"
          );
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
      <div className="analytics-loading">
        <h2>Loading Analytics...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div className="analytics-error">
        <div className="analytics-container">
          <h1>Analytics</h1>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="analytics-page">
      <div className="analytics-container">

        <div className="analytics-header">
          <h1>Interview Analytics</h1>

          <p>
            Review your previous interview performances.
          </p>
        </div>

        {analytics.length === 0 ? (
          <div className="analytics-empty">
            <h2>No interview analytics yet.</h2>

            <p>
              Complete an interview to see your analytics here.
            </p>
          </div>
        ) : (
          <div className="analytics-grid">

            {analytics.map((item) => (
              <div
                className="analytics-card"
                key={item.id}
              >

                <div className="analytics-card-header">
                  <h2>Interview</h2>

                  <p>
                    {new Date(
                      item.createdAt
                    ).toLocaleString()}
                  </p>
                </div>

                <div className="overall-score">
                  <span className="score-number">
                    {item.overallScore}
                  </span>

                  <span className="score-total">
                    /100
                  </span>
                </div>

                <div className="analytics-skills">

                  <div className="analytics-skill">
                    <span>Technical</span>
                    <strong>
                      {item.technicalScore}/100
                    </strong>
                  </div>

                  <div className="analytics-skill">
                    <span>Communication</span>
                    <strong>
                      {item.communicationScore}/100
                    </strong>
                  </div>

                  <div className="analytics-skill">
                    <span>Confidence</span>
                    <strong>
                      {item.confidenceScore}/100
                    </strong>
                  </div>

                  <div className="analytics-skill">
                    <span>Problem Solving</span>
                    <strong>
                      {item.problemSolvingScore}/100
                    </strong>
                  </div>

                </div>

                <button
                  className="analytics-view-btn"
                  onClick={() =>
                    navigate(
                      `/analytics/${item.interviewId}`
                    )
                  }
                >
                  View Full Analytics
                </button>

              </div>
            ))}

          </div>
        )}

      </div>
    </div>
  );
}