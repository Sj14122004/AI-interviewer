import { AsyncLocalStorage } from "async_hooks";

// One JSON object per line, so a log service can search and filter them.
// Every line written while a request is handled carries its request ID.

type Fields = Record<string, unknown>;
type Level = "debug" | "info" | "warn" | "error";

export const requestContext = new AsyncLocalStorage<{ requestId: string }>();

// Never written to the logs, wherever they appear.
const PRIVATE = /pass(word)?|token|secret|authorization|cookie|credential|api[-_]?key|email|resume|transcript|answer|text|message/i;
const LEVELS: Level[] = ["debug", "info", "warn", "error"];
const minimum = LEVELS.indexOf((process.env.LOG_LEVEL as Level) || "info");

function clean(value: unknown, depth = 0): unknown {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      status: (value as { status?: number }).status,
      code: (value as { code?: string }).code,
      stack: process.env.NODE_ENV === "production" ? undefined : value.stack,
    };
  }
  if (depth > 4 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => clean(item, depth + 1));

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, PRIVATE.test(key) ? "[hidden]" : clean(item, depth + 1)])
  );
}

// Error tracking (see errorTracking.ts) listens here.
type ErrorListener = (msg: string, fields: Fields) => void;
let onError: ErrorListener | undefined;
export const setErrorListener = (listener: ErrorListener) => {
  onError = listener;
};

function write(level: Level, msg: string, fields: Fields = {}) {
  if (level === "error" && onError) {
    try {
      onError(msg, fields);
    } catch {}
  }
  if (LEVELS.indexOf(level) < minimum) return;
  const line = JSON.stringify({
    time: new Date().toISOString(),
    level,
    msg,
    requestId: requestContext.getStore()?.requestId,
    ...(clean(fields) as Fields),
  });
  (level === "error" || level === "warn" ? console.error : console.log)(line);
}

export const log = {
  debug: (msg: string, fields?: Fields) => write("debug", msg, fields),
  info: (msg: string, fields?: Fields) => write("info", msg, fields),
  warn: (msg: string, fields?: Fields) => write("warn", msg, fields),
  error: (msg: string, fields?: Fields) => write("error", msg, fields),
};
