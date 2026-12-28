import { Check, Mic, MicOff, PhoneOff, Square, VideoOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ApiError, apiFetch, apiJson, postJson, SLOW } from "@/lib/api";
import { loadMedia, type MediaName } from "@/lib/media";
import { STAGES } from "@/lib/stages";
import { speechLevels, type Speech } from "@/lib/speech";
import CodePanel, { type CodeOnScreen } from "./CodePanel";
import LeftScreenWarning from "./LeftScreenWarning";
import RobotFace from "./RobotFace";
import SettingUp, { type Step } from "./SettingUp";

type Phase = "setup" | "loading" | "speaking" | "ready" | "recording" | "thinking" | "finished" | "ending";

type Turn = {
  question: string;
  stage: string;
  finished: boolean;
  // Set while the Broken Code Round is on.
  code?: CodeOnScreen;
  transcript?: { text: string };
};

const STATUS: Record<Phase, string> = {
  setup: "Setting up your interview",
  loading: "Preparing your interview",
  speaking: "The interviewer is speaking",
  ready: "Your turn. Press the microphone to answer",
  recording: "Listening. Press again when you finish",
  thinking: "Thinking about your answer",
  finished: "That was the last question",
  ending: "Scoring your interview",
};

// Phones that can't show a page in full screen are allowed without it.
const canFullscreen = () => !!document.documentElement.requestFullscreen;
const inFullscreen = () => !canFullscreen() || !!document.fullscreenElement;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function describeDeviceError(device: "camera" | "microphone", error: unknown) {
  if (!navigator.mediaDevices) return `The browser only allows the ${device} on localhost or an https address.`;
  switch ((error as Error).name) {
    case "NotAllowedError":
      return `The browser is blocking it. Press Esc to see the address bar, click the icon next to the address, allow the ${device}, then try again.`;
    case "NotFoundError":
      return `No ${device} was found. Connect one, or check its switch on your laptop, then try again.`;
    case "NotReadableError":
    case "AbortError":
      return "Another app may be using it. Close Zoom, Teams or the Camera app, then try again.";
    default:
      return `The ${device} could not start. Try again.`;
  }
}

export function Interview() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [phase, setPhase] = useState<Phase>("setup");
  const [question, setQuestion] = useState("");
  const [stage, setStage] = useState("Introduction");
  const [code, setCode] = useState<CodeOnScreen | null>(null);
  const [pointedLine, setPointedLine] = useState<number | null>(null);
  const [lastAnswer, setLastAnswer] = useState("");
  const [notice, setNotice] = useState("");
  const [startFailed, setStartFailed] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraProblem, setCameraProblem] = useState("");
  const [micReady, setMicReady] = useState(false);
  const [micProblem, setMicProblem] = useState("");
  const [fullscreen, setFullscreen] = useState(inFullscreen);
  // Null until the server has answered.
  const [questionsReady, setQuestionsReady] = useState<boolean | null>(null);
  const [introDone, setIntroDone] = useState(false);
  const [away, setAway] = useState(false);

  const awayRef = useRef(false);
  const failures = useRef(0);

  const endedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [speech, setSpeech] = useState<Speech | null>(null);
  const micRef = useRef<MediaStream | null>(null);
  const cameraRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Plays something the interviewer says, then moves to the next phase.
  async function say(blob: Blob, next: Phase, during: Phase = "speaking") {
    const levels = await speechLevels(blob).catch(() => []);
    const url = URL.createObjectURL(blob);
    if (endedRef.current) return;

    const audio = new Audio(url);
    audioRef.current = audio;

    const done = () => {
      URL.revokeObjectURL(url);
      if (!endedRef.current && audioRef.current === audio) setPhase(next);
    };
    audio.onended = done;
    audio.onerror = done;

    setSpeech({ audio, levels });
    setPhase(during);
    // While the candidate is away from the screen it waits for them.
    if (!awayRef.current) await audio.play();
  }

  // Lines saved with the website, so they work when a service doesn't.
  const sayClip = async (name: MediaName, next: Phase, during?: Phase) =>
    say(await (await fetch(await loadMedia(name))).blob(), next, during);

  // Shows the question, reads it aloud, then hands over to the candidate.
  async function present(turn: Turn) {
    const next: Phase = turn.finished ? "finished" : "ready";
    setQuestion(turn.question);
    setStage(turn.stage);
    setCode(turn.code ?? null);
    if (!turn.code) setPointedLine(null);

    try {
      const response = await apiFetch("/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: turn.question }),
        ...SLOW,
      });
      await say(await response.blob(), next);
    } catch (error) {
      if (endedRef.current) return;
      console.error("Speech error:", error);
      setNotice("The voice isn't available right now. Read the question on screen instead.");
      setPhase(next);
    }
  }

  async function start() {
    setStartFailed(false);
    setNotice("");
    setPhase("loading");

    try {
      const turn = await postJson<Turn>("/interview/start", { interviewId: id }, SLOW);
      if (!endedRef.current) await present(turn);
    } catch (error) {
      if (endedRef.current) return;
      setNotice((error as Error).message);
      setStartFailed(true);
    }
  }

  useEffect(() => {
    endedRef.current = false;

    // React runs effects twice in development. The timer keeps the first,
    // immediately cancelled run from starting the interview a second time.
    const timer = setTimeout(() => {
      openMicrophone();
      openCamera();
      apiJson("/interview/ready", SLOW)
        .then((data) => setQuestionsReady(data.questions))
        .catch(() => setQuestionsReady(false));
      introduce();
    }, 0);

    return () => {
      clearTimeout(timer);
      endedRef.current = true;
      closeDevices();
    };
  }, [id]);

  // The robot says what it is doing. Without sound it still takes a moment.
  async function introduce() {
    try {
      await Promise.all([sayClip("setup", "setup", "setup"), pause(2500)]);
      const audio = audioRef.current;
      if (audio && !audio.ended) await new Promise((resolve) => audio.addEventListener("ended", resolve));
    } catch {
      setSpeech(null);
      await pause(2500);
    }
    if (endedRef.current) return;
    setSpeech(null);
    setIntroDone(true);
  }

  // The interview opens only with the microphone, the camera and full screen on.
  const ready = introDone && micReady && cameraOn && fullscreen;
  useEffect(() => {
    if (phase !== "setup" || !ready || !questionsReady) return;
    const timer = setTimeout(start, 1600);
    return () => clearTimeout(timer);
  }, [phase, ready, questionsReady]);

  const enterFullscreen = () => document.documentElement.requestFullscreen?.().catch(() => {});

  function closeDevices() {
    audioRef.current?.pause();
    audioRef.current = null;
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    for (const ref of [micRef, cameraRef]) {
      ref.current?.getTracks().forEach((track) => track.stop());
      ref.current = null;
    }
  }

  // The camera and microphone are separate requests, so the interview still
  // works by voice when there is no camera.
  async function openMicrophone() {
    setMicProblem("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (endedRef.current) return stream.getTracks().forEach((track) => track.stop());
      stream.getAudioTracks()[0]?.addEventListener("ended", () => {
        if (micRef.current !== stream) return;
        micRef.current = null;
        setMicReady(false);
        setMicProblem("The microphone was disconnected.");
      });
      micRef.current = stream;
      setMicReady(true);
    } catch (error) {
      console.error("Microphone error:", error);
      setMicReady(false);
      setMicProblem(describeDeviceError("microphone", error));
    }
  }

  async function openCamera() {
    setCameraProblem("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
      });
      if (endedRef.current) return stream.getTracks().forEach((track) => track.stop());
      // Fires when the camera is unplugged or its permission is removed, not
      // when we stop it ourselves.
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (cameraRef.current !== stream) return;
        cameraRef.current = null;
        setCameraOn(false);
        setCameraProblem("The camera was disconnected.");
      });
      cameraRef.current = stream;
      setCameraOn(true);
    } catch (error) {
      console.error("Camera error:", error);
      setCameraOn(false);
      setCameraProblem(describeDeviceError("camera", error));
    }
  }

  // Preview only. The picture never leaves the browser.
  useEffect(() => {
    if (cameraOn && videoRef.current) videoRef.current.srcObject = cameraRef.current;
  }, [cameraOn, phase === "setup"]);

  useEffect(() => {
    const onChange = () => setFullscreen(inFullscreen());
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Leaving full screen, minimising or switching tabs pauses the interviewer
  // and shows the warning.
  const guarded = phase !== "setup" && phase !== "ending";
  useEffect(() => {
    if (!guarded) return;

    const check = () => {
      if (endedRef.current || awayRef.current || (inFullscreen() && !document.hidden)) return;
      awayRef.current = true;
      audioRef.current?.pause();
      setAway(true);
      loadMedia("fullscreen").then((url) => new Audio(url).play()).catch(() => {});
    };
    check();
    document.addEventListener("fullscreenchange", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      document.removeEventListener("fullscreenchange", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [guarded]);

  async function comeBack() {
    if (!inFullscreen()) await enterFullscreen();
    if (!inFullscreen()) return;
    awayRef.current = false;
    setAway(false);
    const audio = audioRef.current;
    if (audio?.paused && !audio.ended) audio.play().catch(() => {});
  }

  const timing = phase !== "setup" && phase !== "loading" && phase !== "finished" && phase !== "ending";
  useEffect(() => {
    if (!timing) return;
    const interval = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(interval);
  }, [timing]);

  // Ask before leaving with the back button or closing the tab.
  useEffect(() => {
    if (phase === "setup") return;
    window.history.pushState(null, "", window.location.href);

    const onBack = () => {
      window.history.pushState(null, "", window.location.href);
      setConfirmLeave(true);
    };
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();

    window.addEventListener("popstate", onBack);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("popstate", onBack);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [phase === "setup"]);

  function startRecording() {
    if (phase !== "ready" || !micRef.current) return;

    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(micRef.current);
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => {
      if (!endedRef.current) sendAnswer(new Blob(chunks, { type: "audio/webm" }));
    };

    recorderRef.current = recorder;
    recorder.start();
    setNotice("");
    setPhase("recording");
  }

  function stopRecording() {
    if (recorderRef.current?.state !== "recording") return;
    setPhase("thinking");
    recorderRef.current.stop();
  }

  async function sendAnswer(audio: Blob) {
    try {
      const body = new FormData();
      body.append("audio", audio, "recording.webm");
      body.append("interviewId", id!);
      if (pointedLine) body.append("line", String(pointedLine));

      const response = await apiFetch("/transcribe", { method: "POST", body, ...SLOW });
      const turn: Turn = await response.json();
      if (endedRef.current) return;

      failures.current = 0;
      setLastAnswer(turn.transcript?.text.trim() ?? "");
      await present(turn);
    } catch (error) {
      if (endedRef.current) return;
      console.error("Answer error:", error);

      // Asking for a repeat only makes sense when repeating can help.
      const stopped = error instanceof ApiError && error.body?.setupProblem;
      failures.current++;
      setNotice(
        stopped
          ? (error as Error).message
          : failures.current === 1
            ? "I didn't get that. Please say it again."
            : "Something went wrong on our side, not with your answer. Please try once more."
      );
      await sayClip(stopped ? "stopped" : failures.current === 1 ? "repeat" : "trouble", "ready")
        .catch(() => setPhase("ready"));
    }
  }

  async function endInterview() {
    if (endedRef.current) return;
    endedRef.current = true;
    setAway(false);
    setConfirmLeave(false);
    setNotice("");
    setPhase("ending");
    closeDevices();
    setCameraOn(false);

    try {
      const data = await postJson("/interview/stop", { interviewId: id, duration: seconds }, SLOW);
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      navigate(`/result/${id}`, { replace: true, state: { completed: data.completed } });
    } catch (error) {
      endedRef.current = false;
      setNotice(`${(error as Error).message} Try ending the interview again.`);
      setPhase("finished");
    }
  }

  const stageIndex = STAGES.findIndex((item) => item.name === stage);
  const currentIndex = stageIndex === -1 ? STAGES.length : stageIndex;
  const recording = phase === "recording";
  const time = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  if (phase === "setup") {
    const device = (on: boolean, problem: string): Pick<Step, "state" | "help"> =>
      on ? { state: "done" } : problem ? { state: "problem", help: problem } : { state: "working", help: "Choose Allow when the browser asks." };

    const steps: Step[] = [
      { label: "Resume and GitHub read", state: "done" },
      { label: micReady ? "Microphone on" : "Turn on your microphone", ...device(micReady, micProblem) },
      { label: cameraOn ? "Camera on" : "Turn on your camera", ...device(cameraOn, cameraProblem) },
      fullscreen
        ? { label: "Full screen on", state: "done" }
        : { label: "Open full screen", state: "problem", help: "The interview only runs in full screen." },
    ];
    if (questionsReady === false) {
      steps.push({
        label: "The question service isn't set up",
        state: "problem",
        help: "The interview will stop after your introduction. Add ANTHROPIC_API_KEY to apps/backend/.env and restart the backend.",
      });
    }

    return (
      <SettingUp
        title={ready && questionsReady ? "Everything is ready. Let's begin" : "I'm setting up your interview"}
        steps={steps}
        ready={ready && !!questionsReady}
        speech={speech}
      >
        {(micProblem || cameraProblem) && (
          <button
            type="button"
            className="btn btn-light retry-btn"
            onClick={() => {
              if (!micReady) openMicrophone();
              if (!cameraOn) openCamera();
            }}
          >
            Try again
          </button>
        )}
        {!fullscreen && (
          <button type="button" className="btn btn-light full-btn" onClick={enterFullscreen}>Open full screen</button>
        )}
        {questionsReady === false && (
          <button type="button" className="btn btn-light anyway-btn" disabled={!ready} onClick={start}>Start anyway</button>
        )}
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => {
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
            navigate("/interview", { replace: true });
          }}
        >
          Cancel
        </button>
      </SettingUp>
    );
  }

  return (
    <div className="call">
      <header className="call-top">
        <span className="brand">AI Interviewer</span>
        <ol className="call-steps" aria-label="Interview progress">
          {STAGES.map((item, index) => (
            <li
              key={item.name}
              className={index < currentIndex ? "done" : index === currentIndex ? "current" : ""}
              aria-current={index === currentIndex ? "step" : undefined}
            >
              <span className="dot">{index < currentIndex ? <Check size={14} aria-label="Done" /> : index + 1}</span>
              {item.name}
            </li>
          ))}
        </ol>
        <time aria-label="Elapsed time">{time}</time>
      </header>

      <div className={`call-stage ${code ? "call-stage-code" : ""}`}>
        {code && <CodePanel code={code} selected={pointedLine} onSelect={setPointedLine} />}
        <figure className={`tile ${phase === "speaking" ? "tile-active" : ""}`}>
          <RobotFace speech={phase === "speaking" ? speech : null} />
          <figcaption>Interviewer</figcaption>
        </figure>

        <figure className={`tile ${recording ? "tile-active" : ""}`}>
          {cameraOn ? (
            <video ref={videoRef} autoPlay playsInline muted />
          ) : (
            <div className="tile-off">
              <VideoOff size={32} aria-hidden />
              Your camera is off
              {cameraProblem && <p>{cameraProblem}</p>}
              <button type="button" className="btn btn-light" onClick={openCamera}>Turn on camera</button>
            </div>
          )}
          <figcaption>You</figcaption>
        </figure>
      </div>

      <footer className="call-bar">
        <div className="call-question" aria-live="polite">
          <p className="question-text">{question || "Your interviewer is getting ready."}</p>
          <p className="record-status">
            {STATUS[phase]}
            {code && phase === "ready" && (pointedLine ? `. You are pointing at line ${pointedLine}` : ". You can also click the line you mean")}
          </p>
          {lastAnswer && <p className="heard">We heard: {lastAnswer}</p>}
          {micProblem && (
            <p className="call-notice" role="alert">
              {micProblem} <button type="button" className="link-btn" onClick={openMicrophone}>Turn on microphone</button>
            </p>
          )}
          {notice && <p className="call-notice" role="alert">{notice}</p>}
        </div>

        <div className="call-controls">
          {startFailed ? (
            <button type="button" className="btn" onClick={start}>Try again</button>
          ) : phase === "finished" ? (
            <button type="button" className="btn results-btn" onClick={endInterview}>See your results</button>
          ) : (
            <button
              type="button"
              className={`round record-btn ${recording ? "recording" : ""}`}
              onClick={recording ? stopRecording : startRecording}
              disabled={!micReady || !(phase === "ready" || recording)}
              aria-label={recording ? "Stop recording" : "Start recording"}
            >
              {recording ? <Square size={22} /> : micReady ? <Mic size={26} /> : <MicOff size={26} />}
            </button>
          )}

          <button
            type="button"
            className="round round-end end-interview-btn"
            onClick={() => setConfirmLeave(true)}
            disabled={phase === "ending"}
            aria-label="End interview"
          >
            <PhoneOff size={20} />
          </button>
        </div>
      </footer>

      {away && <LeftScreenWarning onReturn={comeBack} onEnd={endInterview} />}

      {confirmLeave && !away && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="leave-title">
          <div className="card">
            <h2 id="leave-title">End the interview?</h2>
            <p>Your answers so far will be scored. You can't come back to this interview.</p>
            <div className="actions">
              <button type="button" className="btn stay-btn" autoFocus onClick={() => setConfirmLeave(false)}>Keep going</button>
              <button type="button" className="btn btn-danger leave-btn" onClick={endInterview}>End interview</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
