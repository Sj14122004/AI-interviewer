import { RedisClient } from "bun";
import { log } from "./logger";

// Public data that many visitors read, such as the reviews on the landing
// page. With REDIS_URL set every copy of the server shares one cache;
// without it each copy keeps its own in memory. If Redis stops answering, the
// data is read from the database instead, so the site keeps working.

const redis = process.env.REDIS_URL ? new RedisClient(process.env.REDIS_URL) : null;
const memory = new Map<string, { value: string; expires: number }>();

async function read(key: string): Promise<string | null> {
  if (redis) return redis.get(key);
  const hit = memory.get(key);
  if (!hit || hit.expires < Date.now()) {
    memory.delete(key);
    return null;
  }
  return hit.value;
}

async function write(key: string, value: string, seconds: number) {
  if (redis) {
    await redis.send("SET", [key, value, "EX", String(seconds)]);
    return;
  }
  if (memory.size > 1000) memory.clear();
  memory.set(key, { value, expires: Date.now() + seconds * 1000 });
}

// Returns the cached value, or loads it and keeps it for `seconds`.
export async function cached<T>(key: string, seconds: number, load: () => Promise<T>): Promise<T> {
  try {
    const hit = await read(key);
    if (hit !== null) return JSON.parse(hit) as T;
  } catch (error) {
    log.warn("cache read failed", { key, error });
  }

  const value = await load();
  // undefined can't be stored as JSON, and means there is nothing to keep.
  if (value !== undefined) {
    write(key, JSON.stringify(value), seconds).catch((error) =>
      log.warn("cache write failed", { key, error })
    );
  }
  return value;
}

// Called whenever the data behind a key changes.
export async function forget(...keys: string[]) {
  for (const key of keys) memory.delete(key);
  if (!redis) return;
  try {
    await redis.del(...keys);
  } catch (error) {
    log.warn("cache clear failed", { keys, error });
  }
}

export const cacheKind = () => (redis ? "redis" : "memory");
export const redisClient = redis;
