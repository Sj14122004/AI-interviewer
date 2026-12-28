import { log } from "./logger";

// Circuit breakers for the outside services the interview depends on. When
// one fails several times in a row, calls to it stop for a short while and
// fail at once with a clear message, instead of every visitor waiting for a
// timeout. After the pause one call is let through to test it again.
// Each copy of the server keeps its own breakers.

export class ServiceDownError extends Error {
  constructor(public service: string, label: string) {
    super(`${label} isn't answering right now. Try again in a minute.`);
  }
}

type Options = {
  label: string;
  // Failures in a row that open the breaker.
  failures?: number;
  // How long it stays open before a test call.
  openSeconds?: number;
  // Errors that say nothing about the service's health, such as a GitHub
  // profile that doesn't exist, don't count.
  counts?: (error: unknown) => boolean;
};

type State = { failures: number; openUntil: number; testing: boolean };

export const breakers = new Map<string, State>();

// Status codes from 400 to 499, other than 408 and 429, are the caller's fault.
export function isOutage(error: unknown) {
  const e = error as { status?: number; response?: { status?: number } };
  const status = e?.status ?? e?.response?.status;
  if (typeof status !== "number") return true;
  return status >= 500 || status === 408 || status === 429;
}

export function breaker(name: string, { label, failures = 5, openSeconds = 30, counts = isOutage }: Options) {
  const state: State = { failures: 0, openUntil: 0, testing: false };
  breakers.set(name, state);

  return async function run<T>(call: () => Promise<T>): Promise<T> {
    const now = Date.now();
    if (state.openUntil > now || (state.openUntil && state.testing)) {
      throw new ServiceDownError(name, label);
    }
    // Open time is over: this call is the test.
    if (state.openUntil) state.testing = true;

    try {
      const result = await call();
      if (state.openUntil) log.info("service back", { service: name });
      state.failures = 0;
      state.openUntil = 0;
      state.testing = false;
      return result;
    } catch (error) {
      if (counts(error)) {
        state.failures += 1;
        if (state.testing || state.failures >= failures) {
          state.openUntil = Date.now() + openSeconds * 1000;
          log.warn("service paused after failures", { service: name, failures: state.failures, error });
        }
      } else if (!state.testing) {
        state.failures = 0;
      }
      state.testing = false;
      throw error;
    }
  };
}

// For the health check: which services are paused right now.
export function openBreakers() {
  const now = Date.now();
  return [...breakers].filter(([, s]) => s.openUntil > now).map(([name]) => name);
}

// Tries a call again after a short wait when the failure looks brief, such
// as a dropped connection or a 502. Use only for calls that are safe to
// repeat. Wrapped inside a breaker, all tries count as one call.
export async function retry<T>(call: () => Promise<T>, { tries = 2, waitMs = 1_000 } = {}): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await call();
    } catch (error) {
      // A timeout already waited long enough; trying again would double it.
      const code = (error as { code?: string })?.code;
      const timedOut = code === "ECONNABORTED" || code === "ETIMEDOUT" || (error as Error)?.name === "TimeoutError";
      if (attempt >= tries || timedOut || !isOutage(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, waitMs * attempt));
    }
  }
}
