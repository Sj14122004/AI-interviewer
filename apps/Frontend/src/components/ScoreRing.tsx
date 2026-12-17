type ScoreRingProps = {
  score: number;
  label: string;
  large?: boolean;
};

const RADIUS = 45;
const LENGTH = 2 * Math.PI * RADIUS;

// Green from 70 upwards, orange below.
export default function ScoreRing({ score, label, large }: ScoreRingProps) {
  return (
    <div className={`score-ring ${large ? "score-ring-large" : ""}`}>
      <div className="ring-dial">
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r={RADIUS} stroke="#eef2f0" />
          {score > 0 && (
            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              stroke={score >= 70 ? "var(--green-bright)" : "var(--amber)"}
              strokeLinecap="round"
              strokeDasharray={`${(score / 100) * LENGTH} ${LENGTH}`}
              transform="rotate(-90 50 50)"
            />
          )}
        </svg>
        <strong>{score}%</strong>
      </div>
      <span>{label}</span>
    </div>
  );
}
