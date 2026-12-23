/** Kalendertage als JJJJ-MM-TT in Ortszeit. Gerechnet wird in UTC, damit die Zeitumstellung nichts verschiebt. */
export function isoDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);

export function addDays(day: string, days: number): string {
  return new Date(utc(day) + days * 86_400_000).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** Montag der Woche, in der dieser Tag liegt. */
export function mondayOf(day: string): string {
  const weekday = new Date(utc(day)).getUTCDay();
  return addDays(day, weekday === 0 ? -6 : 1 - weekday);
}

export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function formatDay(day: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(utc(day)).toLocaleDateString("de-DE", { ...options, timeZone: "UTC" });
}
