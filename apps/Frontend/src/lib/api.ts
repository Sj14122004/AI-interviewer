import { BACKEND_URL } from "./config";

export class ApiError extends Error {
  constructor(message: string, public body: any) {
    super(message);
  }
}

export async function apiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const token = localStorage.getItem("token");

  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${BACKEND_URL}/api/v1${path}`, { ...init, headers });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new Error("Can't reach the server. Check that the backend is running.");
  }

  // An expired sign-in sends the user back to the login page.
  if (response.status === 401 && token) {
    localStorage.removeItem("token");
    window.location.assign("/login");
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(body?.message || `Request failed (${response.status})`, body);
  }

  return response;
}

export async function apiJson<T = any>(path: string, init?: RequestInit): Promise<T> {
  return (await apiFetch(path, init)).json();
}

export function postJson<T = any>(path: string, body: unknown, init?: RequestInit) {
  return apiJson<T>(path, {
    ...init,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
