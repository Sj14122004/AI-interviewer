import { readFile } from "fs/promises";
import { extractText } from "unpdf";

export async function readPdf(filePath: string): Promise<string> {
  const buffer = await readFile(filePath);

  // Convert Buffer -> Uint8Array
  const uint8Array = new Uint8Array(buffer);

  const { text } = await extractText(uint8Array);

  return text.join("\n");
}