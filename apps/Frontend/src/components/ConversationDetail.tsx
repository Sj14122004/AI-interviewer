import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "../../styles/ConversationDetail.css";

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
      <div className="conversation-loading">
        Loading conversation...
      </div>
    );
  }

  return (
    <div className="conversation-page">
      <div className="conversation-container">

        <button
          className="conversation-back-btn"
          onClick={() => navigate("/conversation-history")}
        >
          ← Back to History
        </button>

        <div className="conversation-header">
          <h1>Conversation History</h1>

          <p>
            Complete interview questions and answers.
          </p>
        </div>

        {messages.length === 0 ? (
          <div className="conversation-empty">
            No conversation found.
          </div>
        ) : (
          <div className="conversation-list">
            {messages.map((message, index) => (
              <div
                key={message.id}
                className={`conversation-message ${
                  message.type === "Assistant"
                    ? "interviewer-message"
                    : "candidate-message"
                }`}
              >
                <div className="message-label">
                  {message.type === "Assistant"
                    ? `🤖 Question ${Math.ceil(
                        (index + 1) / 2
                      )} — Interviewer`
                    : "👤 Your Answer"}
                </div>

                <p className="message-text">
                  {message.message}
                </p>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}