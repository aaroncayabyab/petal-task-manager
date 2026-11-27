export type TimeOfDay = "morning" | "afternoon" | "evening" | "night"

export function timeOfDay(d = new Date()): TimeOfDay {
  const h = d.getHours()
  if (h >= 5 && h < 12) return "morning"
  if (h >= 12 && h < 17) return "afternoon"
  if (h >= 17 && h < 21) return "evening"
  return "night"
}

export const GREETING: Record<TimeOfDay, string> = {
  morning: "Good morning",
  afternoon: "Good afternoon",
  evening: "Good evening",
  night: "Good night",
}

/** YYYY-MM-DD in the user's local zone (the backend's `date`). */
export function localISODate(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Parse a YYYY-MM-DD as a local date (new Date("2026-11-26") would be UTC midnight). */
export function parseISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number)
  return new Date(y, m - 1, d)
}

type DateStrings = {
  today: string
  tomorrow: string
  yesterday: string
  overdue: (date: string) => string
}

export function dueLabel(
  due: string,
  t: DateStrings,
  locale: string,
  today = localISODate()
): { text: string; tone: "late" | "today" | "soon" } {
  if (due < today)
    return { text: t.overdue(shortDate(due, locale)), tone: "late" }
  if (due === today) return { text: t.today, tone: "today" }
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  if (due === localISODate(tomorrow)) return { text: t.tomorrow, tone: "soon" }
  return { text: shortDate(due, locale), tone: "soon" }
}

export function shortDate(iso: string, locale: string): string {
  return parseISODate(iso).toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
  })
}

export function longToday(d: Date, locale: string): string {
  return d.toLocaleDateString(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
  })
}

export function relativeDay(
  timestamp: string,
  t: DateStrings,
  locale: string
): string {
  const d = new Date(timestamp)
  const y = new Date()
  y.setDate(y.getDate() - 1)
  const key = localISODate(d)
  if (key === localISODate()) return t.today
  if (key === localISODate(y)) return t.yesterday
  return d.toLocaleDateString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  })
}
