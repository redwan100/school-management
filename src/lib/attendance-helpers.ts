export const WEEKDAY_OPTIONS = [
  { day: 0, short: "Sun", label: "Sunday" },
  { day: 1, short: "Mon", label: "Monday" },
  { day: 2, short: "Tue", label: "Tuesday" },
  { day: 3, short: "Wed", label: "Wednesday" },
  { day: 4, short: "Thu", label: "Thursday" },
  { day: 5, short: "Fri", label: "Friday" },
  { day: 6, short: "Sat", label: "Saturday" },
] as const;

export const DEFAULT_WEEKEND_DAYS: number[] = [5, 6]; // Friday & Saturday

export function normalizeWeekendDays(input: unknown, fallback = DEFAULT_WEEKEND_DAYS): number[] {
  if (!Array.isArray(input)) return [...fallback];
  const unique = Array.from(
    new Set(
      input
        .map((v) => Number(v))
        .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
    )
  ).sort((a, b) => a - b);

  // Never allow all 7 days to be marked as weekend (at least 1 weekday required)
  if (unique.length >= 7) {
    return [...fallback];
  }
  return unique;
}

export function normalizeWeekendDates(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const valid = input
    .map((v) => String(v || "").trim().slice(0, 10))
    .filter((iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso));
  return Array.from(new Set(valid)).sort();
}

export function getIsoDateFromDbDate(dateValue: Date | string): string {
  if (dateValue instanceof Date) {
    return dateValue.toISOString().slice(0, 10);
  }
  return String(dateValue).slice(0, 10);
}

export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDayOfWeekFromIsoDate(isoDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate).trim());
  if (!match) return new Date(isoDate).getUTCDay();
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(Date.UTC(year, monthIdx, day)).getUTCDay();
}

export function getWeekdayName(dayIndex: number, short = false): string {
  const found = WEEKDAY_OPTIONS.find((d) => d.day === dayIndex);
  if (!found) return "";
  return short ? found.short : found.label;
}

export function formatWeekendSummary(weekendDays: number[], weekendDates: string[] = []): string {
  const weekly =
    !weekendDays || weekendDays.length === 0
      ? "None"
      : weekendDays.map((d) => getWeekdayName(d, true)).join(", ");
  if (weekendDates.length > 0) {
    return `${weekly} + ${weekendDates.length} date${weekendDates.length > 1 ? "s" : ""}`;
  }
  return weekly === "None" ? "No Weekends" : weekly;
}

export function formatSpecificDateLabel(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const shortDay = getWeekdayName(dt.getUTCDay(), true);
  const formatted = dt.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${formatted} (${shortDay})`;
}

export function isWeekendIsoDate(
  isoDate: string,
  weekendDays: number[],
  weekendDates: string[] = []
): boolean {
  const cleanIso = String(isoDate || "").trim().slice(0, 10);
  if (!cleanIso) return false;
  if (weekendDates && weekendDates.includes(cleanIso)) return true;
  if (!weekendDays || weekendDays.length === 0) return false;
  const dow = getDayOfWeekFromIsoDate(cleanIso);
  return weekendDays.includes(dow);
}

export function getMostRecentWeekdayIso(
  startIso: string,
  weekendDays: number[],
  weekendDates: string[] = []
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(startIso).trim());
  if (!match) return startIso;
  let cursor = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  for (let i = 0; i < 31; i++) {
    const iso = cursor.toISOString().slice(0, 10);
    if (!weekendDays.includes(cursor.getUTCDay()) && !weekendDates.includes(iso)) {
      return iso;
    }
    cursor = new Date(cursor.getTime() - 86400000);
  }
  return startIso;
}

export function countWeekdaysInMonth(
  monthIso: string, // YYYY-MM
  weekendDays: number[],
  maxIsoDate?: string,
  weekendDates: string[] = []
): { totalMonthWeekdays: number; elapsedWeekdays: number; activeWeekdayDates: string[] } {
  const match = /^(\d{4})-(\d{2})/.exec(String(monthIso).trim());
  if (!match) {
    return { totalMonthWeekdays: 0, elapsedWeekdays: 0, activeWeekdayDates: [] };
  }
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const limitIso = maxIsoDate || getLocalTodayIso();
  const specificSet = new Set(weekendDates);

  let totalMonthWeekdays = 0;
  let elapsedWeekdays = 0;
  const activeWeekdayDates: string[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dt = new Date(Date.UTC(year, monthIdx, day));
    const dow = dt.getUTCDay();
    const iso = dt.toISOString().slice(0, 10);
    if (!weekendDays.includes(dow) && !specificSet.has(iso)) {
      totalMonthWeekdays += 1;
      if (iso <= limitIso) {
        elapsedWeekdays += 1;
        activeWeekdayDates.push(iso);
      }
    }
  }

  return { totalMonthWeekdays, elapsedWeekdays, activeWeekdayDates };
}
