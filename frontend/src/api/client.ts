let redirectingToLogin = false;

/** An API error response; `fields` maps request field names to messages when the API names them. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly fields?: Record<string, string>, readonly body?: Record<string, unknown>) {
    super(message);
    this.name = "ApiError";
  }
}

export const apiErrorFields = (cause: unknown) => (cause instanceof ApiError ? cause.fields : undefined);

export function clearAuthSession() {
  for (const storage of [localStorage, sessionStorage]) {
    storage.removeItem("cbhi_access_token");
    storage.removeItem("cbhi_user");
    storage.removeItem("cbhi_token_expires_at");
  }
}

// Sessions use short-lived access tokens. While the user is active the token is
// renewed (at most once per interval), so the session only ends after a full
// token lifetime without any user activity.
const RENEWAL_INTERVAL_MS = 60_000;
let lastRenewalAt = 0;
let renewal: Promise<void> | null = null;

function tokenStorage(): Storage | null {
  if (localStorage.getItem("cbhi_access_token")) return localStorage;
  if (sessionStorage.getItem("cbhi_access_token")) return sessionStorage;
  return null;
}

export function tokenExpiresAt(): number {
  const value = Number(tokenStorage()?.getItem("cbhi_token_expires_at"));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function pendingSessionRenewal(): Promise<void> | null {
  return renewal;
}

export function renewSessionOnActivity(): void {
  const storage = tokenStorage();
  const token = storage?.getItem("cbhi_access_token");
  const now = Date.now();
  if (!storage || !token || renewal || now - lastRenewalAt < RENEWAL_INTERVAL_MS) return;
  const expiresAt = tokenExpiresAt();
  if (expiresAt && expiresAt <= now) return;
  lastRenewalAt = now;
  renewal = fetch("/api/v1/auth/refresh", {
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  }).then(async (response) => {
    if (response.status === 401) { returnToLogin(await response.json().catch(() => null)); return; }
    if (!response.ok) return;
    const result = await response.json() as { access_token: string; expires_in: number; user: unknown };
    // Ignore the result if the user signed out or signed in again meanwhile.
    if (storage.getItem("cbhi_access_token") !== token) return;
    storage.setItem("cbhi_access_token", result.access_token);
    storage.setItem("cbhi_token_expires_at", String(Date.now() + result.expires_in * 1000));
    storage.setItem("cbhi_user", JSON.stringify(result.user));
  }).catch(() => undefined).finally(() => { renewal = null; });
}

/** Why the last session ended, shown once on the sign-in page. */
export const SIGNED_OUT_REASON = "cbhi_signed_out_reason";

function returnToLogin(payload?: { error?: string; code?: string } | null) {
  if (redirectingToLogin) return;
  redirectingToLogin = true;
  if (payload?.code?.startsWith("SESSION_") && payload.error) sessionStorage.setItem(SIGNED_OUT_REASON, payload.error);
  clearAuthSession();
  window.location.replace("/");
}

export async function requestJSON<T>(path: string, init?: RequestInit): Promise<{ data: T; status: number }> {
  const accessToken = localStorage.getItem("cbhi_access_token") ?? sessionStorage.getItem("cbhi_access_token");
  const response = await fetch(path, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as
      | { error?: string; code?: string; fields?: Record<string, string> }
      | null;
    if (response.status === 401 && accessToken && path !== "/api/v1/auth/login") {
      returnToLogin(payload);
      throw new Error(payload?.error ?? "Your session has expired. Please sign in again.");
    }
    throw new ApiError(payload?.error ?? `API returned ${response.status}`, response.status, payload?.fields, payload ?? undefined);
  }

  return { data: await response.json() as T, status: response.status };
}

export async function getJSON<T>(path: string, init?: RequestInit): Promise<T> {
  return (await requestJSON<T>(path, init)).data;
}
