import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

export type ScorePoint = { id: string; date: Date; score: number };

const HEIGHT = 260;
const PAD = { top: 20, right: 44, bottom: 32, left: 36 };
const TICKS = [0, 25, 50, 75, 100];

const day = (date: Date) => date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
const full = (date: Date) => date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

// One line, oldest interview on the left.
export default function ScoreChart({ points, label }: { points: ScorePoint[]; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const plotWidth = width - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const last = points.length - 1;
  const x = (i: number) => PAD.left + (last === 0 ? plotWidth / 2 : (i / last) * plotWidth);
  const y = (score: number) => PAD.top + (1 - score / 100) * plotHeight;

  const line = points.map((point, i) => `${i ? "L" : "M"}${x(i)},${y(point.score)}`).join("");
  const area = `${line}L${x(last)},${y(0)}L${x(0)},${y(0)}Z`;

  // Date labels are thinned out so they never overlap.
  const step = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(plotWidth / 76))));
  const showDate = (i: number) => (last - i) % step === 0;

  function onPointerMove(event: PointerEvent) {
    const offset = event.clientX - box.current!.getBoundingClientRect().left - PAD.left;
    setActive(last === 0 ? 0 : Math.min(last, Math.max(0, Math.round((offset / plotWidth) * last))));
  }

  function onKeyDown(event: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setActive((current) => Math.min(last, Math.max(0, (current ?? last) + move)));
  }

  const point = active === null ? undefined : points[active];
  const lastPoint = points[last]!;

  return (
    <>
      <div
        ref={box}
        className="chart"
        tabIndex={0}
        role="group"
        aria-label={`${label} score for ${points.length} interviews, latest ${lastPoint.score} out of 100. Use the left and right arrow keys to read each one.`}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setActive(null)}
        onFocus={(event) => event.currentTarget.matches(":focus-visible") && setActive(last)}
        onBlur={() => setActive(null)}
        onKeyDown={onKeyDown}
      >
        <svg width={width} height={HEIGHT} aria-hidden>
          {TICKS.map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} className="chart-grid" />
              <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end">{tick}</text>
            </g>
          ))}
          {points.map((item, i) => showDate(i) && (
            <text key={item.id} x={x(i)} y={HEIGHT - 8} textAnchor="middle">{day(item.date)}</text>
          ))}
          {point && <line x1={x(active!)} x2={x(active!)} y1={PAD.top} y2={y(0)} className="chart-cross" />}
          {last > 0 && <path d={area} className="chart-area" />}
          {last > 0 && <path d={line} className="chart-line" />}
          {points.map((item, i) => (
            <circle key={item.id} cx={x(i)} cy={y(item.score)} r={i === active ? 7 : 5} className="chart-dot" />
          ))}
          <text x={x(last) + 12} y={y(lastPoint.score) + 5} className="chart-end">{lastPoint.score}</text>
        </svg>
        {point && (
          <div
            className="chart-tip"
            role="status"
            style={{
              left: Math.min(width - 90, Math.max(90, x(active!))),
              top: y(point.score) < 90 ? y(point.score) + 16 : y(point.score) - 72,
            }}
          >
            <strong>{point.score} out of 100</strong>
            <span>{full(point.date)}</span>
          </div>
        )}
      </div>
      <details className="chart-table">
        <summary>Show as a table</summary>
        <table>
          <thead><tr><th>Interview</th><th>{label}</th></tr></thead>
          <tbody>
            {[...points].reverse().map((item) => (
              <tr key={item.id}><td>{full(item.date)}</td><td>{item.score}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
