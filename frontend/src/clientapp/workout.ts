import { api, type PlanDay } from "./api";

export interface SetState { reps: string; weight: string; done: boolean }
export interface Active { dayIndex: number; startedAt: number; sets: SetState[][] }

export const ACTIVE_KEY = "fitdomek_active_workout";

const firstNumber = (s: string) => {
  const m = s.replace(",", ".").match(/\d+(\.\d+)?/);
  return m ? m[0] : "";
};

// New in-progress workout for a plan day, prefilled with the last logged reps/weights.
export async function buildActive(day: PlanDay, dayIndex: number): Promise<Active> {
  let last: Record<string, { reps: number; weight: number }[]> = {};
  try { last = await api.lastSets(); } catch { /* prefill is optional */ }
  return {
    dayIndex,
    startedAt: Date.now(),
    sets: day.exercises.map((e) =>
      Array.from({ length: e.sets }, (_, i) => {
        const hist = last[e.name];
        const prev = hist?.[i] ?? hist?.[hist.length - 1];
        return {
          reps: prev ? String(prev.reps) : firstNumber(e.reps),
          weight: prev && prev.weight ? String(prev.weight) : firstNumber(e.weight),
          done: false,
        };
      })
    ),
  };
}

export function loadActive(): Active | null {
  try {
    return JSON.parse(localStorage.getItem(ACTIVE_KEY) || "null");
  } catch {
    return null;
  }
}

export function storeActive(a: Active | null) {
  if (a) localStorage.setItem(ACTIVE_KEY, JSON.stringify(a));
  else localStorage.removeItem(ACTIVE_KEY);
}

// How the workout felt, rated 1–5 in the finish sheet.
export const FEELINGS = ["Bardzo ciężko", "Ciężko", "W sam raz", "Dobrze", "Świetnie"];
