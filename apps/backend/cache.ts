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

// Plain reads and writes, for values that are saved rather than loaded.
export async function getValue(key: string) {
  try {
    return await read(key);
  } catch (error) {
    log.warn("cache read failed", { key, error });
    return null;
  }
}

export async function setValue(key: string, value: string, seconds: number) {
  try {
    await write(key, value, seconds);
  } catch (error) {
    log.warn("cache write failed", { key, error });
  }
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

// Counters for rate limits and login lockout. Each key counts up until its
// window of `seconds` ends. If Redis fails, this copy counts on its own.
const counters = new Map<string, { count: number; expires: number }>();

function countInMemory(key: string, seconds: number) {
  const now = Date.now();
  let entry = counters.get(key);
  if (!entry || entry.expires < now) {
    if (counters.size > 10000) {
      for (const [k, v] of counters) if (v.expires < now) counters.delete(k);
    }
    entry = { count: 0, expires: now + seconds * 1000 };
    counters.set(key, entry);
  }
  entry.count += 1;
  return { count: entry.count, resetIn: Math.ceil((entry.expires - now) / 1000) };
}

export async function count(key: string, seconds: number): Promise<{ count: number; resetIn: number }> {
  if (redis) {
    try {
      const value = Number(await redis.send("INCR", [key]));
      if (value === 1) await redis.send("EXPIRE", [key, String(seconds)]);
      const ttl = Number(await redis.send("TTL", [key]));
      return { count: value, resetIn: ttl > 0 ? ttl : seconds };
    } catch (error) {
      log.warn("counter failed", { key, error });
    }
  }
  return countInMemory(key, seconds);
}

// Reads a counter without adding to it.
export async function peek(key: string): Promise<number> {
  if (redis) {
    try {
      return Number((await redis.get(key)) ?? 0);
    } catch (error) {
      log.warn("counter read failed", { key, error });
    }
  }
  const entry = counters.get(key);
  return entry && entry.expires >= Date.now() ? entry.count : 0;
}

export async function resetCount(key: string) {
  counters.delete(key);
  if (!redis) return;
  try {
    await redis.del(key);
  } catch (error) {
    log.warn("counter clear failed", { key, error });
  }
}

export const cacheKind = () => (redis ? "redis" : "memory");
export const redisClient = redis;
