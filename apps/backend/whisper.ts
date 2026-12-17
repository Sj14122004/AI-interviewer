import axios from "axios";
import FormData from "form-data";
import fs from "fs";

export async function transcribeAudio(filePath: string) {
  const formData = new FormData();

  formData.append("audio", fs.createReadStream(filePath));

  const response = await axios.post(
    `${process.env.WHISPER_URL || "http://localhost:8000"}/transcribe`,
    formData,
    {
      headers: formData.getHeaders(),
    }
  );

  return response.data;
}