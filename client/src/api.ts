import type { AppInput, Application, MatchResult } from "./types";

let token: string | null = localStorage.getItem("token");

export const setToken = (t: string | null) => {
  token = t;
  if (t) localStorage.setItem("token", t);
  else localStorage.removeItem("token");
};
export const hasToken = () => !!token;

async function req<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) {
    setToken(null);
    window.dispatchEvent(new Event("logout"));
  }
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data as T;
}

export const api = {
  register: (email: string, password: string) =>
    req<{ token: string; email: string }>("/auth/register", "POST", { email, password }),
  login: (email: string, password: string) =>
    req<{ token: string; email: string }>("/auth/login", "POST", { email, password }),
  getResume: () => req<{ resume: string }>("/resume"),
  saveResume: (resume: string) => req<{ resume: string }>("/resume", "PUT", { resume }),
  list: () => req<Application[]>("/applications"),
  create: (a: AppInput) => req<Application>("/applications", "POST", a),
  update: (id: number, a: AppInput) => req<Application>(`/applications/${id}`, "PUT", a),
  remove: (id: number) => req<void>(`/applications/${id}`, "DELETE"),
  match: (jobDescription: string) => req<MatchResult>("/match", "POST", { jobDescription }),
};
