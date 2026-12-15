/** 15 Dec 2026. In UTC so the server and the browser print the same day. */
export function formatDay(ms: number): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(ms)
}

export function formatCount(n: number): string {
  return new Intl.NumberFormat('en-US').format(n)
}

/** en→vi, or en when the course has no translation. */
export function languages(course: {
  language: string
  translation: string | null
}): string {
  return course.translation
    ? `${course.language}→${course.translation}`
    : course.language
}
