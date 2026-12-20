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

export type WeekendMonthsMap = Record<string, number[]>;
export type WeekendWeeksMap = Record<string, number[]>;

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

export function getWeekStartIso(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate).trim());
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const dow = dt.getUTCDay(); // 0=Sun..6=Sat
  const sunday = new Date(dt.getTime() - dow * 86400000);
  return sunday.toISOString().slice(0, 10);
}

export function getWeekEndIso(weekStartIso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(weekStartIso);
  if (!match) return weekStartIso;
  const start = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const sat = new Date(start.getTime() + 6 * 86400000);
  return sat.toISOString().slice(0, 10);
}

export function formatWeekRangeLabel(anyIsoInWeek: string): string {
  const startIso = getWeekStartIso(anyIsoInWeek);
  const endIso = getWeekEndIso(startIso);
  const fmt = (iso: string, includeYear: boolean) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return iso;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      ...(includeYear ? { year: "numeric" } : {}),
      timeZone: "UTC",
    });
  };
  return `${fmt(startIso, false)} – ${fmt(endIso, true)}`;
}

export function formatMonthLabel(monthIso: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(String(monthIso).trim());
  if (!m) return monthIso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return d.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function normalizeWeekendMonths(input: unknown): WeekendMonthsMap {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const result: WeekendMonthsMap = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    const key = String(k || "").trim().slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(key) || !Array.isArray(v)) continue;
    const rawUnique = Array.from(
      new Set(v.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))
    ).sort((a, b) => a - b);
    if (rawUnique.length < 7) {
      result[key] = rawUnique;
    }
  }
  return result;
}

export function normalizeWeekendWeeks(input: unknown): WeekendWeeksMap {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const result: WeekendWeeksMap = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    const clean = String(k || "").trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean) || !Array.isArray(v)) continue;
    const weekStart = getWeekStartIso(clean);
    const rawUnique = Array.from(
      new Set(v.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))
    ).sort((a, b) => a - b);
    if (rawUnique.length < 7) {
      result[weekStart] = rawUnique;
    }
  }
  return result;
}

export function getWeekdayName(dayIndex: number, short = false): string {
  const found = WEEKDAY_OPTIONS.find((d) => d.day === dayIndex);
  if (!found) return "";
  return short ? found.short : found.label;
}

export function formatWeekendDayList(days: number[]): string {
  if (!days || days.length === 0) return "No Weekends";
  return days.map((d) => getWeekdayName(d, true)).join(", ");
}

export function formatWeekendSummary(
  weekendDays: number[],
  weekendDates: string[] = [],
  weekendMonths: WeekendMonthsMap = {},
  weekendWeeks: WeekendWeeksMap = {}
): string {
  const base = formatWeekendDayList(weekendDays);
  const extras: string[] = [];
  const monthCount = Object.keys(weekendMonths || {}).length;
  const weekCount = Object.keys(weekendWeeks || {}).length;
  if (monthCount > 0) extras.push(`${monthCount} mo`);
  if (weekCount > 0) extras.push(`${weekCount} wk`);
  if (weekendDates.length > 0) extras.push(`${weekendDates.length} date${weekendDates.length > 1 ? "s" : ""}`);
  return extras.length > 0 ? `${base} + ${extras.join(", ")}` : base;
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

export function getEffectiveWeekendDaysForDate(
  isoDate: string,
  weekendDays: number[],
  weekendMonths: WeekendMonthsMap = {},
  weekendWeeks: WeekendWeeksMap = {}
): { days: number[]; source: "WEEK" | "MONTH" | "GLOBAL" } {
  const cleanIso = String(isoDate || "").trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleanIso)) {
    const weekStart = getWeekStartIso(cleanIso);
    if (weekendWeeks && Object.prototype.hasOwnProperty.call(weekendWeeks, weekStart)) {
      return { days: weekendWeeks[weekStart] || [], source: "WEEK" };
    }
    const monthKey = cleanIso.slice(0, 7);
    if (weekendMonths && Object.prototype.hasOwnProperty.call(weekendMonths, monthKey)) {
      return { days: weekendMonths[monthKey] || [], source: "MONTH" };
    }
  }
  return { days: weekendDays || [], source: "GLOBAL" };
}

export function isWeekendIsoDate(
  isoDate: string,
  weekendDays: number[],
  weekendDates: string[] = [],
  weekendMonths: WeekendMonthsMap = {},
  weekendWeeks: WeekendWeeksMap = {}
): boolean {
  const cleanIso = String(isoDate || "").trim().slice(0, 10);
  if (!cleanIso) return false;
  if (weekendDates && weekendDates.includes(cleanIso)) return true;
  const { days } = getEffectiveWeekendDaysForDate(cleanIso, weekendDays, weekendMonths, weekendWeeks);
  if (!days || days.length === 0) return false;
  const dow = getDayOfWeekFromIsoDate(cleanIso);
  return days.includes(dow);
}

export function getMostRecentWeekdayIso(
  startIso: string,
  weekendDays: number[],
  weekendDates: string[] = [],
  weekendMonths: WeekendMonthsMap = {},
  weekendWeeks: WeekendWeeksMap = {}
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(startIso).trim());
  if (!match) return startIso;
  let cursor = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  for (let i = 0; i < 45; i++) {
    const iso = cursor.toISOString().slice(0, 10);
    if (!isWeekendIsoDate(iso, weekendDays, weekendDates, weekendMonths, weekendWeeks)) {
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
  weekendDates: string[] = [],
  weekendMonths: WeekendMonthsMap = {},
  weekendWeeks: WeekendWeeksMap = {}
): { totalMonthWeekdays: number; elapsedWeekdays: number; activeWeekdayDates: string[] } {
  const match = /^(\d{4})-(\d{2})/.exec(String(monthIso).trim());
  if (!match) {
    return { totalMonthWeekdays: 0, elapsedWeekdays: 0, activeWeekdayDates: [] };
  }
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const limitIso = maxIsoDate || getLocalTodayIso();

  let totalMonthWeekdays = 0;
  let elapsedWeekdays = 0;
  const activeWeekdayDates: string[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dt = new Date(Date.UTC(year, monthIdx, day));
    const iso = dt.toISOString().slice(0, 10);
    if (!isWeekendIsoDate(iso, weekendDays, weekendDates, weekendMonths, weekendWeeks)) {
      totalMonthWeekdays += 1;
      if (iso <= limitIso) {
        elapsedWeekdays += 1;
        activeWeekdayDates.push(iso);
      }
    }
  }

  return { totalMonthWeekdays, elapsedWeekdays, activeWeekdayDates };
}
