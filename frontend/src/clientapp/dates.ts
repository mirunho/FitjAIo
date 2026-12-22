const pad = (n: number) => String(n).padStart(2, "0");

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISO(new Date());

export function shift(date: string, days: number): string {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function lastDays(to: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shift(to, i - (n - 1)));
}

const DOW = ["nd", "pn", "wt", "śr", "cz", "pt", "sb"];
const DOW_LONG = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
const MONTHS = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];

export const dowShort = (date: string) => DOW[new Date(date + "T12:00:00").getDay()];

export function human(date: string): string {
  const t = today();
  if (date === t) return "Dziś";
  if (date === shift(t, -1)) return "Wczoraj";
  if (date === shift(t, 1)) return "Jutro";
  const d = new Date(date + "T12:00:00");
  return `${DOW_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export const shortDate = (date: string) => {
  const d = new Date(date + "T12:00:00");
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const nowHM = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const fmtDuration = (sec: number) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Dobrej nocy";
  if (h < 12) return "Dzień dobry";
  if (h < 18) return "Cześć";
  return "Dobry wieczór";
}
