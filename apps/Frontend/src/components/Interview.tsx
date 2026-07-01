import { useParams } from "react-router";
import { useEffect, useRef, useState } from "react";

export function Interview() {
  const { id } = useParams();

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [recording, setRecording] = useState(false);

  useEffect(() => {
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
      }
    );

    console.log("Status:", response.status);

    const data = await response.json();

console.log(data);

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
  }
);

const audioBlob2 = await speakResponse.blob();

const audioUrl = URL.createObjectURL(audioBlob2);

const audio = new Audio(audioUrl);

audio.play();
  } catch (err) {
    console.error("FETCH ERROR:", err);
  }
};
    }

    setupMic();
  }, []);

  function startRecording() {
    recorderRef.current?.start();
    setRecording(true);
  }

  function stopRecording() {
    recorderRef.current?.stop();
    setRecording(false);
  }

  return (
    <div>
      <h1>AI Interview</h1>

      <p>{id}</p>

      {!recording ? (
        <button onClick={startRecording}>
          Start Recording
        </button>
      ) : (
        <button onClick={stopRecording}>
          Stop Recording
        </button>
      )}
    </div>
  );
}