// Grey shapes in the place of content that is still loading. They use the
// same classes as the real rows and cards, so nothing moves when it arrives.
// Screen readers hear the label instead.

function Line({ width }: { width: string }) {
  return <span className="skeleton" style={{ width }}>&nbsp;</span>;
}

function Status({ label }: { label: string }) {
  return <p className="sr-only" role="status">{label}</p>;
}

export function HistorySkeleton({ label }: { label: string }) {
  return (
    <div className="rows" aria-hidden={false}>
      <Status label={label} />
      {[0, 1, 2].map((i) => (
        <div key={i} className="card history-row" aria-hidden>
          <strong><Line width="55%" /></strong>
          <span><Line width="70%" /></span>
          <span><Line width="90%" /></span>
        </div>
      ))}
    </div>
  );
}

export function ScoreRowSkeleton({ label }: { label: string }) {
  return (
    <div className="rows">
      <Status label={label} />
      {[0, 1, 2].map((i) => (
        <div key={i} className="card score-row" aria-hidden>
          <div>
            <strong><Line width="70%" /></strong>
            <span><Line width="40%" /></span>
          </div>
          {[0, 1, 2, 3, 4].map((ring) => (
            <div key={ring} className="score-ring">
              <div className="ring-dial skeleton-ring" />
              <span><Line width="60px" /></span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function HomeSkeleton({ label }: { label: string }) {
  return (
    <div className="home-cards">
      <Status label={label} />
      <div className="home-grid" aria-hidden>
        <section className="card skeleton-card" style={{ minHeight: 437 }} />
        <section className="card skeleton-card" style={{ minHeight: 297 }} />
      </div>
      <section className="card skeleton-card" style={{ minHeight: 393 }} aria-hidden />
    </div>
  );
}

export function ChatSkeleton({ label }: { label: string }) {
  return (
    <div className="chat">
      <Status label={label} />
      {["chat-ai", "chat-you", "chat-ai"].map((side, i) => (
        <div key={i} className={`${side} skeleton-bubble`} aria-hidden>
          <strong><Line width="80px" /></strong>
          <p><Line width="100%" /></p>
        </div>
      ))}
    </div>
  );
}

export function ReportSkeleton({ label }: { label: string }) {
  return (
    <>
      <Status label={label} />
      <header className="page-head" aria-hidden>
        <h1><Line width="60%" /></h1>
      </header>
      <section className="card skeleton-card" style={{ minHeight: 248 }} aria-hidden />
      <section className="card skeleton-card" style={{ minHeight: 211, marginTop: 16 }} aria-hidden />
    </>
  );
}
