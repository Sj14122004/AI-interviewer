import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { apiJson, postJson, SLOW } from "@/lib/api";
import CodeRoundReport, { type CodeRoundData } from "./CodeRoundReport";
import ReviewForm from "./ReviewForm";
import ScoreReport, { type AnalyticsData } from "./ScoreReport";

type ResultData = {
  analytics: AnalyticsData;
  codeRound: CodeRoundData | null;
  questionCount: number;
  duration: number;
  date: string;
};

export function Result() {
  const { state } = useLocation();
  const { id } = useParams();
  const [result, setResult] = useState<ResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = () =>
    apiJson<ResultData>(`/interview/${id}/analytics`)
      .then(setResult)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, [id]);

  async function retry() {
    setLoading(true);
    setError("");

    try {
      const data = await postJson("/interview/stop", { interviewId: id }, SLOW);
      if (data.evaluationFailed) throw new Error(data.message);
      await load();
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  if (loading) {
    return <div className="page"><p className="empty">Scoring your interview...</p></div>;
  }

  if (!result) {
    const unanswered = state?.completed === false;

    return (
      <div className="page">
        <div className="card empty">
          <h1>{unanswered ? "No answers to score" : "This interview has no score yet"}</h1>
          <p>
            {unanswered
              ? "You ended the interview before answering a question, so there is nothing to evaluate."
              : error}
          </p>
          <div className="actions">
            {!unanswered && (
              <button type="button" className="btn" onClick={retry}>Score it again</button>
            )}
            <Link to="/interview" className="btn btn-quiet">Start a new interview</Link>
          </div>
        </div>
      </div>
    );
  }

  const { analytics, codeRound, questionCount, duration, date } = result;

  return (
    <div className="page">
      <header className="page-head">
        <h1>Your interview results</h1>
        <p>
          {new Date(date).toLocaleString()}, {questionCount} questions in{" "}
          {Math.floor(duration / 60)} min {duration % 60} sec
        </p>
      </header>
      <ScoreReport analytics={analytics} />
      {codeRound && <CodeRoundReport round={codeRound} />}
      <div className="actions">
        <Link to="/interview" className="btn">Practise again</Link>
        <Link to={`/conversation-history/${id}`} className="btn btn-quiet">Read the conversation</Link>
      </div>
      {analytics.overallScore > 0 && <ReviewForm />}
    </div>
  );
}
