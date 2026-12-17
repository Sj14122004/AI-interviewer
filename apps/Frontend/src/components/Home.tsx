import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiJson } from "@/lib/api";
import { userName } from "@/lib/session";
import ScoreChart from "./ScoreChart";
import type { AnalyticsData } from "./ScoreReport";
import ScoreRing from "./ScoreRing";

type Interview = { id: string; createdAt: string; analytics: AnalyticsData | null };
type Scored = Interview & { analytics: AnalyticsData };

const SKILLS = [
  { key: "overallScore", label: "Overall" },
  { key: "technicalScore", label: "Technical" },
  { key: "communicationScore", label: "Communication" },
  { key: "confidenceScore", label: "Confidence" },
  { key: "problemSolvingScore", label: "Problem solving" },
] as const;

type SkillKey = (typeof SKILLS)[number]["key"];

// Mean of one score over every scored interview.
const average = (items: Scored[], key: SkillKey) =>
  Math.round(items.reduce((sum, item) => sum + item.analytics[key], 0) / items.length);

export default function Home() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [skill, setSkill] = useState<SkillKey>("overallScore");

  useEffect(() => {
    apiJson("/interviews/history")
      .then((data) => setInterviews(data.interviews))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  // Newest first. A zero overall score means the interview was never scored.
  const scored = interviews.filter((item): item is Scored => !!item.analytics?.overallScore);
  const unscored = interviews.length - scored.length;
  const latest = scored[0];
  const best = scored.reduce<Scored | undefined>(
    (top, item) => (!top || item.analytics.overallScore > top.analytics.overallScore ? item : top),
    undefined,
  );
  const name = userName().split(" ")[0];
  const selected = SKILLS.find((item) => item.key === skill)!;

  return (
    <div className="page">
      <header className="page-head home-head">
        <div>
          <h1>{name ? `Welcome back, ${name}` : "Welcome back"}</h1>
          <p>See how your interviews are going and what to practise next.</p>
        </div>
        <Link to="/interview" className="btn">Start interview</Link>
      </header>

      {loading && <p className="empty">Loading your interviews...</p>}
      {error && <p className="card empty" role="alert">{error}</p>}

      {!loading && !error && !latest && (
        <div className="card empty">
          <h2>Your progress starts here</h2>
          <p>Finish one interview and your scores appear as a graph on this page.</p>
          <Link to="/interview" className="btn">Start interview</Link>
        </div>
      )}

      {latest && best && (
        <div className="home-cards">
          <div className="home-grid">
            <section className="card">
              <h2>Skill scores, all interviews</h2>
              <div className="home-rings">
                {SKILLS.slice(1).map(({ key, label }) => (
                  <ScoreRing key={key} score={average(scored, key)} label={label} />
                ))}
              </div>
            </section>
            <dl className="card home-stats">
              <div>
                <dt>Overall score</dt>
                <dd>{average(scored, "overallScore")}%</dd>
                <dd>{scored.length === 1 ? "From your first interview" : `Average of all ${scored.length} interviews`}</dd>
              </div>
              <div>
                <dt>Best score</dt>
                <dd>{best.analytics.overallScore}%</dd>
                <dd>{new Date(best.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</dd>
              </div>
              <div>
                <dt>Interviews scored</dt>
                <dd>{scored.length}</dd>
                <dd>{unscored ? `${unscored} more without a score` : "All of your interviews"}</dd>
              </div>
            </dl>
          </div>

          <section className="card">
            <div className="chart-head">
              <h2>Score by interview</h2>
              <div className="segments" role="group" aria-label="Skill to show">
                {SKILLS.map(({ key, label }) => (
                  <button key={key} type="button" aria-pressed={key === skill} onClick={() => setSkill(key)}>{label}</button>
                ))}
              </div>
            </div>
            <ScoreChart
              label={selected.label}
              points={[...scored].reverse().map((item) => ({
                id: item.id,
                date: new Date(item.createdAt),
                score: item.analytics[skill],
              }))}
            />
            {scored.length === 1 && <p className="hint">Finish another interview to see your trend.</p>}
          </section>

          <section className="card">
            <h2>Practise next</h2>
            {latest.analytics.improvements.length > 0 ? (
              <ul className="next-list">
                {latest.analytics.improvements.slice(0, 3).map((item) => <li key={item}>{item}</li>)}
              </ul>
            ) : (
              <p className="hint">Nothing was flagged in your latest interview.</p>
            )}
            <Link to={`/analytics/${latest.id}`} className="text-link">Open your latest report</Link>
          </section>
        </div>
      )}
    </div>
  );
}
