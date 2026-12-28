import { Link } from "react-router-dom";
import { usePages } from "@/lib/usePages";
import { HistorySkeleton } from "./Skeleton";

type Interview = {
  id: string;
  candidateName: string | null;
  createdAt: string;
  status: "Pre" | "InProgress" | "Done";
  analytics: { overallScore: number } | null;
};

const STATUS = { Pre: "Not started", InProgress: "Not finished", Done: "Finished" };

export default function ConversationHistory() {
  const { items: interviews, loading, error, hasMore, loadingMore, more } = usePages<Interview>(
    "/interviews/history",
    (data) => ({ items: data.interviews, nextCursor: data.nextCursor }),
  );

  return (
    <div className="page">
      <header className="page-head">
        <h1>Interview history</h1>
        <p>Read back every question and answer.</p>
      </header>

      {loading && <HistorySkeleton label="Loading your interviews..." />}
      {error && <p className="card empty" role="alert">{error}</p>}

      {!loading && !error && interviews.length === 0 && (
        <div className="card empty">
          <h2>No interviews yet</h2>
          <p>Your conversations appear here after your first interview.</p>
          <Link to="/interview" className="btn">Start interview</Link>
        </div>
      )}

      <div className="rows">
        {interviews.map((interview) => (
          <Link key={interview.id} to={`/conversation-history/${interview.id}`} className="card history-row">
            <strong>{new Date(interview.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</strong>
            <span>{interview.analytics ? "Finished" : STATUS[interview.status]}</span>
            <span>{interview.analytics ? `${interview.analytics.overallScore} out of 100` : "No score"}</span>
          </Link>
        ))}
      </div>
      {hasMore && (
        <div className="actions">
          <button type="button" className="btn btn-quiet" onClick={more} disabled={loadingMore}>
            {loadingMore ? "Loading..." : "Show more"}
          </button>
        </div>
      )}
    </div>
  );
}
