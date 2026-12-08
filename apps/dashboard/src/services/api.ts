/**
 * DEX Dashboard API client.
 * Calls the local backend API at http://127.0.0.1:41736 (proxied via Vite in dev).
 */

const BASE = "";

async function request(path: string, opts: RequestInit = {}): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...opts.headers };
  const token = opts.headers?.["x-csrf-token"] as string | undefined;
  if (token) headers["x-csrf-token"] = token;
  const res = await fetch(BASE + path, { ...opts, headers });
  return res;
}

export const api = {
  login: () => request("/api/auth/login", { method: "POST", body: JSON.stringify({}) }),
  logout: () => request("/api/auth/logout", { method: "POST" }),
  session: () => request("/api/auth/session"),
  health: () => request("/api/server/health"),
  tools: () => request("/api/tools"),
  integrations: () => request("/api/integrations"),
  processes: () => request("/api/processes"),
  projects: () => request("/api/projects"),
  approvals: () => request("/api/approvals/pending"),
  config: () => request("/api/config"),
  logs: () => request("/api/logs/recent")
};

export async function json<T>(res: Response): Promise<T> {
  const text = await res.text();
  return text ? JSON.parse(text) : ({} as T);
}
