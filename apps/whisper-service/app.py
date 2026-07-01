from fastapi import FastAPI, UploadFile, File
from faster_whisper import WhisperModel
import tempfile
import os

app = FastAPI(title="Whisper Service")

print("Loading Whisper model...")

model = WhisperModel(
    "base",
    device="cpu",
    compute_type="int8"
)

print("Whisper model loaded!")

@app.get("/")
def home():
    return {
        "status": "running",
        "model": "base"
    }

@app.post("/transcribe")
async def transcribe(audio: UploadFile = File(...)):
    suffix = os.path.splitext(audio.filename)[1]

    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp:
        temp.write(await audio.read())
        temp_path = temp.name

    segments, info = model.transcribe(temp_path)

    text = " ".join(segment.text for segment in segments)

    os.remove(temp_path)

    return {
        "text": text,
        "language": info.language
    }