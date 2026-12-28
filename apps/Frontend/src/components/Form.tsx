import { FileText } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { apiJson, SLOW } from "@/lib/api";
import { STAGES } from "@/lib/stages";
import SettingUp from "./SettingUp";
import interviewer from "../assets/interviewer.webp";

// A profile link or a bare username. GitHub usernames are letters, digits
// and single hyphens, up to 39 characters.
const GITHUB_PATTERN = String.raw`\s*(https?://(www\.)?github\.com/)?[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}/?\s*`;
const MAX_RESUME_MB = 5;

export function Form() {
  const [github, setGithub] = useState("");
  const [loading, setLoading] = useState(false);
  const [resume, setResume] = useState<File | null>(null);
  const navigate = useNavigate();
  // Blocks a second submit that arrives before the setup screen is drawn.
  const sending = useRef(false);
  const attempt = useRef({ details: "", key: "" });

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setLoading(true);

    // Browsers only allow full screen directly after a click, so ask now.
    document.documentElement.requestFullscreen?.().catch(() => {});

    try {
      const formData = new FormData();
      formData.append("github", github.trim());
      if (resume) formData.append("resume", resume);

      // The same details keep the same key, so sending them again after a
      // timeout reuses the interview the server already made.
      const details = [github.trim(), resume?.name, resume?.size, resume?.lastModified].join("|");
      if (attempt.current.details !== details) attempt.current = { details, key: crypto.randomUUID() };

      const data = await apiJson("/pre-interview", {
        method: "POST",
        body: formData,
        headers: { "Idempotency-Key": attempt.current.key },
        ...SLOW,
      });
      navigate(`/interview/${data.id}`);
    } catch (err) {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});

      const message = (err as Error).message;
      toast.error(
        message.includes("status code 404")
          ? "That GitHub profile doesn't exist. Check the link."
          : message
      );
      setLoading(false);
      sending.current = false;
    }
  }

  // Checked here so a wrong file is caught before anything is uploaded.
  // The server checks it again.
  function chooseResume(file: File | undefined) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Choose a PDF file for your resume.");
      return;
    }
    if (file.size > MAX_RESUME_MB * 1024 * 1024) {
      toast.error(`Choose a resume smaller than ${MAX_RESUME_MB} MB.`);
      return;
    }
    setResume(file);
  }

  if (loading) {
    return (
      <SettingUp
        title="I'm setting up your interview"
        steps={[
          { label: "Reading your resume and GitHub", state: "working" },
          { label: "Turn on your microphone", state: "working" },
          { label: "Turn on your camera", state: "working" },
          { label: "Open full screen", state: "working" },
        ]}
      />
    );
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>Set up your interview</h1>
        <p>Questions are written from your resume and repositories.</p>
      </header>

      <div className="setup">
        <form className="card setup-form" onSubmit={onSubmit}>
          <label>
            GitHub profile
            <input
              type="text"
              placeholder="https://github.com/username"
              value={github}
              onChange={(e) => setGithub(e.target.value)}
              pattern={GITHUB_PATTERN}
              title="A GitHub profile link, such as https://github.com/username, or just the username"
              maxLength={200}
              required
            />
          </label>

          <label className="upload">
            <FileText size={28} strokeWidth={1.6} aria-hidden />
            <strong>{resume ? resume.name : "Choose your resume"}</strong>
            <span>{resume ? "Click to pick a different file" : "PDF, optional but recommended"}</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => chooseResume(e.target.files?.[0])}
            />
          </label>

          <button type="submit" className="btn start-btn">
            Start interview
          </button>
          <p className="hint">
            The interview runs in full screen and needs your camera and microphone on.
            Your video stays on this device and is never uploaded.
          </p>
        </form>

        <aside className="card setup-side">
          <img src={interviewer} alt="The AI interviewer" width={1536} height={864} loading="lazy" decoding="async" />
          <h2>What to expect</h2>
          <ol className="stage-list">
            {STAGES.map((stage) => (
              <li key={stage.name}>
                <strong>{stage.name}</strong>
                <span>{stage.questions} {stage.questions === 1 ? "question" : "questions"}</span>
              </li>
            ))}
          </ol>
          <p className="hint">Find a quiet room. If you don't know an answer, say so and the interview moves on.</p>
        </aside>
      </div>
    </div>
  );
}
