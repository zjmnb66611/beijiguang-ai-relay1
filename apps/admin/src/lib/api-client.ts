const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
let accessToken: string | null = null;

export function setAdminAccessToken(token: string) {
  accessToken = token;
}

export function clearAdminSession() {
  accessToken = null;
}

export async function adminApi<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (init.body) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_URL}${path}`, { ...init, headers, credentials: "include" });
  if (response.status === 401 && !retried && path !== "/api/auth/refresh") {
    const refresh = await fetch(`${API_URL}/api/auth/refresh`, { method: "POST", credentials: "include" });
    if (refresh.ok) {
      const session = await refresh.json() as { accessToken: string };
      setAdminAccessToken(session.accessToken);
      return adminApi<T>(path, init, true);
    }
  }
  const payload = response.status === 204 ? undefined : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((payload as { error?: string })?.error ?? "REQUEST_FAILED");
  return payload as T;
}
