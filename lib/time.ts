/** All tid räknas i svensk tid, oavsett vilken tidszon servern står i. */
export const TIME_ZONE = "Europe/Stockholm";

export const WEEKDAYS = ["Måndag", "Tisdag", "Onsdag", "Torsdag", "Fredag", "Lördag", "Söndag"];

export type Now = { date: string; hour: number };

export function nowInSweden(): Now {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

export function isIsoDate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const toDate = (s: string) => new Date(`${s}T00:00:00Z`);
const fromDate = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(date: string, days: number): string {
  const d = toDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromDate(d);
}

/** 1 = måndag … 7 = söndag */
export function isoWeekday(date: string): number {
  return ((toDate(date).getUTCDay() + 6) % 7) + 1;
}

export function mondayOf(date: string): string {
  return addDays(date, 1 - isoWeekday(date));
}

export function isoWeek(date: string): number {
  const d = toDate(date);
  d.setUTCDate(d.getUTCDate() + 4 - isoWeekday(date)); // torsdagen i samma vecka
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / 86400000 + 1) / 7);
}

export function shortDate(date: string): string {
  return new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short", timeZone: "UTC" })
    .format(toDate(date))
    .replace(".", "");
}

export const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;
export const slotLabel = (h: number) => `${hourLabel(h)}–${hourLabel(h + 1)}`;
