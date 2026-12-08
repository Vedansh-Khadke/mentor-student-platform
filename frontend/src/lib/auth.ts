// Keeps the logged-in user's token in the browser's localStorage,
// so a page refresh doesn't log you out.

export type Role = "MENTOR" | "STUDENT";
export type User = { id: string; name: string; email: string; role: Role };
export type AuthResponse = { token: string; user: User };

const TOKEN_KEY = "token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null; // on the server there is no localStorage
  return localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
}

/**
 * Where to go after login/signup. If the user was sent to /login from an invite link,
 * the URL looks like /login?next=/session/abc, and we send them back there.
 * Only same-site paths are allowed, so nobody can redirect users to another website.
 */
export function afterLoginPath(): string {
  const next = new URLSearchParams(window.location.search).get("next"); // already URL-decoded
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}
