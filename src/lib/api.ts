/* -------------------------------------------------------------------------- */
/*  Tiny typed client for the Express backend (see /server).                  */
/*                                                                            */
/*  In development Vite proxies "/api" to http://localhost:5000, so BASE is   */
/*  empty. In production set VITE_API_URL to your deployed API's address.     */
/* -------------------------------------------------------------------------- */

const BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? "").replace(/\/+$/, "");
const TOKEN_KEY = "asa-token";

export const getToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
export const setToken = (t: string | null) => {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
};

export class ApiError extends Error {
  status: number;
  /** true when the server could not be reached at all */
  network: boolean;
  constructor(message: string, status = 0, network = false) {
    super(message);
    this.status = status;
    this.network = network;
  }
}

interface ReqOpts {
  method?: string;
  body?: unknown;
  form?: FormData;
  /** don't attach the token / don't treat 401 as "session expired" */
  anonymous?: boolean;
}

async function request<T>(path: string, { method = "GET", body, form, anonymous }: ReqOpts = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = anonymous ? null : getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload: BodyInit | undefined;
  if (form) payload = form;
  else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(BASE + path, { method, headers, body: payload });
  } catch {
    throw new ApiError("Cannot reach the server. Make sure the backend is running (see README: npm run dev in /server).", 0, true);
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  if (!res.ok) {
    const msg = (data as { error?: string } | null)?.error ?? `Request failed (${res.status}).`;
    if (res.status === 401 && token && !anonymous) window.dispatchEvent(new Event("asa-unauthorized"));
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

/* ------------------------------- types ---------------------------------- */

export interface ServerUser {
  id: number;
  name: string;
  email: string;
  college: string;
  joinedAt: string;
}
export interface DocSummary {
  id: number;
  name: string;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
}
export interface ServerProgress {
  stats: {
    docsStudied: number;
    cardsReviewed: number;
    cardsMastered: number;
    quizzesTaken: number;
    quizScoreSum: number;
    bestQuizScore: number;
    recentQuizScores: number[];
    focusSessions: number;
    focusMinutes: number;
  };
  activity: Record<string, number>;
  prefs: { ttsRate: number };
}

/* ------------------------------- endpoints ------------------------------ */

const post = <T>(path: string, body: unknown) => request<T>(path, { method: "POST", body });

export const api = {
  health: () => request<{ ok: boolean; ai: { enabled: boolean; model: string | null } }>("/api/health", { anonymous: true }),

  register: (b: { name: string; email: string; password: string; college?: string }) =>
    request<{ token: string; user: ServerUser }>("/api/auth/register", { method: "POST", body: b, anonymous: true }),
  login: (b: { email: string; password: string }) =>
    request<{ token: string; user: ServerUser }>("/api/auth/login", { method: "POST", body: b, anonymous: true }),
  me: () => request<{ user: ServerUser }>("/api/auth/me"),
  updateProfile: (b: { name?: string; college?: string }) => request<{ user: ServerUser }>("/api/auth/me", { method: "PATCH", body: b }),

  listDocs: () => request<{ documents: DocSummary[] }>("/api/documents"),
  getDoc: (id: number) => request<{ document: DocSummary & { text: string } }>(`/api/documents/${id}`),
  saveDoc: (name: string, text: string) => post<{ document: DocSummary }>("/api/documents", { name, text }),
  deleteDoc: (id: number) => request<{ ok: boolean }>(`/api/documents/${id}`, { method: "DELETE" }),
  extract: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ name: string; text: string; words: number; truncated: boolean }>("/api/documents/extract", { method: "POST", form });
  },

  getProgress: () => request<{ progress: (ServerProgress & { updatedAt: string }) | null }>("/api/progress"),
  putProgress: (p: ServerProgress) => request<{ ok: boolean }>("/api/progress", { method: "PUT", body: p }),

  ai: {
    summary: (text: string, mode: string) => post<{ result: string }>("/api/ai/summary", { text, mode }),
    flashcards: (text: string) => post<{ cards: { id: number; front: string; back: string; source: string }[] }>("/api/ai/flashcards", { text }),
    quiz: (text: string) =>
      post<{ questions: { id: number; question: string; options: string[]; correctIndex: number; explanation: string }[] }>("/api/ai/quiz", { text }),
    examPrep: (text: string) =>
      post<{
        prep: { topics: { term: string; weight: number; context: string }[]; questions: { question: string; answer: string }[]; checklist: string[] };
      }>("/api/ai/examprep", { text }),
    notes: (raw: string, title?: string) =>
      post<{ notes: { title: string; sections: { heading: string; bullets: string[] }[] } }>("/api/ai/notes", { raw, title }),
    chat: (text: string, question: string, history?: { role: "user" | "assistant"; content: string }[]) =>
      post<{ answer: string }>("/api/ai/chat", { text, question, history }),
  },
};
