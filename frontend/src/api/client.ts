let redirectingToLogin = false;

/** An API error response; `fields` maps request field names to messages when the API names them. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly fields?: Record<string, string>) {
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

function returnToLogin() {
  if (redirectingToLogin) return;
  redirectingToLogin = true;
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

  if (response.status === 401 && accessToken && path !== "/api/v1/auth/login") {
    returnToLogin();
    throw new Error("Your session has expired. Please sign in again.");
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as
      | { error?: string; fields?: Record<string, string> }
      | null;
    throw new ApiError(payload?.error ?? `API returned ${response.status}`, response.status, payload?.fields);
  }

  return { data: await response.json() as T, status: response.status };
}

export async function getJSON<T>(path: string, init?: RequestInit): Promise<T> {
  return (await requestJSON<T>(path, init)).data;
}
