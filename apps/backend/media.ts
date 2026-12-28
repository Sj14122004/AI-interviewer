import { createHash } from "crypto";
import { readFile } from "fs/promises";
import path from "path";
import { cached, forget } from "./cache";
import { prisma } from "./db";
import { log } from "./logger";

// The files the website plays. To change one, replace it in the media folder
// and restart the server.
const FILES = [
  { name: "welcome", file: "welcome.mp3", mimeType: "audio/mpeg" },
  { name: "setup", file: "setup.mp3", mimeType: "audio/mpeg" },
  { name: "repeat", file: "repeat.mp3", mimeType: "audio/mpeg" },
  { name: "trouble", file: "trouble.mp3", mimeType: "audio/mpeg" },
  { name: "stopped", file: "stopped.mp3", mimeType: "audio/mpeg" },
  { name: "fullscreen", file: "fullscreen.mp3", mimeType: "audio/mpeg" },
  { name: "demo-video", file: "demo.mp4", mimeType: "video/mp4" },
];

// Runs when the server starts, and saves the files that have changed.
export async function saveMedia() {
  for (const { name, file, mimeType } of FILES) {
    const data = await readFile(path.join(import.meta.dir, "media", file));
    const version = createHash("sha256").update(data).digest("hex").slice(0, 16);
    if ((await getMediaVersion(name)) === version) continue;

    const media = { mimeType, version, data: new Uint8Array(data) };
    await prisma.media.upsert({
      where: { name },
      create: { name, ...media },
      update: media,
    });
    await forget(versionKey(name));
    log.info("saved media to the database", { file });
  }
}

const versionKey = (name: string) => `media:version:${name}`;

// Asked by every visitor, and only changes when the server starts with a new file.
export function getMediaVersion(name: string) {
  return cached(versionKey(name), 300, async () => {
    const media = await prisma.media.findUnique({
      where: { name },
      select: { version: true },
    });
    return media?.version;
  });
}

// A version never changes, so each one is read from the database only once.
// The browser asks for a large file in several parts, and reading the whole
// video from the database for every part was slow.
type Stored = Awaited<ReturnType<typeof readMedia>>;
const kept = new Map<string, Promise<Stored>>();

function readMedia(name: string, version: string) {
  return prisma.media.findFirst({ where: { name, version } });
}

export function getMedia(name: string, version: string) {
  const key = `${name}/${version}`;
  const saved = kept.get(key);
  if (saved) return saved;

  const media = readMedia(name, version).then(
    (found) => {
      if (!found) kept.delete(key);
      return found;
    },
    (error) => {
      kept.delete(key);
      throw error;
    }
  );
  kept.set(key, media);
  return media;
}
