import axios from "axios";
import { voiceAgent } from "./voiceAgent";
import FormData from "form-data";
import fs from "fs";

const WHISPER_URL = (process.env.WHISPER_URL || "http://localhost:8000").replace(/\/$/, "");

export const wakeWhisper = () =>
  axios.get(WHISPER_URL, { timeout: 60_000, ...voiceAgent(WHISPER_URL) }).catch(() => console.error("Whisper is not answering"));

export async function transcribeAudio(filePath: string) {
  const formData = new FormData();

  formData.append("audio", fs.createReadStream(filePath));

  const response = await axios.post(
    `${WHISPER_URL}/transcribe`,
    formData,
    {
      headers: formData.getHeaders(),
      ...voiceAgent(WHISPER_URL),
    }
  );

  return response.data;
}