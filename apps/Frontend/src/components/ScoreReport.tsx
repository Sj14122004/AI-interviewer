import ScoreRing from "./ScoreRing";

export type AnalyticsData = {
  id: string;
  interviewId: string;
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  confidenceScore: number;
  problemSolvingScore: number;
  strengths: string[];
  improvements: string[];
  feedback: string;
  createdAt: string;
};

export default function ScoreReport({ analytics }: { analytics: AnalyticsData }) {
  return (
    <>
      <section className="card report-scores">
        <ScoreRing large score={analytics.overallScore} label="Overall score" />
        <div className="ring-row">
          <ScoreRing score={analytics.technicalScore} label="Technical" />
          <ScoreRing score={analytics.communicationScore} label="Communication" />
          <ScoreRing score={analytics.confidenceScore} label="Confidence" />
          <ScoreRing score={analytics.problemSolvingScore} label="Problem solving" />
        </div>
      </section>

      <section className="card">
        <h2>Feedback</h2>
        <p className="prose">{analytics.feedback}</p>
      </section>

      <div className="report-lists">
        <section className="card">
          <h2>What went well</h2>
          <ul className="list-good">
            {analytics.strengths.map((item) => <li key={item}>{item}</li>)}
            {analytics.strengths.length === 0 && <li>Nothing stood out yet. Give longer answers next time.</li>}
          </ul>
        </section>
        <section className="card">
          <h2>Practise next</h2>
          <ul className="list-improve">
            {analytics.improvements.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p className="hint">Your next interview uses these to choose questions.</p>
        </section>
      </div>
    </>
  );
}
