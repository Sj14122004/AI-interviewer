import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import { openBreakers } from "./breaker";
import { cacheKind, redisClient } from "./cache";
import { prisma } from "./db";
import { log, requestContext } from "./logger";

// ---- Request IDs and the access log ----

const INCOMING_ID = /^[A-Za-z0-9-]{8,64}$/;

// Every request gets an ID, sent back in X-Request-Id and written on every
// log line made while handling it. A visitor can quote it when reporting a
// problem, and one search finds everything that request did.
export function requestId(req: Request, res: Response, next: NextFunction) {
  const incoming = req.get("x-request-id");
  const id = incoming && INCOMING_ID.test(incoming) ? incoming : crypto.randomUUID();
  res.setHeader("X-Request-Id", id);
  requestContext.run({ requestId: id }, () => next());
}

// ---- Latency ----

const SAMPLES = 1000;
type RouteStats = { durations: number[]; next: number; count: number; errors: number };
const stats = new Map<string, RouteStats>();

// Routes are grouped by their pattern, so /interview/:id counts as one.
function routeName(req: Request) {
  const pattern = req.route?.path;
  return pattern ? `${req.method} ${req.baseUrl}${pattern}` : `${req.method} (no route)`;
}

function record(name: string, ms: number, failed: boolean) {
  let entry = stats.get(name);
  if (!entry) {
    entry = { durations: [], next: 0, count: 0, errors: 0 };
    stats.set(name, entry);
  }
  // Keeps the latest SAMPLES timings.
  entry.durations[entry.next] = ms;
  entry.next = (entry.next + 1) % SAMPLES;
  entry.count += 1;
  if (failed) entry.errors += 1;
}

const SLOW_MS = 5_000;

export function accessLog(req: Request, res: Response, next: NextFunction) {
  const started = performance.now();
  res.on("finish", () => {
    const ms = Math.round(performance.now() - started);
    const route = routeName(req);
    record(route, ms, res.statusCode >= 500);
    const fields = { method: req.method, route, status: res.statusCode, ms };
    if (res.statusCode >= 500) log.warn("request failed", fields);
    else if (ms > SLOW_MS) log.warn("slow request", fields);
    else log.info("request", fields);
  });
  next();
}

function percentile(sorted: number[], p: number) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!;
}

export function latencyReport() {
  return [...stats]
    .map(([route, entry]) => {
      const sorted = [...entry.durations].sort((a, b) => a - b);
      return {
        route,
        requests: entry.count,
        errors: entry.errors,
        p50: percentile(sorted, 50),
        p95: percentile(sorted, 95),
        p99: percentile(sorted, 99),
      };
    })
    .sort((a, b) => b.p95 - a.p95);
}

// Shown only with METRICS_TOKEN, sent as "Authorization: Bearer <token>".
export function metrics(req: Request, res: Response) {
  const token = process.env.METRICS_TOKEN;
  const given = req.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (
    !token ||
    given.length !== token.length ||
    !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(token))
  ) {
    return res.status(404).json({ success: false, message: "Route not found" });
  }
  return res.json({
    success: true,
    uptimeSeconds: Math.round(process.uptime()),
    memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
    routes: latencyReport(),
  });
}

// ---- Health checks ----

let shuttingDown = false;
export const markShuttingDown = () => {
  shuttingDown = true;
};

const version = () => process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local";

// Is the process running? Load balancers restart it when this fails.
export function live(req: Request, res: Response) {
  res.setHeader("Cache-Control", "no-store");
  return res.json({ status: "ok", version: version(), uptimeSeconds: Math.round(process.uptime()) });
}

const withTimeout = <T>(work: Promise<T>, ms: number) =>
  Promise.race([work, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timed out")), ms))]);

// Can it serve visitors? Checks the database and Redis, and lists outside
// services that are paused. Answers 503 while shutting down, so traffic moves
// to other copies first.
export async function ready(req: Request, res: Response) {
  res.setHeader("Cache-Control", "no-store");
  const checks: Record<string, string> = {};

  try {
    await withTimeout(prisma.$queryRaw`SELECT 1`, 3_000);
    checks.database = "ok";
  } catch (error) {
    checks.database = "down";
    log.error("health check: database is down", { error });
  }

  if (redisClient) {
    try {
      await withTimeout(redisClient.send("PING", []), 2_000);
      checks.cache = "ok";
    } catch {
      // The site still works from the database without Redis.
      checks.cache = "down";
    }
  } else {
    checks.cache = cacheKind();
  }

  const paused = openBreakers();
  const ok = checks.database === "ok" && !shuttingDown;
  return res.status(ok ? 200 : 503).json({
    status: shuttingDown ? "shutting down" : ok ? "ok" : "down",
    version: version(),
    checks,
    pausedServices: paused,
  });
}
