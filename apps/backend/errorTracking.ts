import * as Sentry from "@sentry/bun";
import { requestContext, setErrorListener } from "./logger";

// Sends errors to Sentry (sentry.io) when SENTRY_DSN is set. Without it,
// errors are only written to the log. Every error logged with log.error is
// sent, with its request ID, so it can be matched to the log lines.
// Request bodies, cookies and personal details are never sent.

export const errorTrackingEnabled = () => !!process.env.SENTRY_DSN;

export function startErrorTracking() {
  if (!errorTrackingEnabled()) return;

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "development",
    release: process.env.VERCEL_GIT_COMMIT_SHA,
    tracesSampleRate: 0,
    beforeSend(event) {
      if (event.request) {
        delete event.request.data;
        delete event.request.cookies;
        delete event.request.headers;
        delete event.request.query_string;
      }
      delete event.user;
      return event;
    },
  });

  setErrorListener((msg, fields) => {
    const error = fields.error instanceof Error ? fields.error : new Error(msg);
    Sentry.withScope((scope) => {
      scope.setTag("requestId", requestContext.getStore()?.requestId ?? "none");
      scope.setExtra("log", msg);
      Sentry.captureException(error);
    });
  });
}

// Errors reported by visitors' browsers through /api/v1/client-errors.
export function captureClientError(message: string, page: string) {
  if (!errorTrackingEnabled()) return;
  Sentry.withScope((scope) => {
    scope.setTag("source", "browser");
    scope.setTag("page", page);
    Sentry.captureMessage(message, "error");
  });
}

export const flushErrors = () => (errorTrackingEnabled() ? Sentry.flush(2_000) : Promise.resolve(true));
