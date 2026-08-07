import { useNavigate, useParams } from "react-router-dom";
import "../../styles/Interview.css";
import Header from "../interview/Header";
import AIAvatar from "../interview/AIAvatar";
import RecordButton from "../interview/RecordButton";
import StatusCard from "../interview/StatusCard";
import { useEffect, useRef, useState } from "react";
import "../../styles/Interview.css";
export function Interview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  
  const [showRefreshModal, setShowRefreshModal] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [showLeaveWarning, setShowLeaveWarning] = useState(false);
  const recordingStartTime = useRef(0);
  const interviewEndedRef = useRef(false);

  useEffect(() => {
    async function startInterview() {
    const controller = new AbortController();
    controllerRef.current = controller;
    try{ const response = await fetch(
    "http://localhost:3001/api/v1/interview/start",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        interviewId: id,
      }),
    }
  );
 
  const data = await response.json();

 
if (!response.ok || data.stopped) {
  navigate("/", { replace: true });
  return;
}
  const speakResponse = await fetch(
  "http://localhost:3001/api/v1/speak",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    signal: controllerRef.current?.signal,
    body: JSON.stringify({
      text: data.question,
    }),
  }
);

  const audioBlob = await speakResponse.blob();
const audioUrl = URL.createObjectURL(audioBlob);

audioRef.current = new Audio(audioUrl);
setTimerRunning(true);
await audioRef.current.play();
  
}catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      console.log("Interview start aborted.");
      return;
    }

    console.error("Start interview error:", err);
  }
}
    async function setupMic() {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      recorderRef.current = new MediaRecorder(stream);

      recorderRef.current.ondataavailable = (event) => {
        chunksRef.current.push(event.data);
      };

      recorderRef.current.onstop = async () => {
  try {
    console.log("onstop fired");

    const audioBlob = new Blob(chunksRef.current, {
      type: "audio/webm",
    });
    console.log("Audio Size:", audioBlob.size);

    

    chunksRef.current = [];

    const formData = new FormData();
    formData.append("audio", audioBlob, "recording.webm");
    formData.append("interviewId", id!);

    console.log("Sending request...");

    const response = await fetch(
    "http://localhost:3001/api/v1/transcribe",
    {
      method: "POST",
      body: formData,
      signal: controllerRef.current?.signal,
    }
     );
     
    console.log("Status:", response.status);

    const data = await response.json();

console.log(data);
if (interviewEndedRef.current) {
  return;
}

const speakResponse = await fetch(
  "http://localhost:3001/api/v1/speak",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: data.question,
    }),
    signal: controllerRef.current?.signal,
  }
);

const audioBlob2 = await speakResponse.blob();
if (interviewEndedRef.current) {
  return;
}
const audioUrl = URL.createObjectURL(audioBlob2);

audioRef.current = new Audio(audioUrl);
if (interviewEndedRef.current) {
  return;
}
await audioRef.current.play();
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      console.log("Interview request aborted.");
      return;
    }
    console.error("FETCH ERROR:", err);
  }
};
    }
    startInterview();
    setupMic();
  }, [id]);

  //TODO stop interivew after going to previous page

  
  async function leaveInterview() {
    interviewEndedRef.current = true;
    setTimerRunning(false);
    setSeconds(0);
    
    controllerRef.current?.abort();

  if (audioRef.current) {
    audioRef.current.pause();
    audioRef.current.currentTime = 0;
    audioRef.current.src = "";
    audioRef.current.load();
    audioRef.current = null;
  }

  const response = await fetch("http://localhost:3001/api/v1/interview/stop", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    interviewId: id,
  }),
});

const data = await response.json();

navigate(`/result/${id}`, {
  replace: true,
  state: {
    completed: data.completed,
    questionsAnswered: data.questionsAnswered,
  },
});
}
function stayInterview() {
  setShowLeaveWarning(false);
}
  
// Back button protection
useEffect(() => {
  window.history.pushState(null, "", window.location.href);

  const handleBack = () => {
    window.history.pushState(null, "", window.location.href);
    setShowLeaveWarning(true);
  };

  window.addEventListener("popstate", handleBack);
  
  return () => {
    window.removeEventListener("popstate", handleBack);

    controllerRef.current?.abort();

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }

    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }
  };
}, []);
useEffect(() => {
  if (!timerRunning) return;

  const interval = setInterval(() => {
    setSeconds((prev) => prev + 1);
  }, 1000);

  return () => clearInterval(interval);
}, [timerRunning]);
// Refresh protection
  useEffect(() => {
  const handleBeforeUnload = async (event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = "";

    controllerRef.current?.abort();

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }

    navigator.sendBeacon(
      "http://localhost:3001/api/v1/interview/stop",
      JSON.stringify({
        interviewId: id,
      })
    );
  };

  window.addEventListener("beforeunload", handleBeforeUnload);

  return () => {
    window.removeEventListener("beforeunload", handleBeforeUnload);
  };
}, [id]);
  function startRecording() {
    recordingStartTime.current = Date.now();
    recorderRef.current?.start();
    setRecording(true);
  }

 function stopRecording() {
  recorderRef.current?.stop();
  setRecording(false);
}
  

const timer = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(
  seconds % 60
).padStart(2, "0")}`;
const status = recording ? "🎤 Listening..." : "🟢 Waiting to Start";
return (
  <>
    {showLeaveWarning && (
  <div className="leave-overlay">
    <div className="leave-modal">

  <div className="leave-icon">
    ⚠️
  </div>

  <h2>Leave Interview?</h2>

  <p>
    Your interview will end immediately.
    <br />
    You won't be able to continue later.
  </p>

  <div className="leave-note">
    Your responses will be saved automatically.
  </div>

  <div className="leave-buttons">

    <button
      className="stay-btn"
      onClick={stayInterview}
    >
      Continue Interview
    </button>

    <button
      className="leave-btn"
      onClick={leaveInterview}
    >
      End Interview
    </button>

  </div>

</div>
  </div>
)}
{showRefreshModal && (
  <div className="leave-overlay">
    <div className="leave-modal">

      <div className="leave-icon">❌</div>

      <h2>Interview Terminated</h2>

      <p>
        Refreshing the page is not allowed.
        <br />
        Your interview has ended.
      </p>

      <button
        onClick={() => navigate("/", { replace: true })}
      >
        Go to Home
      </button>

    </div>
  </div>
)}

    <div className="interview-page">

    <Header timer={timer} />

    <AIAvatar />

    <StatusCard status={status} />

    <RecordButton
      recording={recording}
      onStart={startRecording}
      onStop={stopRecording}
    />
      <button
  className="end-interview-btn"
  onClick={() => setShowLeaveWarning(true)}
>
  End Interview
</button>
    </div>
  </>
);
}