import { BACKEND_URL } from "./config";

export class ApiError extends Error {
  constructor(message: string, public body: any, public status = 0) {
    super(message);
  }
}

// Pages give up on a request after this long, so a stuck server never leaves
// a spinner running forever. Uploads and AI answers get longer.
const TIMEOUT_MS = 30_000;
// For calls that wake the voice services or wait for the AI.
export const SLOW = { timeoutMs: 120_000 };

export async function apiFetch(path: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const { timeoutMs = TIMEOUT_MS, ...options } = init;
  const headers = new Headers(options.headers);
  // Browsers signed in before the session cookie existed still hold the old
  // token. It is sent until the server has swapped it for the cookie.
  const legacyToken = localStorage.getItem("token");
  if (legacyToken) headers.set("Authorization", `Bearer ${legacyToken}`);

  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch(`${BACKEND_URL}/api/v1${path}`, {
      ...options,
      headers,
      signal,
      // Sends the session cookie.
      credentials: "include",
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    if (timeout.aborted) throw new Error("The server took too long to answer. Try again.");
    throw new Error("Can't reach the server. Check that the backend is running.");
  }

  // The server has set the cookie in place of the old token.
  if (response.headers.get("X-Session-Moved")) localStorage.removeItem("token");

  // An expired sign-in sends the user back to the login page.
  if (response.status === 401 && localStorage.getItem("name")) {
    localStorage.removeItem("token");
    localStorage.removeItem("name");
    window.location.assign("/login");
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(body?.message || `Request failed (${response.status})`, body, response.status);
  }

  return response;
}

export async function apiJson<T = any>(path: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  return (await apiFetch(path, init)).json();
}

export function postJson<T = any>(path: string, body: unknown, init?: RequestInit & { timeoutMs?: number }) {
  return apiJson<T>(path, {
    ...init,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
