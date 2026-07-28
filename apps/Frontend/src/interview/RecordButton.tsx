import "../styles/RecordButton.css";

type RecordButtonProps = {
  recording: boolean;
  onStart: () => void;
  onStop: () => void;
};

export default function RecordButton({
  recording,
  onStart,
  onStop,
}: RecordButtonProps) {
  return (
    <div className="record-container">
      {!recording ? (
        <button className="record-btn" onClick={onStart}>
          🎤
        </button>
      ) : (
        <button className="record-btn recording" onClick={onStop}>
          ⏹
        </button>
      )}

      <p className="record-status">
        {recording ? "Listening..." : "Click to start recording"}
      </p>
    </div>
  );
}