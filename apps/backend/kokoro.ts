import axios from "axios";

export async function generateSpeech(text: string) {
  const response = await axios.post(
    "http://localhost:8880/tts",
    {
      text,
    },
    {
      responseType: "arraybuffer",
    }
  );

  return response.data;
}