import { useEffect, useState } from "react";

const SECONDS = 30;

type LeftScreenWarningProps = { onReturn: () => void; onEnd: () => void };

// Shown when full screen is closed or the window is minimised. The interview
// ends when the time runs out.
export default function LeftScreenWarning({ onReturn, onEnd }: LeftScreenWarningProps) {
  const [deadline] = useState(() => Date.now() + SECONDS * 1000);
  const [left, setLeft] = useState(SECONDS);

  // Compared with the clock, because browsers slow timers in a hidden window.
  useEffect(() => {
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 250);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (left === 0) onEnd();
  }, [left]);

  return (
    <div className="overlay" role="alertdialog" aria-modal="true" aria-labelledby="left-title" aria-describedby="left-text">
      <div className="card">
        <h2 id="left-title">You left the interview screen</h2>
        <p id="left-text">
          Go back to full screen to continue. Otherwise the interview ends and your answers so far are scored.
        </p>
        <p className="left-time"><strong>{left}</strong> seconds left</p>
        <div className="actions">
          <button type="button" className="btn return-btn" autoFocus onClick={onReturn}>Back to the interview</button>
          <button type="button" className="btn btn-danger" onClick={onEnd}>End interview</button>
        </div>
      </div>
    </div>
  );
}
