import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { StudyStats } from './StudyStats'

// A Friday.
const today = {
  day: '2026-12-25',
  studiedDays: ['2026-11-01', '2026-12-21', '2026-12-22'],
  cardsToday: 0,
  streak: 4,
  due: 12,
  fresh: 20,
}

describe('StudyStats', () => {
  const numbers = () =>
    screen
      .getAllByRole('definition')
      .map((dd) => `${dd.textContent} ${dd.previousSibling?.textContent}`)

  it('shows only due and new until the first saved answer', () => {
    render(
      <StudyStats today={{ ...today, streak: 0, due: 0, studiedDays: [] }} />,
    )
    expect(numbers()).toEqual(['0 due', '20 new'])
    expect(screen.queryByText('Last 4 weeks')).toBeNull()
    expect(screen.queryByRole('table')).toBeNull()
  })
  it('shows the streak, the counts and the days studied', () => {
    render(<StudyStats today={today} />)
    expect(numbers()).toEqual(['4 day streak', '12 due', '20 new'])
    expect(screen.getByText('Last 4 weeks')).toBeTruthy()
    expect(screen.getByText(/2 days studied/)).toBeTruthy()
    expect(screen.queryByText(/cards? today$/)).toBeNull()
  })
  it('leaves out a broken streak but keeps the calendar', () => {
    render(<StudyStats today={{ ...today, streak: 0 }} />)
    expect(numbers()).toEqual(['12 due', '20 new'])
    expect(screen.getByRole('table')).toBeTruthy()
  })
  it('names every day for screen readers', () => {
    render(<StudyStats today={today} />)
    const table = within(screen.getByRole('table'))
    expect(table.getByText('Monday 21 December, studied')).toBeTruthy()
    expect(table.getByText('Wednesday 23 December, not studied')).toBeTruthy()
    expect(
      table.getByText('Today, Friday 25 December, not studied yet'),
    ).toBeTruthy()
    expect(table.queryByText(/26 December/)).toBeNull()
  })
  it('counts today’s cards once there are some', () => {
    const studiedDays = [...today.studiedDays, today.day]
    const { rerender } = render(
      <StudyStats today={{ ...today, studiedDays, cardsToday: 32 }} />,
    )
    expect(screen.getByText('32 cards today')).toBeTruthy()
    expect(screen.getByText('Today, Friday 25 December, studied')).toBeTruthy()
    rerender(<StudyStats today={{ ...today, studiedDays, cardsToday: 1 }} />)
    expect(screen.getByText('1 card today')).toBeTruthy()
  })
})
