import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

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
        Loading conversation history...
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
        Conversation History
      </h1>

      <p
        style={{
          color: "#94a3b8",
          marginBottom: "30px",
        }}
      >
        View your previous AI interview conversations.
      </p>

      {interviews.length === 0 ? (
        <div
          style={{
            background: "#1e293b",
            padding: "30px",
            borderRadius: "16px",
            border: "1px solid #334155",
          }}
        >
          <h2>No interview history yet.</h2>

          <p style={{ color: "#94a3b8" }}>
            Complete an interview to see your conversation history here.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fill, minmax(320px, 1fr))",
            gap: "20px",
          }}
        >
          {interviews.map((interview) => (
            <div
              key={interview.id}
              style={{
                background: "#1e293b",
                borderRadius: "16px",
                padding: "24px",
                border: "1px solid #334155",
              }}
            >
              <h2>Interview</h2>

              <p
                style={{
                  color: "#94a3b8",
                  fontSize: "14px",
                }}
              >
                {new Date(interview.createdAt).toLocaleString()}
              </p>

              <p>
                Status:{" "}
                <strong>{interview.status}</strong>
              </p>

              {interview.analytics ? (
                <p>
                  Overall Score:{" "}
                  <strong>
                    {interview.analytics.overallScore}/100
                  </strong>
                </p>
              ) : (
                <p style={{ color: "#94a3b8" }}>
                  No analytics available
                </p>
              )}

              <button
                onClick={() =>
                    navigate(`/conversation-history/${interview.id}`)
                }
                style={{
                  width: "100%",
                  marginTop: "15px",
                  padding: "12px",
                  border: "none",
                  borderRadius: "8px",
                  cursor: "pointer",
                  fontSize: "15px",
                }}
              >
                View Conversation
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}