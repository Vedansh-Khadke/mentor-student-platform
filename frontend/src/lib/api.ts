// One place that knows where the backend lives. Every REST call goes through here,
// and this is where the JWT gets attached to each request.
import { getToken, logout } from "./auth";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // Logged-in request rejected with 401 = token expired (after 24 h) or invalid.
  // Log out and send the user to the login page, then back here afterwards.
  if (res.status === 401 && token) {
    logout();
    const here = window.location.pathname;
    // A full page load on purpose: it also resets any open WebSocket and page state.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/login?next=${encodeURIComponent(here)}`;
    throw new ApiError(401, "Your login expired. Please log in again.");
  }

  if (!res.ok) {
    // Our backend sends {"error": "..."}; fall back to the status code.
    const data = await res.json().catch(() => null);
    throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const apiGet = <T>(path: string) => request<T>("GET", path);
export const apiPost = <T>(path: string, body: unknown) => request<T>("POST", path, body);
