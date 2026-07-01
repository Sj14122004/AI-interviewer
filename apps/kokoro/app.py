from fastapi import FastAPI
from fastapi.responses import FileResponse
from pydantic import BaseModel
from kokoro import KPipeline
import soundfile as sf
import tempfile

app = FastAPI()

# Load the model once when the server starts
pipeline = KPipeline(lang_code="a")


class TTSRequest(BaseModel):
    text: str


@app.get("/")
async def health():
    return {
        "success": True,
        "message": "Kokoro TTS Service is running"
    }


@app.post("/tts")
async def tts(request: TTSRequest):

    generator = pipeline(
        request.text,
        voice="af_heart"
    )

    result = next(generator)

    temp = tempfile.NamedTemporaryFile(delete=False, suffix=".wav")

    sf.write(temp.name, result.audio, 24000)

    return FileResponse(
        temp.name,
        media_type="audio/wav",
        filename="speech.wav"
    )