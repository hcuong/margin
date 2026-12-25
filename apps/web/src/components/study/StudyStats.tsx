import { recentWeeks } from '#/lib/learning/days'
import type { CalendarDay } from '#/lib/learning/days'
import type { Today } from '#/lib/study/queries'

const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`

// A day is a plain date, so read it as UTC everywhere.
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})

function describeDay({ day, studied, isToday }: CalendarDay, weekday: number) {
  const date = `${WEEKDAYS[weekday]} ${dateFormat.format(Date.parse(day))}`
  if (isToday)
    return `Today, ${date}, ${studied ? 'studied' : 'not studied yet'}`
  return `${date}, ${studied ? 'studied' : 'not studied'}`
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-1 flex-col-reverse">
      <dt className="text-[0.9rem] text-ink-soft">{label}</dt>
      <dd className="text-2xl font-semibold">{value}</dd>
    </div>
  )
}

/** Today's numbers, and the last 4 weeks once there is something to show. */
export function StudyStats({
  today,
}: {
  today: Pick<
    Today,
    'day' | 'streak' | 'due' | 'fresh' | 'studiedDays' | 'cardsToday'
  >
}) {
  return (
    <section
      aria-labelledby="stats"
      className="flex flex-col items-center justify-center gap-4 rounded-lg border border-rule bg-sheet p-5 text-center"
    >
      <h2 id="stats" className="font-semibold">
        Stats
      </h2>
      <dl className="flex gap-4 self-stretch">
        {today.streak > 0 && <Stat value={today.streak} label="day streak" />}
        <Stat value={today.due} label="due" />
        <Stat value={today.fresh} label="new" />
      </dl>
      {today.cardsToday > 0 && <p>{count(today.cardsToday, 'card')} today</p>}
      {today.studiedDays.length > 0 && (
        <Calendar studiedDays={today.studiedDays} today={today.day} />
      )}
    </section>
  )
}

function Calendar({
  studiedDays,
  today,
}: {
  studiedDays: string[]
  today: string
}) {
  const weeks = recentWeeks(studiedDays, today)
  const studied = weeks.flat().filter((day) => day.studied).length
  return (
    <div className="flex flex-col items-center gap-3 self-stretch border-t border-rule pt-4">
      <p>
        <span>Last 4 weeks</span>
        <span className="text-ink-soft">
          {' '}
          · {count(studied, 'day')} studied
        </span>
      </p>
      <table className="-m-1.5 border-separate border-spacing-1.5">
        <thead>
          <tr>
            {WEEKDAYS.map((name) => (
              <th
                key={name}
                scope="col"
                className="text-[0.9rem] font-normal text-ink-soft"
              >
                <span aria-hidden>{name[0]}</span>
                <span className="sr-only">{name}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0].day}>
              {week.map((day, weekday) => (
                <td key={day.day} className="p-0">
                  <div
                    className={`size-6 rounded-sm ${day.studied ? 'bg-ink' : 'bg-rule'} ${day.isToday ? 'outline-2 outline-offset-2 outline-ink' : ''}`}
                  >
                    <span className="sr-only">{describeDay(day, weekday)}</span>
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
