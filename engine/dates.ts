import type { Day } from "./types.ts";

const MS = 86_400_000;
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const ms = (day: Day) => Date.parse(`${day}T00:00:00Z`);

export const addDays = (day: Day, n: number): Day =>
  new Date(ms(day) + n * MS).toISOString().slice(0, 10);

/** Days from `a` to `b`. Negative when `b` is earlier. */
export const daysBetween = (a: Day, b: Day): number => Math.round((ms(b) - ms(a)) / MS);

export const isDay = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = ms(value);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
};

export const latest = (...days: Day[]): Day => days.reduce((a, b) => (a > b ? a : b));

const parts = (day: Day) => [Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))] as const;

/** "Dec 21" */
export const short = (day: Day): string => {
  const [m, d] = parts(day);
  return `${SHORT[m]} ${d}`;
};

/** "December 21" */
export const long = (day: Day): string => {
  const [m, d] = parts(day);
  return `${LONG[m]} ${d}`;
};

/** "today", "5 days", "3 weeks". Always rounds down, so it never overstates. */
export const span = (days: number): string => {
  if (days === 1) return "1 day";
  if (days < 14) return `${days} days`;
  return `${Math.floor(days / 7)} weeks`;
};

export const ago = (day: Day, today: Day): string => {
  const n = daysBetween(day, today);
  if (n <= 0) return "today";
  if (n === 1) return "yesterday";
  return `${span(n)} ago`;
};

/** The person's own calendar day, not UTC's. */
export const localToday = (now = new Date()): Day => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};
