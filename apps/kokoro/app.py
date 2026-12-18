import io
import os

import onnxruntime as ort
import soundfile as sf
from fastapi import FastAPI
from fastapi.responses import Response
from kokoro_onnx import Kokoro
from misaki import en, espeak
from pydantic import BaseModel

MODELS = os.environ.get("KOKORO_MODELS", "/models")

app = FastAPI()

# One thread per processor this service may use. More than that makes it slower.
options = ort.SessionOptions()
options.intra_op_num_threads = len(os.sched_getaffinity(0))

# Load the model once when the server starts
kokoro = Kokoro.from_session(
    ort.InferenceSession(f"{MODELS}/kokoro.onnx", options, providers=["CPUExecutionProvider"]),
    f"{MODELS}/voices.bin",
)

# Turns English text into sounds. Words it doesn't know go to eSpeak.
to_sounds = en.G2P(
    trf=False, british=False, fallback=espeak.EspeakFallback(british=False)
)


class TTSRequest(BaseModel):
    text: str


@app.get("/")
def health():
    return {"success": True, "message": "Kokoro TTS Service is running"}


@app.post("/tts")
def tts(request: TTSRequest):
    sounds, _ = to_sounds(request.text)
    audio, rate = kokoro.create(sounds, voice="af_heart", is_phonemes=True)

    wav = io.BytesIO()
    sf.write(wav, audio, rate, format="WAV", subtype="PCM_16")

    return Response(wav.getvalue(), media_type="audio/wav")
