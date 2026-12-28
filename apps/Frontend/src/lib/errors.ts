import { BACKEND_URL } from "./config";

// Errors the visitor hit are written to the browser console and sent to the
// server, which logs them and passes them to Sentry when that is set up.
// Only the error text and the page path are sent, never form contents.
type Reporter = (error: unknown) => void;

const MAX_REPORTS = 5;
let sent = 0;
const seen = new Set<string>();

function describe(error: unknown) {
  if (error instanceof Error) return `${error.name}: ${error.message}\n${error.stack ?? ""}`.slice(0, 1000);
  return String(error).slice(0, 1000);
}

function sendToServer(error: unknown) {
  const detail = describe(error);
  if (!detail.trim() || seen.has(detail) || sent >= MAX_REPORTS) return;
  seen.add(detail);
  sent += 1;
  fetch(`${BACKEND_URL}/api/v1/client-errors`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ detail, page: window.location.pathname }),
    keepalive: true,
  }).catch(() => {});
}

let reporter: Reporter = (error) => {
  console.error(error);
  sendToServer(error);
};

export function setErrorReporter(next: Reporter) {
  reporter = next;
}

export function reportError(error: unknown) {
  reporter(error);
}

// Errors outside React's pages: event handlers, timers and promises.
export function watchErrors() {
  window.addEventListener("error", (event) => reportError(event.error ?? event.message));
  window.addEventListener("unhandledrejection", (event) => {
    // A request the page cancelled on purpose isn't a problem.
    if ((event.reason as Error)?.name === "AbortError") return;
    reportError(event.reason);
  });
}
