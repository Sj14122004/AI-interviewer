import axios from "axios";
import { voiceAgent } from "./voiceAgent";
import { breaker, retry } from "./breaker";
import { log } from "./logger";

const kokoro = breaker("kokoro", { label: "The interviewer's voice" });

const KOKORO_URL = (process.env.KOKORO_URL || "http://localhost:8880").replace(/\/$/, "");

export const wakeKokoro = () =>
  axios.get(KOKORO_URL, { timeout: 60_000, ...voiceAgent(KOKORO_URL) }).catch((error) => log.warn("kokoro is not answering", { error }));

// The Kokoro service only voices the first part of a long text (about 27
// seconds), so longer text is sent in pieces and the audio joined.
const MAX_CHARS = 280;

export function splitForSpeech(text: string): string[] {
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
  const parts: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (current && (current + sentence).length > MAX_CHARS) {
      parts.push(current.trim());
      current = "";
    }
    current += sentence;
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
}

// Finds the audio samples inside a WAV file.
function wavData(wav: Buffer) {
  let offset = 12;

  while (offset + 8 <= wav.length) {
    const size = wav.readUInt32LE(offset + 4);
    if (wav.toString("ascii", offset, offset + 4) === "data") {
      return { start: offset + 8, samples: wav.subarray(offset + 8, offset + 8 + size) };
    }
    offset += 8 + size + (size % 2);
  }

  throw new Error("Kokoro returned an invalid WAV file");
}

export function joinWavs(wavs: Buffer[]): Buffer {
  if (wavs.length === 1) return wavs[0]!;

  const data = Buffer.concat(wavs.map((wav) => wavData(wav).samples));
  const header = Buffer.from(wavs[0]!.subarray(0, wavData(wavs[0]!).start));

  header.writeUInt32LE(header.length + data.length - 8, 4);
  header.writeUInt32LE(data.length, header.length - 4);

  return Buffer.concat([header, data]);
}

export async function generateSpeech(text: string): Promise<Buffer> {
  const wavs: Buffer[] = [];

  for (const part of splitForSpeech(text)) {
    const response = await kokoro(() =>
      retry(() => axios.post(
        `${KOKORO_URL}/tts`,
        { text: part },
        { responseType: "arraybuffer", timeout: 90_000, ...voiceAgent(KOKORO_URL) }
      ))
    );
    wavs.push(Buffer.from(response.data));
  }

  return joinWavs(wavs);
}
