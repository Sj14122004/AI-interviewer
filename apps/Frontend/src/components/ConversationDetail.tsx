import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiJson } from "@/lib/api";
import { ChatSkeleton } from "./Skeleton";

type Message = {
  id: string;
  message: string;
  type: "User" | "Assistant";
};

export default function ConversationDetail() {
  const { id } = useParams();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiJson(`/interview/${id}/conversation`)
      .then((data) => setMessages(data.messages))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="page">
      <Link to="/conversation-history" className="back">Back to history</Link>
      <header className="page-head">
        <h1>Conversation</h1>
      </header>

      {loading && <ChatSkeleton label="Loading the conversation..." />}
      {error && <p className="card empty" role="alert">{error}</p>}
      {!loading && !error && messages.length === 0 && (
        <p className="card empty">This interview ended before the first question.</p>
      )}

      <div className="chat">
        {messages.map((message) => (
          <div key={message.id} className={message.type === "Assistant" ? "chat-ai" : "chat-you"}>
            <strong>{message.type === "Assistant" ? "Interviewer" : "You"}</strong>
            <p>{message.message}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
