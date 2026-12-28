import type { NextFunction, Request, Response } from "express";
import { count, getValue, resetCount, setValue } from "./cache";

// Requests that create something carry an Idempotency-Key header, made once
// per form submission. If the same request arrives again, such as a retry
// after a timeout, it gets the first answer back instead of creating a
// second copy. Only successful answers are kept, for an hour.

const KEY = /^[A-Za-z0-9-]{8,80}$/;
const KEEP_SECONDS = 60 * 60;

export function idempotent(req: Request & { userId?: string }, res: Response, next: NextFunction) {
  const header = req.get("idempotency-key");
  if (!header) return next();
  if (!KEY.test(header)) {
    return res.status(400).json({ success: false, message: "The Idempotency-Key header isn't valid." });
  }

  const key = `idem:${req.userId ?? "anon"}:${req.method}:${req.path}:${header}`;

  (async () => {
    const saved = await getValue(key);
    if (saved) {
      const { status, body } = JSON.parse(saved);
      res.setHeader("Idempotent-Replayed", "true");
      return res.status(status).json(body);
    }

    // A copy of this request is still running.
    const { count: running } = await count(`${key}:running`, 120);
    if (running > 1) {
      return res.status(409).json({ success: false, message: "This request is still being handled. Wait a moment." });
    }

    const json = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.statusCode < 300) void setValue(key, JSON.stringify({ status: res.statusCode, body }), KEEP_SECONDS);
      return json(body);
    };
    res.on("close", () => void resetCount(`${key}:running`));
    next();
  })().catch(next);
}
