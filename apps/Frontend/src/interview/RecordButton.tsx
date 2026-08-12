import "../styles/RecordButton.css";

type RecordButtonProps = {
  recording: boolean;
  disabled?: boolean;
  onStart: () => void;
  onStop: () => void;
};

const MicIcon = () => (
  <svg
    width="30"
    height="30"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M12 14C13.66 14 15 12.66 15 11V5C15 3.34 13.66 2 12 2C10.34 2 9 3.34 9 5V11C9 12.66 10.34 14 12 14Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    <path
      d="M19 11C19 14.87 15.87 18 12 18C8.13 18 5 14.87 5 11"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />

    <path
      d="M12 18V22"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />

    <path
      d="M8 22H16"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const StopIcon = () => (
  <svg
    width="26"
    height="26"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect
      x="6"
      y="6"
      width="12"
      height="12"
      rx="2"
      stroke="currentColor"
      strokeWidth="2"
    />
  </svg>
);

export default function RecordButton({
  recording,
  disabled = false,
  onStart,
  onStop,
}: RecordButtonProps) {
  return (
    <div className="record-container">
      {!recording ? (
        <button
          type="button"
          className="record-btn"
          disabled={disabled}
          onClick={onStart}
          aria-label="Start recording"
        >
          <MicIcon />
        </button>
      ) : (
        <button
          type="button"
          className="record-btn recording"
          disabled={disabled}
          onClick={onStop}
          aria-label="Stop recording"
        >
          <StopIcon />
        </button>
      )}

      <p className="record-status">
        {disabled
          ? "AI is speaking"
          : recording
          ? "Listening..."
          : "Click to start recording"}
      </p>
    </div>
  );
}