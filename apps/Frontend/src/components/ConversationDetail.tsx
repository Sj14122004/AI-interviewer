import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

type Message = {
  id: string;
  message: string;
  type: "User" | "Assistant";
  interviewId: string;
  createdAt: string;
};

export default function ConversationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchConversation() {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Authentication required");
        }

const response = await fetch(
  `http://localhost:3001/api/v1/interview/${id}/conversation`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
);

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Failed to load conversation"
          );
        }

        setMessages(data.messages || []);
      } catch (error) {
        console.error("Conversation error:", error);
      } finally {
        setLoading(false);
      }
    }

    if (id) {
      fetchConversation();
    }
  }, [id]);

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
        Loading conversation...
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
      <button
        onClick={() => navigate("/conversation-history")}
        style={{
          padding: "10px 18px",
          border: "none",
          borderRadius: "8px",
          cursor: "pointer",
          marginBottom: "25px",
        }}
      >
        ← Back to History
      </button>

      <h1>Conversation History</h1>

      <p
        style={{
          color: "#94a3b8",
          marginBottom: "30px",
        }}
      >
        Complete interview questions and answers.
      </p>

      {messages.length === 0 ? (
        <div
          style={{
            background: "#1e293b",
            padding: "25px",
            borderRadius: "16px",
          }}
        >
          No conversation found.
        </div>
      ) : (
        <div>
          {messages.map((message, index) => (
            <div
              key={message.id}
              style={{
                background: "#1e293b",
                border: "1px solid #334155",
                borderRadius: "16px",
                padding: "24px",
                marginBottom: "18px",
              }}
            >
              <div
                style={{
                  fontWeight: "bold",
                  marginBottom: "12px",
                  color:
                    message.type === "Assistant"
                      ? "#a78bfa"
                      : "#60a5fa",
                }}
              >
                {message.type === "Assistant"
                  ? `🤖 Question ${Math.ceil((index + 1) / 2)} — Interviewer`
                  : "👤 Your Answer"}
              </div>

              <p
                style={{
                  color: "#e2e8f0",
                  lineHeight: "1.7",
                  margin: 0,
                }}
              >
                {message.message}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}