import type { NextFunction, Request, Response } from "express";
import type { CorsOptions } from "cors";
import { count, peek, resetCount } from "./cache";
import { log } from "./logger";

// The live site and its API share one address, so browsers need no CORS
// there. CORS_ORIGINS lists any other sites allowed to call the API, comma
// separated. On your own computer the website on port 3000 is allowed.
const DEV_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"];

export function allowedOrigins() {
  const listed = (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);
  return process.env.NODE_ENV === "production" ? listed : [...listed, ...DEV_ORIGINS];
}

export const corsOptions: CorsOptions = {
  origin: (origin, callback) => callback(null, !origin || allowedOrigins().includes(origin)),
  credentials: true,
  exposedHeaders: ["X-Media-Parts", "Retry-After", "X-Request-Id", "X-Session-Moved"],
  maxAge: 600,
};

export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  // The API only returns data and files, never pages.
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  if (req.secure) {
    res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  }
  next();
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Stops other websites from sending requests that carry a visitor's
// sign-in cookie (CSRF). The cookie is already SameSite=Lax; this also checks
// where each request that changes something comes from.
export function sameOriginOnly(req: Request, res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("origin");
  const site = req.get("sec-fetch-site");
  // Apps and scripts send neither header and carry no browser cookies.
  if (!origin && !site) return next();
  if (site === "same-origin" || site === "same-site" || site === "none") return next();

  if (origin) {
    if (allowedOrigins().includes(origin)) return next();
    const host = req.get("x-forwarded-host") ?? req.get("host");
    try {
      if (new URL(origin).host === host) return next();
    } catch {}
  }

  log.warn("blocked a cross-site request", { method: req.method, path: req.path, origin });
  return res.status(403).json({ success: false, message: "This request came from another website." });
}

// Vercel replaces x-real-ip with the visitor's address, so it can be trusted
// there and only there.
export function clientIp(req: Request) {
  if (process.env.TRUST_PROXY === "vercel") return req.get("x-real-ip") ?? req.ip;
  return req.ip;
}

type LimitOptions = {
  name: string;
  max: number;
  seconds: number;
  // Signed-in limits count per account, the rest per address.
  by?: "ip" | "user";
};

export function rateLimit({ name, max, seconds, by = "ip" }: LimitOptions) {
  return async (req: Request & { userId?: string }, res: Response, next: NextFunction) => {
    const who = by === "user" && req.userId ? `u:${req.userId}` : `ip:${clientIp(req)}`;
    const { count: used, resetIn } = await count(`rl:${name}:${who}`, seconds);
    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(Math.max(0, max - used)));
    if (used <= max) return next();

    res.setHeader("Retry-After", String(resetIn));
    log.warn("rate limited", { limit: name, path: req.path });
    return res.status(429).json({
      success: false,
      message: `Too many requests. Try again in ${resetIn} seconds.`,
    });
  };
}

// Login lockout: after MAX_FAILURES wrong passwords for one email, that email
// can't log in for LOCK_MINUTES. It counts for unknown emails too, so the
// lockout doesn't reveal which emails have accounts.
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
const lockKey = (email: string) => `lock:${email.trim().toLowerCase()}`;

export class LockedError extends Error {
  constructor() {
    super(`Too many wrong passwords. Try again in ${LOCK_MINUTES} minutes, or reset your password.`);
  }
}

export async function checkLock(email: string) {
  if ((await peek(lockKey(email))) >= MAX_FAILURES) throw new LockedError();
}

export async function recordFailure(email: string) {
  const { count: failures } = await count(lockKey(email), LOCK_MINUTES * 60);
  if (failures === MAX_FAILURES) log.warn("audit", { event: "account_locked" });
}

export const clearFailures = (email: string) => resetCount(lockKey(email));
