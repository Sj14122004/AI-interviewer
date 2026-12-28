import { Maximize2, Minimize2, Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import captions from "../assets/demo.vtt";
import poster from "../assets/demo-poster.webp";
import { loadMedia } from "@/lib/media";

export type DemoMode = "mini" | "large" | "closed";

type DemoPlayerProps = {
  mode: DemoMode;
  onMode: (mode: DemoMode) => void;
  onPlaying: (playing: boolean) => void;
  // Goes up each time the visitor asks for the video from a button.
  watchRequests: number;
  // Keeps the video paused while the robot is welcoming someone.
  hold: boolean;
};

export default function DemoPlayer({ mode, onMode, onPlaying, watchRequests, hold }: DemoPlayerProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const resume = useRef(true);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [video, setVideo] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadMedia("demo-video").then(setVideo, () => setFailed(true));
  }, []);

  // Browsers only allow sound after the visitor has clicked something on the
  // site. When it is refused, the video still plays, silent and captioned.
  useEffect(() => {
    const player = ref.current!;
    if (!video || hold || !resume.current) return;
    player.muted = false;
    player.play().catch((error) => {
      if (error.name !== "NotAllowedError") return;
      player.muted = true;
      setSoundBlocked(true);
      player.play().catch(() => {});
    });
    return () => {
      resume.current = !player.paused;
      player.pause();
    };
  }, [video, hold]);

  useEffect(() => {
    if (watchRequests) restartWithSound();
  }, [watchRequests]);

  useEffect(() => {
    if (mode === "closed") ref.current?.pause();
    if (mode !== "large") return;

    shell.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onMode("mini");
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mode]);

  function restartWithSound() {
    const player = ref.current!;
    player.muted = false;
    player.currentTime = 0;
    player.play().catch(() => {});
  }

  function togglePlay() {
    const player = ref.current!;
    if (player.paused) player.play().catch(() => {});
    else player.pause();
  }

  const large = mode === "large";

  return (
    <div
      ref={shell}
      className={`demo demo-${mode}`}
      role={large ? "dialog" : "region"}
      aria-modal={large || undefined}
      aria-label="How to use AI Interviewer"
      tabIndex={-1}
      onClick={(event) => event.target === event.currentTarget && large && onMode("mini")}
    >
      <div className="demo-window">
        <div className="demo-bar">
          <span>How to use AI Interviewer</span>
          <button type="button" aria-label={large ? "Minimise video" : "Maximise video"} onClick={() => onMode(large ? "mini" : "large")}>
            {large ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
          <button type="button" aria-label="Close video" onClick={() => onMode("closed")}><X size={18} /></button>
        </div>
        <div className="demo-screen">
          <video
            ref={ref}
            src={video || undefined}
            poster={poster}
            playsInline
            preload="auto"
            controls={large}
            onPlay={() => { setPlaying(true); onPlaying(true); }}
            onPause={() => { setPlaying(false); onPlaying(false); }}
            onVolumeChange={(event) => {
              setMuted(event.currentTarget.muted);
              if (!event.currentTarget.muted) setSoundBlocked(false);
            }}
          >
            <track kind="captions" src={captions} srcLang="en" label="English" default />
          </video>
          {!video && (
            <p className="demo-status" role="status">
              {failed ? "The video couldn't load. Reload the page to try again." : "Loading video..."}
            </p>
          )}
          {soundBlocked && (
            <button type="button" className="demo-sound" onClick={restartWithSound}>
              <Volume2 size={18} aria-hidden />
              Play with sound
            </button>
          )}
        </div>
        {!large && (
          <div className="demo-controls">
            <button type="button" onClick={togglePlay}>
              {playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
              {playing ? "Pause" : "Play"}
            </button>
            <button type="button" onClick={() => { ref.current!.muted = !muted; }}>
              {muted ? <VolumeX size={18} aria-hidden /> : <Volume2 size={18} aria-hidden />}
              {muted ? "Sound off" : "Sound on"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
