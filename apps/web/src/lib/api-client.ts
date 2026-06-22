const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const DEMO_SESSION_KEY = "bjg_demo_session";
let accessToken: string | null = null;

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

export function setAccessToken(token: string) {
  accessToken = token;
  sessionStorage.removeItem(DEMO_SESSION_KEY);
}

export function clearSession() {
  accessToken = null;
  sessionStorage.removeItem(DEMO_SESSION_KEY);
}

export function setDemoSession() {
  clearSession();
  sessionStorage.setItem(DEMO_SESSION_KEY, "true");
}

export function isDemoSession() {
  return typeof window !== "undefined" && sessionStorage.getItem(DEMO_SESSION_KEY) === "true";
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new ApiError(response.status, payload.error ?? "REQUEST_FAILED");
  return payload;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  const response = await fetch(`${API_URL}${path}`, { ...init, headers, credentials: "include" });

  if (response.status === 401 && !retried && path !== "/api/auth/refresh") {
    const refresh = await fetch(`${API_URL}/api/auth/refresh`, { method: "POST", credentials: "include" });
    if (refresh.ok) {
      const session = await parseResponse<{ accessToken: string }>(refresh);
      setAccessToken(session.accessToken);
      return apiRequest<T>(path, init, true);
    }
  }

  return parseResponse<T>(response);
}

export const demoUsage = {
  rangeDays: 7,
  metrics: { requests: 184392, tokens: 4271900, successRate: 99.93, latencyMs: 428, costUsd: 38.42 },
  timeseries: [
    { date: "2026-06-15T00:00:00.000Z", requests: 18200, tokens: 482000, latencyMs: 451, successRate: 99.9 },
    { date: "2026-06-16T00:00:00.000Z", requests: 22600, tokens: 556000, latencyMs: 438, successRate: 99.91 },
    { date: "2026-06-17T00:00:00.000Z", requests: 24700, tokens: 601000, latencyMs: 422, successRate: 99.95 },
    { date: "2026-06-18T00:00:00.000Z", requests: 27100, tokens: 628000, latencyMs: 417, successRate: 99.94 },
    { date: "2026-06-19T00:00:00.000Z", requests: 28600, tokens: 654000, latencyMs: 431, successRate: 99.92 },
    { date: "2026-06-20T00:00:00.000Z", requests: 30400, tokens: 672000, latencyMs: 426, successRate: 99.94 },
    { date: "2026-06-21T00:00:00.000Z", requests: 32800, tokens: 680900, latencyMs: 411, successRate: 99.95 },
  ],
  models: [{ model: "gpt-4.1", requests: 77200 }, { model: "claude-sonnet-4", requests: 57100 }, { model: "gemini-2.5-pro", requests: 35000 }],
  recent: [],
};
