import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiJson } from "@/lib/api";
import CodeRoundReport, { type CodeRoundData } from "./CodeRoundReport";
import ScoreReport, { type AnalyticsData } from "./ScoreReport";

export default function AnalyticsDetail() {
  const { id } = useParams();
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [codeRound, setCodeRound] = useState<CodeRoundData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiJson(`/interview/${id}/analytics`)
      .then((data) => {
        setAnalytics(data.analytics);
        setCodeRound(data.codeRound);
      })
      .catch((err) => setError(err.message));
  }, [id]);

  return (
    <div className="page">
      <Link to="/analytics" className="back">Back to analytics</Link>
      {error && <p className="card empty" role="alert">{error}</p>}
      {!analytics && !error && <p className="empty">Loading this interview...</p>}
      {analytics && (
        <>
          <header className="page-head">
            <h1>Interview on {new Date(analytics.createdAt).toLocaleDateString(undefined, { dateStyle: "long" })}</h1>
          </header>
          <ScoreReport analytics={analytics} />
          {codeRound && <CodeRoundReport round={codeRound} />}
          <div className="actions">
            <Link to={`/conversation-history/${id}`} className="btn btn-quiet">Read the conversation</Link>
          </div>
        </>
      )}
    </div>
  );
}
