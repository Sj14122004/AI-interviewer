import { apiJson } from "./api";
import { BACKEND_URL } from "./config";

export type MediaName =
  | "welcome" | "demo-video"
  // Things the interviewer says when the interview can't go on as normal.
  | "setup" | "repeat" | "trouble" | "stopped" | "fullscreen";

const loading = new Map<MediaName, Promise<string>>();

// The server sends a large file in parts, because the host limits the size
// of one response. The first part says how many there are.
async function download(url: string, name: MediaName) {
  const getPart = async (part: number) => {
    const response = await fetch(`${url}?part=${part}`);
    if (!response.ok) throw new Error(`${name} couldn't load.`);
    return response;
  };

  const first = await getPart(0);
  const count = Number(first.headers.get("X-Media-Parts")) || 1;
  const rest = await Promise.all(
    Array.from({ length: count - 1 }, (_, i) => getPart(i + 1).then((r) => r.blob()))
  );
  const type = first.headers.get("Content-Type") ?? "";
  const blob = new Blob([await first.blob(), ...rest], { type });

  return new Response(blob, { headers: { "Content-Type": type } });
}

// Each file comes from the database once and is then kept in the browser's
// cache, so later visits only ask the server whether it has changed.
async function load(name: MediaName) {
  // The cache only exists on localhost and https addresses.
  const cache = "caches" in window ? await caches.open(`media-${name}`) : undefined;

  let url: string;
  try {
    const { version } = await apiJson<{ version: string }>(`/media/${name}`);
    url = `${BACKEND_URL}/api/v1/media/${name}/${version}`;
  } catch (error) {
    // The server didn't answer, so use the saved copy if there is one.
    const saved = (await cache?.keys())?.[0];
    if (!saved) throw error;
    url = saved.url;
  }

  let response = await cache?.match(url);

  if (!response) {
    response = await download(url, name);

    if (cache) {
      for (const old of await cache.keys()) await cache.delete(old);
      // A full disk shouldn't stop it from playing.
      await cache.put(url, response.clone()).catch(() => {});
    }
  }

  return URL.createObjectURL(await response.blob());
}

// Called as soon as the website opens. Every caller shares the one download.
export function loadMedia(name: MediaName) {
  let media = loading.get(name);
  if (!media) {
    media = load(name).catch((error) => {
      loading.delete(name);
      throw error;
    });
    loading.set(name, media);
  }
  return media;
}
