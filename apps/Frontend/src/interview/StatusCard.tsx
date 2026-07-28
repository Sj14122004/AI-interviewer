import "../styles/StatusCard.css";

type StatusCardProps = {
  status: string;
};

export default function StatusCard({ status }: StatusCardProps) {
  return (
    <div className="status-card">
      <h3>Interview Status</h3>

      <div className="status-badge">
        {status}
      </div>

      <p>
        The AI interviewer is waiting for your next action.
      </p>
    </div>
  );
}