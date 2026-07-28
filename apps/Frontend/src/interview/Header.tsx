import "../styles/Header.css";

type HeaderProps = {
  timer: string;
};

export default function Header({ timer }: HeaderProps) {
  return (
    <header className="interview-header">
      <div className="header-left">
        <h1>AI Interview</h1>
        <p>Your personal AI interviewer</p>
      </div>

      <div className="header-right">
        <div className="timer-box">
          ⏱ {timer}
        </div>
      </div>
    </header>
  );
}