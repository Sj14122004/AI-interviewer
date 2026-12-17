import { useEffect, useRef, useState } from "react";
import type { Scene } from "@/components/HeroRobot";
import { loadMedia } from "./media";
import { speechLevels, type Speech } from "./speech";

// True once the robot has spoken. Reset by every page load, so each load is
// welcomed, but coming back from another page of the site is not.
let welcomed = false;

const NOTICE_MS = 900;
const WAVE_MS = 2600;
// A moment of silence. Playing it shows whether the browser allows sound yet.
const SILENCE =
  "data:audio/wav;base64,UklGRkQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const soundAllowed = () => new Audio(SILENCE).play().then(() => true, () => false);

// When the website loads, the robot works at its laptop, notices the visitor, waves
// and welcomes them out loud. Browsers refuse sound until the visitor has
// clicked, so when needed it keeps working until they say hi.
export function useWelcome(skip: boolean) {
  const [first] = useState(() => !skip && !welcomed);
  const [welcoming, setWelcoming] = useState(first);
  const [waiting, setWaiting] = useState(false);
  const [scene, setScene] = useState<Scene>("working");
  const [speech, setSpeech] = useState<Speech | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const levels = useRef<number[]>([]);
  // Goes up when a new scene starts, which cancels the one before it.
  const run = useRef(0);

  useEffect(() => {
    const voice = new Audio();
    audio.current = voice;
    loadMedia("welcome")
      .then((url) => fetch(url))
      .then((response) => response.blob())
      .then(speechLevels)
      .then((value) => { levels.current = value; })
      .catch(() => {});

    open();
    return () => {
      run.current++;
      voice.pause();
    };
  }, []);

  async function open() {
    const id = ++run.current;
    const allowed = first && (await soundAllowed());
    if (id !== run.current) return;
    if (first && !allowed) return setWaiting(true);

    await pause(1800);
    if (id !== run.current) return;
    if (first) return greet();

    // Back from another page: a wave, without the speech.
    setScene("noticing");
    await pause(NOTICE_MS);
    if (id !== run.current) return;
    setScene("greeting");
    await pause(WAVE_MS);
    if (id === run.current) setScene("idle");
  }

  async function greet() {
    const id = ++run.current;
    const voice = audio.current!;

    // Safari only lets sound start later if it was first used during the click.
    voice.src = SILENCE;
    voice.play().catch(() => {});

    setWelcoming(true);
    setWaiting(false);
    setScene("noticing");
    await pause(NOTICE_MS);
    if (id !== run.current) return;

    setScene("greeting");
    try {
      voice.src = await loadMedia("welcome");
      if (id !== run.current) return;
      const ended = new Promise((resolve) => {
        voice.onended = resolve;
        voice.onerror = resolve;
      });
      await voice.play();
      setSpeech({ audio: voice, levels: levels.current });
      welcomed = true;
      await ended;
    } catch (error) {
      console.error("The welcome could not play:", error);
      await pause(WAVE_MS);
    }

    if (id === run.current) finish();
  }

  function finish() {
    run.current++;
    audio.current?.pause();
    setSpeech(null);
    setWaiting(false);
    setWelcoming(false);
    setScene("idle");
  }

  // Any click or key press on the page counts as saying hi. The top bar keeps
  // its own actions.
  useEffect(() => {
    if (!waiting) return;

    const onClick = (event: MouseEvent) => {
      if (!(event.target as Element).closest(".top")) greet();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.target !== document.body) return;
      if (["Tab", "Escape", "Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
      if (event.key === " ") event.preventDefault();
      greet();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [waiting]);

  return { scene, speech, waiting, welcoming, greet, finish };
}
