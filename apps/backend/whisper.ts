import axios from "axios";
import { voiceAgent } from "./voiceAgent";
import FormData from "form-data";
import fs from "fs";
import { breaker, retry } from "./breaker";
import { log } from "./logger";

const whisper = breaker("whisper", { label: "Speech recognition" });

const WHISPER_URL = (process.env.WHISPER_URL || "http://localhost:8000").replace(/\/$/, "");

export const wakeWhisper = () =>
  axios.get(WHISPER_URL, { timeout: 60_000, ...voiceAgent(WHISPER_URL) }).catch((error) => log.warn("whisper is not answering", { error }));

export async function transcribeAudio(filePath: string) {
  // A cold start can take a minute; after two the request is given up.
  const response = await whisper(() =>
    retry(() => {
      // A file stream can be read once, so each try builds its own form.
      const formData = new FormData();
      formData.append("audio", fs.createReadStream(filePath));
      return axios.post(`${WHISPER_URL}/transcribe`, formData, {
        headers: formData.getHeaders(),
        timeout: 120_000,
        ...voiceAgent(WHISPER_URL),
      });
    })
  );

  return response.data;
}