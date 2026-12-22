import axios from "axios";

export type Muscle =
  | "abs" | "adductors" | "biceps" | "calves" | "chest" | "deltoids" | "forearm" | "gluteal"
  | "hamstring" | "lower-back" | "obliques" | "quadriceps" | "tibialis" | "trapezius" | "triceps" | "upper-back";

export const MUSCLE_LABELS: Record<Muscle, string> = {
  abs: "Brzuch",
  adductors: "Przywodziciele",
  biceps: "Biceps",
  calves: "Łydki",
  chest: "Klatka",
  deltoids: "Barki",
  forearm: "Przedramiona",
  gluteal: "Pośladki",
  hamstring: "Dwugłowe uda",
  "lower-back": "Dolny grzbiet",
  obliques: "Skośne brzucha",
  quadriceps: "Czworogłowe",
  tibialis: "Piszczelowe",
  trapezius: "Czworoboczny",
  triceps: "Triceps",
  "upper-back": "Plecy",
};

export interface PlanExercise {
  id?: number;
  name: string;
  primary: Muscle[];
  secondary: Muscle[];
  sets: number;
  reps: string;
  weight: string;
  rest_sec: number;
  notes: string;
}

export interface PlanDay {
  id?: number;
  name: string;
  focus: string;
  exercises: PlanExercise[];
}

export interface Me {
  name: string;
  email: string | null;
  has_login: boolean;
  is_demo: boolean;
  goals: string;
  targets: { water_ml: number; kcal: number; protein: number };
  plan: PlanDay[];
}

export interface Meal {
  id: number;
  time: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface DayData {
  date: string;
  water: { id: number; ml: number; created_at: string }[];
  meals: Meal[];
  workouts: { id: number; day_name: string; duration_sec: number; feeling: number }[];
  weight: number | null;
}

export interface Stats {
  from: string;
  to: string;
  muscles: Partial<Record<Muscle, number>>;
  workouts: { id: number; date: string; day_name: string; sets: number; volume: number; duration_sec: number; feeling: number }[];
  water: Record<string, number>;
  nutrition: Record<string, { kcal: number; protein: number; carbs: number; fat: number }>;
  weight: { date: string; kg: number }[];
  streak: number;
}

export interface LoggedSet {
  exercise_name: string;
  primary: Muscle[];
  secondary: Muscle[];
  set_index: number;
  reps: number;
  weight: number;
}

const TOKEN_KEY = "fitdomek_client_token";

// In the store app (Capacitor) the page runs from the phone, so API calls go to the
// live server named at build time. On the website they stay on the same origin.
export const NATIVE = import.meta.env.VITE_NATIVE === "1";
const API_BASE: string = import.meta.env.VITE_API_BASE ?? "";

// A client can paste her whole personal link or just the code from it.
export function tokenFromInput(input: string): string | null {
  const t = input.trim();
  if (!t) return null;
  const k = t.match(/[?&]k=([A-Za-z0-9_-]+)/);
  if (k) return k[1];
  return /^[A-Za-z0-9_-]{16,64}$/.test(t) ? t : null;
}

export function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function readToken(): string | null {
  if (NATIVE) return localStorage.getItem(TOKEN_KEY);
  // A fresh link (?k=...) wins over a stored token. The token stays in the address bar on
  // purpose: "Add to Home Screen" on iPhone saves the current URL, and the home-screen app
  // has separate storage, so without it the client would be logged out there.
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get("k");
  if (fromUrl) {
    localStorage.setItem(TOKEN_KEY, fromUrl);
    return fromUrl;
  }
  const stored = localStorage.getItem(TOKEN_KEY);
  if (stored) {
    params.set("k", stored);
    window.history.replaceState(null, "", `${window.location.pathname}?${params}`);
  }
  return stored;
}

export function installPwaMeta(token: string | null) {
  if (NATIVE) return;
  const add = (tag: string, attrs: Record<string, string>) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.head.appendChild(el);
  };
  add("link", { rel: "manifest", href: `/app.webmanifest${token ? `?k=${encodeURIComponent(token)}` : ""}` });
  add("link", { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" });
  add("meta", { name: "apple-mobile-web-app-capable", content: "yes" });
  add("meta", { name: "mobile-web-app-capable", content: "yes" });
  add("meta", { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" });
  add("meta", { name: "apple-mobile-web-app-title", content: "FitDomek" });
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#0b0910");
  document.querySelector('meta[name="viewport"]')?.setAttribute("content", "width=device-width, initial-scale=1, viewport-fit=cover");
}

// Without a personal link the app opens the studio's demo client (login comes later).
export async function demoLogin(): Promise<string> {
  const r = await axios.get<{ token: string }>(`${API_BASE}/api/demo`);
  localStorage.setItem(TOKEN_KEY, r.data.token);
  return r.data.token;
}

// E-mail and password login, set up by the client after she first opens her link.
export async function clientLogin(email: string, password: string): Promise<string> {
  const r = await axios.post<{ token: string }>(`${API_BASE}/api/client-auth/login`, { email, password });
  localStorage.setItem(TOKEN_KEY, r.data.token);
  return r.data.token;
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

const http = axios.create({ baseURL: API_BASE });
http.interceptors.request.use((cfg) => {
  const t = localStorage.getItem(TOKEN_KEY);
  if (t) cfg.headers.set("x-client-token", t);
  return cfg;
});

export const api = {
  me: () => http.get<Me>("/api/me").then((r) => r.data),
  day: (date: string) => http.get<DayData>(`/api/me/day?date=${date}`).then((r) => r.data),
  stats: (to: string, days: number) => http.get<Stats>(`/api/me/stats?to=${to}&days=${days}`).then((r) => r.data),
  lastSets: () => http.get<Record<string, { reps: number; weight: number }[]>>("/api/me/last-sets").then((r) => r.data),
  records: () => http.get<Record<string, number>>("/api/me/records").then((r) => r.data),
  saveWorkout: (body: { date: string; day_name: string; duration_sec: number; feeling: number; notes: string; sets: LoggedSet[] }) =>
    http.post("/api/me/workouts", body),
  addWater: (date: string, ml: number) => http.post<{ id: number }>("/api/me/water", { date, ml }),
  removeWater: (id: number) => http.delete(`/api/me/water/${id}`),
  addMeal: (body: Omit<Meal, "id"> & { date: string }) => http.post<{ id: number }>("/api/me/meals", body),
  removeMeal: (id: number) => http.delete(`/api/me/meals/${id}`),
  setWeight: (date: string, kg: number) => http.put("/api/me/weight", { date, kg }),
  setAccount: (email: string, password: string) => http.post<{ email: string }>("/api/me/account", { email, password }).then((r) => r.data),
};

export function errorMessage(err: unknown, fallback = "Coś poszło nie tak. Spróbuj ponownie."): string {
  return (axios.isAxiosError(err) && err.response?.data?.error) || fallback;
}

export const isUnauthorized = (err: unknown) => axios.isAxiosError(err) && err.response?.status === 401;
