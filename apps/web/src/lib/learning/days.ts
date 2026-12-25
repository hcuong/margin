// Days as students live them: a calendar day in their own time zone, starting
// at 4 a.m. like Anki, so late-night study counts for the day before. A day is
// a `YYYY-MM-DD` string; times are ms since epoch.

/** The local hour a new day starts. Classes may make this a setting. */
export const DAY_STARTS_AT = 4

const HOUR = 60 * 60 * 1000

const formats = new Map<string, Intl.DateTimeFormat>()

function formatFor(timeZone: string): Intl.DateTimeFormat {
  let format = formats.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    formats.set(timeZone, format)
  }
  return format
}

export function isTimeZone(value: string): boolean {
  if (!value) return false
  try {
    formatFor(value)
    return true
  } catch {
    return false
  }
}

/** The wall-clock time at `now` in `timeZone`, written as if it were UTC. */
function wallClock(now: number, timeZone: string): number {
  const parts: Record<string, number> = {}
  for (const { type, value } of formatFor(timeZone).formatToParts(now)) {
    if (type !== 'literal') parts[type] = Number(value)
  }
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  )
}

const dayOf = (utc: number) => new Date(utc).toISOString().slice(0, 10)

const utcOf = (day: string) => Date.parse(`${day}T00:00:00Z`)

export function addDays(day: string, days: number): string {
  return dayOf(utcOf(day) + days * 24 * HOUR)
}

/** The student's day at `now`: before 4 a.m. it is still yesterday. */
export function localDay(now: number, timeZone: string): string {
  const clock = wallClock(now, timeZone)
  const day = dayOf(clock)
  return new Date(clock).getUTCHours() < DAY_STARTS_AT ? addDays(day, -1) : day
}

/** The instant the student's next day starts (the next 4 a.m. local). */
export function startOfNextDay(now: number, timeZone: string): number {
  const target =
    utcOf(addDays(localDay(now, timeZone), 1)) + DAY_STARTS_AT * HOUR
  // Find the instant whose wall clock reads `target`: start from the offset
  // now, then correct once in case the offset changes (DST) in between.
  let guess = target - (wallClock(now, timeZone) - now)
  guess += target - wallClock(guess, timeZone)
  return guess
}

/**
 * Days in a row with study, ending today or yesterday (a streak isn't broken
 * until a whole day is missed).
 */
export function streak(days: Iterable<string>, today: string): number {
  const studied = new Set(days)
  let day = studied.has(today) ? today : addDays(today, -1)
  let count = 0
  while (studied.has(day)) {
    count++
    day = addDays(day, -1)
  }
  return count
}

export type CalendarDay = { day: string; studied: boolean; isToday: boolean }

/**
 * The last `count` weeks, oldest first, for the study calendar. Weeks run
 * Monday to Sunday; the last one ends today, without the days still to come.
 */
export function recentWeeks(
  days: Iterable<string>,
  today: string,
  count = 4,
): CalendarDay[][] {
  const studied = new Set(days)
  // getUTCDay() is 0 on Sunday; here Monday is 0.
  const weekday = (new Date(utcOf(today)).getUTCDay() + 6) % 7
  const monday = addDays(today, -weekday)
  return Array.from({ length: count }, (_, week) => {
    const start = addDays(monday, (week - count + 1) * 7)
    const length = week === count - 1 ? weekday + 1 : 7
    return Array.from({ length }, (__, i) => {
      const day = addDays(start, i)
      return { day, studied: studied.has(day), isToday: day === today }
    })
  })
}

/** The last `count` days, oldest first, ending today. */
export function lastDays(
  days: Iterable<string>,
  today: string,
  count = 7,
): CalendarDay[] {
  const studied = new Set(days)
  return Array.from({ length: count }, (_, i) => {
    const day = addDays(today, i - count + 1)
    return { day, studied: studied.has(day), isToday: day === today }
  })
}
