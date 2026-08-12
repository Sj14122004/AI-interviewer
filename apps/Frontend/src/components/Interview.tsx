import { useNavigate, useParams } from "react-router-dom";
import Header from "../interview/Header";
import AIAvatar from "../interview/AIAvatar";
import RecordButton from "../interview/RecordButton";
import StatusCard from "../interview/StatusCard";
import { useEffect, useRef, useState } from "react";
import "../../styles/Interview.css";

export function Interview() {
  const { id } = useParams();
  const navigate = useNavigate();

  // =====================================================
  // REFS
  // =====================================================

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const controllerRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const recordingStartTime = useRef(0);
  const interviewEndedRef = useRef(false);
  const interviewStartedRef = useRef(false);
  const stoppingInterviewRef = useRef(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // =====================================================
  // STATE
  // =====================================================

  const [startingInterview, setStartingInterview] =
    useState(true);

  const [showRefreshModal, setShowRefreshModal] =
    useState(false);

  const [recording, setRecording] =
    useState(false);

  const [seconds, setSeconds] =
    useState(0);

  const [timerRunning, setTimerRunning] =
    useState(false);

  const [showLeaveWarning, setShowLeaveWarning] =
    useState(false);

  // IMPORTANT:
  // true = AI is currently speaking
  // false = candidate can record
  const [aiSpeaking, setAiSpeaking] =
    useState(false);

  // =====================================================
  // PLAY AI QUESTION
  // =====================================================

  async function playAIQuestion(audioBlob: Blob) {
  if (interviewEndedRef.current) {
    return;
  }

  if (audioRef.current) {
    audioRef.current.pause();
    audioRef.current.currentTime = 0;
    audioRef.current.src = "";
    audioRef.current = null;
  }

  const audioUrl =
    URL.createObjectURL(audioBlob);

  const audio = new Audio(audioUrl);

  audioRef.current = audio;

  // DISABLE MIC BEFORE AUDIO STARTS
  setAiSpeaking(true);

  console.log(
    "🤖 AI SPEAKING - microphone disabled"
  );

  audio.onended = () => {
    console.log(
      "🤖 AI FINISHED - microphone enabled"
    );

    setAiSpeaking(false);

    URL.revokeObjectURL(audioUrl);
  };

  audio.onerror = () => {
    setAiSpeaking(false);

    URL.revokeObjectURL(audioUrl);
  };

  try {
    await audio.play();
  } catch (error) {
    console.error(
      "Audio playback error:",
      error
    );

    setAiSpeaking(false);

    URL.revokeObjectURL(audioUrl);
  }
}

  // =====================================================
  // START INTERVIEW
  // =====================================================

  useEffect(() => {
    if (interviewStartedRef.current) {
      return;
    }

    if (!id) {
      console.error(
        "Interview ID is missing."
      );
      return;
    }

    interviewStartedRef.current = true;

    // Create AbortController for this interview
    controllerRef.current =
      new AbortController();

    // =====================================================
    // START INTERVIEW
    // =====================================================

    async function startInterview() {
      try {
        setStartingInterview(true);

        const token =
          localStorage.getItem("token");

        if (!token) {
          throw new Error(
            "Authentication required"
          );
        }

        // -------------------------------------------------
        // 1. Start interview in backend
        // -------------------------------------------------

        const response = await fetch(
          "http://localhost:3001/api/v1/interview/start",
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json",

              Authorization:
                `Bearer ${token}`,
            },

            body: JSON.stringify({
              interviewId: id,
            }),

            signal:
              controllerRef.current?.signal,
          }
        );

        if (!response.ok) {
          const errorData =
            await response
              .json()
              .catch(() => ({}));

          throw new Error(
            errorData.message ||
              "Failed to start interview"
          );
        }

        const data =
          await response.json();

        console.log(
          "🔥 Start response:",
          data
        );

        if (
          interviewEndedRef.current
        ) {
          return;
        }

        if (!data.question) {
          throw new Error(
            "No interview question received."
          );
        }

        // -------------------------------------------------
        // 2. Generate first question audio
        // -------------------------------------------------

        const speakResponse =
          await fetch(
            "http://localhost:3001/api/v1/speak",
            {
              method: "POST",

              headers: {
                "Content-Type":
                  "application/json",
              },

              body: JSON.stringify({
                text: data.question,
              }),

              signal:
                controllerRef.current
                  ?.signal,
            }
          );

        if (!speakResponse.ok) {
          throw new Error(
            "Failed to generate interview audio."
          );
        }

        const audioBlob =
          await speakResponse.blob();

        if (
          interviewEndedRef.current
        ) {
          return;
        }

        // IMPORTANT:
        // This disables mic while AI speaks
        await playAIQuestion(
          audioBlob
        );

        if (
          interviewEndedRef.current
        ) {
          return;
        }

        // -------------------------------------------------
        // 3. Loading finished
        // -------------------------------------------------

        setStartingInterview(false);

        // -------------------------------------------------
        // 4. Start timer
        // -------------------------------------------------

        setTimerRunning(true);

      } catch (err) {
        if (
          err instanceof Error &&
          err.name === "AbortError"
        ) {
          console.log(
            "Start interview aborted."
          );

          return;
        }

        console.error(
          "START INTERVIEW ERROR:",
          err
        );

        setStartingInterview(false);
      }
    }

    // =====================================================
    // MICROPHONE SETUP
    // =====================================================

    async function setupMic() {
      try {
        const stream =
          await navigator.mediaDevices
            .getUserMedia({
              audio: true,
            });

        if (
          interviewEndedRef.current
        ) {
          stream
            .getTracks()
            .forEach((track) =>
              track.stop()
            );

          return;
        }

        mediaStreamRef.current =
          stream;

        recorderRef.current =
          new MediaRecorder(stream);

        recorderRef.current.ondataavailable =
          (event) => {
            if (
              event.data.size > 0
            ) {
              chunksRef.current.push(
                event.data
              );
            }
          };

        // =================================================
        // RECORDING STOPPED
        // =================================================

        recorderRef.current.onstop =
          async () => {
            try {
              console.log(
                "========== RECORDING STOPPED =========="
              );

              if (
                interviewEndedRef.current
              ) {
                chunksRef.current = [];
                return;
              }

              const audioBlob =
                new Blob(
                  chunksRef.current,
                  {
                    type: "audio/webm",
                  }
                );

              console.log(
                "Audio Size:",
                audioBlob.size
              );

              chunksRef.current = [];

              if (
                audioBlob.size === 0
              ) {
                console.error(
                  "Empty audio recording."
                );

                return;
              }

              // -------------------------------------------------
              // Send audio to transcription API
              // -------------------------------------------------

              const formData =
                new FormData();

              formData.append(
                "audio",
                audioBlob,
                "recording.webm"
              );

              formData.append(
                "interviewId",
                id!
              );

              console.log(
                "Sending transcription request..."
              );

              const token =
                localStorage.getItem(
                  "token"
                );

              if (!token) {
                throw new Error(
                  "Authentication required"
                );
              }

              const response =
                await fetch(
                  "http://localhost:3001/api/v1/transcribe",
                  {
                    method: "POST",

                    headers: {
                      Authorization:
                        `Bearer ${token}`,
                    },

                    body: formData,

                    signal:
                      controllerRef
                        .current
                        ?.signal,
                  }
                );

              console.log(
                "Transcription status:",
                response.status
              );

              const data =
                await response.json();

              console.log(
                "Transcription response:",
                data
              );

              if (!response.ok) {
                throw new Error(
                  data.message ||
                    "Transcription failed"
                );
              }

              if (
                interviewEndedRef.current
              ) {
                return;
              }

              if (!data.question) {
                console.error(
                  "No next question received."
                );

                return;
              }

              // -------------------------------------------------
              // Generate next question audio
              // -------------------------------------------------

              console.log(
                "🤖 Generating next question audio..."
              );

              const audioResponse =
                await fetch(
                  "http://localhost:3001/api/v1/speak",
                  {
                    method: "POST",

                    headers: {
                      "Content-Type":
                        "application/json",

                      Authorization:
                        `Bearer ${token}`,
                    },

                    body: JSON.stringify({
                      text: data.question,
                    }),

                    signal:
                      controllerRef
                        .current
                        ?.signal,
                  }
                );

              if (
                !audioResponse.ok
              ) {
                throw new Error(
                  "Failed to generate next question audio."
                );
              }

              const audioBlob2 =
                await audioResponse.blob();

              if (
                interviewEndedRef.current
              ) {
                return;
              }

              // =================================================
              // IMPORTANT
              // Use the SAME function for EVERY question
              // =================================================

              await playAIQuestion(
                audioBlob2
              );

              console.log(
                "Next question audio playing."
              );

            } catch (err) {
              if (
                err instanceof Error &&
                err.name ===
                  "AbortError"
              ) {
                console.log(
                  "Interview request aborted."
                );

                return;
              }

              console.error(
                "TRANSCRIPTION / FETCH ERROR:",
                err
              );
            }
          };

        console.log(
          "Microphone ready."
        );

      } catch (err) {
        console.error(
          "Microphone setup failed:",
          err
        );
      }
    }

    // Start both
    startInterview();
    setupMic();

    // =====================================================
    // CLEANUP
    // =====================================================

    return () => {
  // DO NOT abort the interview-start request here.
  // React development mode can run effect cleanup during mounting.

  if (audioRef.current) {
    audioRef.current.pause();
    audioRef.current.currentTime = 0;
    audioRef.current.src = "";
    audioRef.current = null;
  }

  if (
    recorderRef.current &&
    recorderRef.current.state === "recording"
  ) {
    recorderRef.current.stop();
  }

  if (mediaStreamRef.current) {
    mediaStreamRef.current
      .getTracks()
      .forEach((track) => track.stop());

    mediaStreamRef.current = null;
  }
};

  }, [id]);

  // =====================================================
  // LEAVE / STOP INTERVIEW
  // =====================================================

  async function leaveInterview() {
    if (
      stoppingInterviewRef.current
    ) {
      return;
    }

    stoppingInterviewRef.current =
      true;

    interviewEndedRef.current =
      true;

    // IMPORTANT:
    // Save timer BEFORE resetting it.
    const interviewDuration =
      seconds;

    console.log(
      "Interview duration:",
      interviewDuration,
      "seconds"
    );

    setTimerRunning(false);
    setRecording(false);
    setAiSpeaking(false);

    // Stop pending requests
    

    // Stop audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.src = "";
      audioRef.current.load();
      audioRef.current = null;
    }

    // Stop recorder
    if (
      recorderRef.current &&
      recorderRef.current.state ===
        "recording"
    ) {
      recorderRef.current.stop();
    }

    // Stop microphone
    if (
      mediaStreamRef.current
    ) {
      mediaStreamRef.current
        .getTracks()
        .forEach((track) =>
          track.stop()
        );

      mediaStreamRef.current = null;
    }

    try {
      const token =
        localStorage.getItem(
          "token"
        );

      if (!token) {
        throw new Error(
          "Authentication required"
        );
      }

      // -------------------------------------------------
      // Stop interview in backend
      // -------------------------------------------------

      const response =
        await fetch(
          "http://localhost:3001/api/v1/interview/stop",
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json",

              Authorization:
                `Bearer ${token}`,
            },

            body: JSON.stringify({
              interviewId: id,
              duration:
                interviewDuration,
            }),
          }
        );

      const data =
        await response.json();

      console.log(
        "Stop response:",
        data
      );

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Failed to stop interview"
        );
      }

      // -------------------------------------------------
      // Go to result page
      // -------------------------------------------------

      navigate(
        `/result/${id}`,
        {
          replace: true,

          state: {
            completed:
              data.completed,

            questionsAnswered:
              data.questionsAnswered,

            duration:
              data.duration ??
              interviewDuration,
          },
        }
      );

      // Reset after sending duration
      setSeconds(0);

    } catch (err) {
      console.error(
        "STOP INTERVIEW ERROR:",
        err
      );

      stoppingInterviewRef.current =
        false;
    }
  }

  // =====================================================
  // STAY IN INTERVIEW
  // =====================================================

  function stayInterview() {
    setShowLeaveWarning(false);
  }

  // =====================================================
  // BACK BUTTON PROTECTION
  // =====================================================

  useEffect(() => {
    window.history.pushState(
      null,
      "",
      window.location.href
    );

    const handleBack = () => {
      window.history.pushState(
        null,
        "",
        window.location.href
      );

      setShowLeaveWarning(true);
    };

    window.addEventListener(
      "popstate",
      handleBack
    );

    return () => {
      window.removeEventListener(
        "popstate",
        handleBack
      );
    };
  }, []);

  // =====================================================
  // INTERVIEW TIMER
  // =====================================================

  useEffect(() => {
    if (!timerRunning) {
      return;
    }

    const interval =
      setInterval(() => {
        setSeconds(
          (prev) => prev + 1
        );
      }, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [timerRunning]);

  // =====================================================
  // REFRESH PROTECTION
  // =====================================================

  useEffect(() => {
    const handleBeforeUnload = (
      event: BeforeUnloadEvent
    ) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener(
      "beforeunload",
      handleBeforeUnload
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload
      );
    };
  }, []);

  // =====================================================
  // START RECORDING
  // =====================================================
  function startRecording() {
  // Never allow recording while AI is speaking
  if (
    aiSpeaking ||
    audioRef.current?.paused === false
  ) {
    console.log(
      "🚫 Cannot record: AI is currently speaking."
    );
    return;
  }

  if (!recorderRef.current) {
    console.error("Recorder is not ready.");
    return;
  }

  if (recorderRef.current.state !== "inactive") {
    return;
  }

  recordingStartTime.current = Date.now();
  chunksRef.current = [];

  recorderRef.current.start();

  setRecording(true);

  console.log("🎤 Recording started.");
}   

  // =====================================================
  // STOP RECORDING
  // =====================================================

  function stopRecording() {
    if (!recorderRef.current) {
      return;
    }

    if (
      recorderRef.current.state !==
      "recording"
    ) {
      return;
    }

    recorderRef.current.stop();

    setRecording(false);

    console.log(
      "Recording stopped."
    );
  }

  // =====================================================
  // TIMER DISPLAY
  // =====================================================

  const timer =
    `${String(
      Math.floor(seconds / 60)
    ).padStart(2, "0")}:${String(
      seconds % 60
    ).padStart(2, "0")}`;

  // =====================================================
  // RECORDING STATUS
  // =====================================================

  const status =
    recording
      ? "🎤 Listening..."
      : aiSpeaking
      ? "🤖 AI is speaking..."
      : "🟢 Waiting to Start";

  // =====================================================
  // UI
  // =====================================================

  return (
    <>
      {/* ========================================= */}
      {/* LEAVE INTERVIEW WARNING */}
      {/* ========================================= */}

      {showLeaveWarning && (
        <div className="leave-warning-overlay">

          <div className="leave-warning-modal">

            <div className="leave-icon">
              ⚠️
            </div>

            <h2>
              Leave Interview?
            </h2>

            <p>
              Are you sure you want to
              leave the interview?
              <br />
              Your interview progress
              will be saved.
            </p>

            <div className="leave-buttons">

              <button
                className="stay-btn"
                onClick={
                  stayInterview
                }
              >
                Continue Interview
              </button>

              <button
                className="leave-btn"
                onClick={
                  leaveInterview
                }
              >
                End Interview
              </button>

            </div>

          </div>

        </div>
      )}

      {/* ========================================= */}
      {/* STARTING INTERVIEW LOADER */}
      {/* ========================================= */}

      {startingInterview ? (

        <div className="interview-loading">

          <div className="loading-spinner"></div>

          <h2>
            Preparing your interview...
          </h2>

          <p>
            AI interviewer is getting ready.
          </p>

        </div>

      ) : (

        /* ========================================= */
        /* NORMAL INTERVIEW PAGE */
        /* ========================================= */

        <div className="interview-page">

          {/* Header + Timer */}
          <Header timer={timer} />

          {/* AI Avatar */}
          <AIAvatar />

          {/* Recording Status */}
          <StatusCard
            status={status}
          />

          {/* Recording Button */}
          <RecordButton
            recording={recording}
            disabled={
              aiSpeaking ||
              startingInterview
            }
            onStart={
              startRecording
            }
            onStop={
              stopRecording
            }
          />

          {/* End Interview */}
          <button
            className="end-interview-btn"
            onClick={() =>
              setShowLeaveWarning(
                true
              )
            }
          >
            End Interview
          </button>

        </div>
      )}
    </>
  );
}