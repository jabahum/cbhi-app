let redirectingToLogin = false;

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
      | { error?: string }
      | null;
    throw new Error(payload?.error ?? `API returned ${response.status}`);
  }

  return { data: await response.json() as T, status: response.status };
}

export async function getJSON<T>(path: string, init?: RequestInit): Promise<T> {
  return (await requestJSON<T>(path, init)).data;
}
