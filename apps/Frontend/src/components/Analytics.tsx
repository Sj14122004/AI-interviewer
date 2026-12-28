import { Link } from "react-router-dom";
import { usePages } from "@/lib/usePages";
import type { AnalyticsData } from "./ScoreReport";
import ScoreRing from "./ScoreRing";
import { ScoreRowSkeleton } from "./Skeleton";

export default function Analytics() {
  const { items: analytics, loading, error, hasMore, loadingMore, more } = usePages<AnalyticsData>(
    "/interviews/analytics",
    (data) => ({ items: data.analytics, nextCursor: data.nextCursor }),
  );

  return (
    <div className="page">
      <header className="page-head">
        <h1>Analytics</h1>
        <p>Scores from every interview you have finished.</p>
      </header>

      {loading && <ScoreRowSkeleton label="Loading your scores..." />}
      {error && <p className="card empty" role="alert">{error}</p>}

      {!loading && !error && analytics.length === 0 && (
        <div className="card empty">
          <h2>No scores yet</h2>
          <p>Finish an interview and its scores appear here.</p>
          <Link to="/interview" className="btn">Start interview</Link>
        </div>
      )}

      <div className="rows">
        {analytics.map((item) => (
          <Link key={item.id} to={`/analytics/${item.interviewId}`} className="card score-row">
            <div>
              <strong>{new Date(item.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</strong>
              <span>{new Date(item.createdAt).toLocaleTimeString(undefined, { timeStyle: "short" })}</span>
            </div>
            <ScoreRing score={item.overallScore} label="Overall" />
            <ScoreRing score={item.technicalScore} label="Technical" />
            <ScoreRing score={item.communicationScore} label="Communication" />
            <ScoreRing score={item.confidenceScore} label="Confidence" />
            <ScoreRing score={item.problemSolvingScore} label="Problem solving" />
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
