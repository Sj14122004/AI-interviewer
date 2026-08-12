import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../../styles/ConversationHistory.css";

type Interview = {
  id: string;
  candidateName: string | null;
  createdAt: string;
  status: string;
  analytics: {
    overallScore: number;
    technicalScore: number;
    communicationScore: number;
    confidenceScore: number;
    problemSolvingScore: number;
  } | null;
};

export default function ConversationHistory() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);

  const navigate = useNavigate();

  useEffect(() => {
    async function fetchInterviews() {
      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          "http://localhost:3001/api/v1/interviews/history",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Failed to fetch interview history"
          );
        }

        setInterviews(data.interviews || []);
      } catch (error) {
        console.error("History error:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchInterviews();
  }, []);

  if (loading) {
    return (
      <div className="conversation-history-loading">
        Loading conversation history...
      </div>
    );
  }

  return (
    <div className="conversation-history-page">
      <div className="conversation-history-container">

        <div className="conversation-history-header">
          <h1>Conversation History</h1>

          <p>
            View your previous AI interview conversations.
          </p>
        </div>

        {interviews.length === 0 ? (
          <div className="conversation-history-empty">
            <h2>No interview history yet.</h2>

            <p>
              Complete an interview to see your conversation history here.
            </p>
          </div>
        ) : (
          <div className="history-grid">
            {interviews.map((interview) => (
              <div
                key={interview.id}
                className="history-card"
              >
                <h2>Interview</h2>

                <p className="history-date">
                  {new Date(interview.createdAt).toLocaleString()}
                </p>

                <p className="history-status">
                  Status:{" "}
                  <strong>{interview.status}</strong>
                </p>

                {interview.analytics ? (
                  <p className="history-score-text">
                    Overall Score:{" "}
                    <strong>
                      {interview.analytics.overallScore}/100
                    </strong>
                  </p>
                ) : (
                  <p className="history-no-analytics">
                    No analytics available
                  </p>
                )}

                <button
                  className="history-view-btn"
                  onClick={() =>
                    navigate(
                      `/conversation-history/${interview.id}`
                    )
                  }
                >
                  View Conversation
                </button>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}