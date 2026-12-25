import { describe, expect, it } from 'vitest'
import {
  DAY_STARTS_AT,
  addDays,
  isTimeZone,
  lastDays,
  localDay,
  recentWeeks,
  startOfNextDay,
  streak,
} from './days'

const at = (iso: string) => new Date(iso).getTime()

describe('isTimeZone', () => {
  it('knows IANA names', () => {
    expect(isTimeZone('Asia/Ho_Chi_Minh')).toBe(true)
    expect(isTimeZone('UTC')).toBe(true)
    expect(isTimeZone('Mars/Base')).toBe(false)
    expect(isTimeZone('')).toBe(false)
  })
})

describe('localDay', () => {
  it('starts days at 4 a.m. local time', () => {
    expect(DAY_STARTS_AT).toBe(4)
    // 03:59 and 04:00 in Ho Chi Minh City (UTC+7).
    expect(localDay(at('2026-12-15T20:59:00Z'), 'Asia/Ho_Chi_Minh')).toBe(
      '2026-12-15',
    )
    expect(localDay(at('2026-12-15T21:00:00Z'), 'Asia/Ho_Chi_Minh')).toBe(
      '2026-12-16',
    )
  })
  it('depends on the time zone', () => {
    // 05:00 on the 16th in Kiritimati (UTC+14), 07:00 on the 15th in LA.
    const now = at('2026-12-15T15:00:00Z')
    expect(localDay(now, 'Pacific/Kiritimati')).toBe('2026-12-16')
    expect(localDay(now, 'America/Los_Angeles')).toBe('2026-12-15')
  })
  it('counts 4:30 a.m. on a DST morning as the new day', () => {
    // New York springs forward at 2 a.m. on 8 Mar 2026; 4:30 EDT = 08:30Z.
    expect(localDay(at('2026-03-08T08:30:00Z'), 'America/New_York')).toBe(
      '2026-03-08',
    )
    expect(localDay(at('2026-03-08T07:30:00Z'), 'America/New_York')).toBe(
      '2026-03-07',
    )
  })
  it('rolls back across months and years', () => {
    expect(localDay(at('2027-01-01T01:00:00Z'), 'UTC')).toBe('2026-12-31')
  })
})

describe('addDays', () => {
  it('moves across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('startOfNextDay', () => {
  it('is the next 4 a.m. local', () => {
    expect(startOfNextDay(at('2026-12-15T12:00:00Z'), 'UTC')).toBe(
      at('2026-12-16T04:00:00Z'),
    )
    expect(startOfNextDay(at('2026-12-15T02:00:00Z'), 'UTC')).toBe(
      at('2026-12-15T04:00:00Z'),
    )
    expect(startOfNextDay(at('2026-12-15T12:00:00Z'), 'Asia/Ho_Chi_Minh')).toBe(
      at('2026-12-15T21:00:00Z'),
    )
  })
  it('follows DST changes', () => {
    // 4 a.m. on 8 Mar 2026 in New York is EDT (UTC-4).
    expect(startOfNextDay(at('2026-03-07T20:00:00Z'), 'America/New_York')).toBe(
      at('2026-03-08T08:00:00Z'),
    )
    // 4 a.m. on 1 Nov 2026 is back on EST (UTC-5).
    expect(startOfNextDay(at('2026-10-31T20:00:00Z'), 'America/New_York')).toBe(
      at('2026-11-01T09:00:00Z'),
    )
  })
})

describe('streak', () => {
  it('counts days in a row up to today', () => {
    expect(
      streak(['2026-12-13', '2026-12-14', '2026-12-15'], '2026-12-15'),
    ).toBe(3)
  })
  it('still counts when the last day was yesterday', () => {
    expect(streak(['2026-12-13', '2026-12-14'], '2026-12-15')).toBe(2)
  })
  it('is broken by a missed day', () => {
    expect(streak(['2026-12-12', '2026-12-13'], '2026-12-15')).toBe(0)
    expect(
      streak(['2026-12-11', '2026-12-13', '2026-12-14'], '2026-12-15'),
    ).toBe(2)
  })
  it('ignores order and repeats', () => {
    expect(
      streak(['2026-12-15', '2026-12-14', '2026-12-15'], '2026-12-15'),
    ).toBe(2)
    expect(streak([], '2026-12-15')).toBe(0)
  })
})

describe('recentWeeks', () => {
  // 2026-12-25 is a Friday.
  const friday = '2026-12-25'

  it('gives 4 weeks from Monday, ending today', () => {
    const weeks = recentWeeks([], friday)
    expect(weeks.map((week) => week.length)).toEqual([7, 7, 7, 5])
    expect(weeks.map((week) => week[0].day)).toEqual([
      '2026-11-30',
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
    ])
    expect(weeks[3][4]).toEqual({
      day: friday,
      studied: false,
      isToday: true,
    })
    expect(weeks.flat().filter((d) => d.isToday)).toHaveLength(1)
  })
  it('marks the days studied, leaving out older ones', () => {
    const days = ['2026-11-29', '2026-11-30', '2026-12-23', friday]
    const studied = recentWeeks(days, friday)
      .flat()
      .filter((d) => d.studied)
    expect(studied.map((d) => d.day)).toEqual([
      '2026-11-30',
      '2026-12-23',
      friday,
    ])
  })
  it('starts a new week on Monday and fills it by Sunday', () => {
    const lengths = (today: string) =>
      recentWeeks([], today).map((week) => week.length)
    expect(lengths('2026-12-21')).toEqual([7, 7, 7, 1])
    expect(lengths('2026-12-27')).toEqual([7, 7, 7, 7])
  })
})

describe('lastDays', () => {
  it('gives the 7 days ending today, marking those studied', () => {
    const days = lastDays(
      ['2026-12-18', '2026-12-19', '2026-12-24'],
      '2026-12-25',
    )
    expect(days).toHaveLength(7)
    expect(days[0]).toEqual({
      day: '2026-12-19',
      studied: true,
      isToday: false,
    })
    expect(days[6]).toEqual({
      day: '2026-12-25',
      studied: false,
      isToday: true,
    })
    expect(days.filter((d) => d.studied).map((d) => d.day)).toEqual([
      '2026-12-19',
      '2026-12-24',
    ])
  })
})
