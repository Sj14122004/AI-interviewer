import axios from "axios";
import { voiceAgent } from "./voiceAgent";
import FormData from "form-data";
import fs from "fs";
import { breaker } from "./breaker";

const whisper = breaker("whisper", { label: "Speech recognition" });

const WHISPER_URL = (process.env.WHISPER_URL || "http://localhost:8000").replace(/\/$/, "");

export const wakeWhisper = () =>
  axios.get(WHISPER_URL, { timeout: 60_000, ...voiceAgent(WHISPER_URL) }).catch(() => console.error("Whisper is not answering"));

export async function transcribeAudio(filePath: string) {
  const formData = new FormData();

  formData.append("audio", fs.createReadStream(filePath));

  // A cold start can take a minute; after two the request is given up.
  const response = await whisper(() =>
    axios.post(`${WHISPER_URL}/transcribe`, formData, {
      headers: formData.getHeaders(),
      timeout: 120_000,
      ...voiceAgent(WHISPER_URL),
    })
  );

  return response.data;
}