import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithRouter } from '#/lib/testing/router'
import type { CardSummary, CourseSummary } from '#/lib/courses/browse'
import type { CardFields } from '#/components/cards/CardViews'
import { AdminLayout } from './AdminLayout'
import { CardPage } from './CardPage'
import { CardsPage } from './CardsPage'
import { CoursesPage } from './CoursesPage'
import { formatDay } from './format'

const course: CourseSummary = {
  id: '4000-1',
  title: '4000 Essential English Words',
  language: 'en',
  translation: 'vi',
  license: 'personal use',
  testOnly: true,
  format: 1,
  importedAt: Date.UTC(2026, 11, 15),
  cardCount: 3612,
  hiddenCount: 14,
}

const summary = (position: number, extra: Partial<CardSummary> = {}) => ({
  id: `g${position}`,
  position,
  word: `word${position}`,
  meaning: `meaning ${position}`,
  hidden: false,
  hasAudio: false,
  hasImage: false,
  ...extra,
})

describe('formatDay', () => {
  it('prints a short date', () => {
    expect(formatDay(Date.UTC(2026, 11, 15, 23))).toBe('15 Dec 2026')
  })
})

describe('AdminLayout', () => {
  it('shows who is signed in and signs out', async () => {
    const onSignOut = vi.fn()
    await renderWithRouter(
      <AdminLayout email="ada@example.com" onSignOut={onSignOut}>
        <p>inside</p>
      </AdminLayout>,
    )
    expect(screen.getByText('ada@example.com')).toBeTruthy()
    expect(screen.getByText('inside')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(onSignOut).toHaveBeenCalled()
  })
})

describe('CoursesPage', () => {
  it('lists courses with counts, badges and links', async () => {
    await renderWithRouter(<CoursesPage courses={[course]} />)
    const link = screen.getByRole('link', {
      name: '4000 Essential English Words',
    })
    expect(link.getAttribute('href')).toBe('/admin/courses/4000-1')
    expect(screen.getByText('en→vi')).toBeTruthy()
    expect(screen.getByText(/3,612 cards/)).toBeTruthy()
    expect(screen.getByText(/14 hidden/)).toBeTruthy()
    expect(screen.getByText('test only')).toBeTruthy()
    expect(screen.getByText(/personal use/)).toBeTruthy()
    expect(screen.getByText(/15 Dec 2026/)).toBeTruthy()
  })

  it('says how to import when there are no courses', async () => {
    await renderWithRouter(<CoursesPage courses={[]} />)
    expect(screen.getByText(/No courses yet/)).toBeTruthy()
    expect(screen.getByText('pnpm course:import')).toBeTruthy()
  })
})

describe('CardsPage', () => {
  const props = {
    course,
    cards: [summary(0, { hasAudio: true }), summary(1, { hidden: true })],
    total: 250,
    pageCount: 3,
    search: { page: 2 },
    onSearch: () => undefined,
    onShowHidden: () => undefined,
  }

  it('lists cards with numbers from 1 and links to each card', async () => {
    await renderWithRouter(<CardsPage {...props} />)
    const rows = screen.getAllByRole('row')
    expect(rows[1].textContent).toContain('1')
    expect(rows[1].textContent).toContain('word0')
    expect(
      screen.getByRole('link', { name: 'word0' }).getAttribute('href'),
    ).toBe('/admin/courses/4000-1/cards/g0')
    expect(screen.getByText('hidden')).toBeTruthy()
    expect(screen.getByLabelText('has audio')).toBeTruthy()
  })

  it('links to studying the course', async () => {
    await renderWithRouter(<CardsPage {...props} />)
    expect(
      screen.getByRole('link', { name: 'Study' }).getAttribute('href'),
    ).toBe('/study/4000-1')
  })

  it('pages back and forward, keeping the search', async () => {
    await renderWithRouter(
      <CardsPage {...props} search={{ q: 'w', page: 2, hidden: true }} />,
    )
    expect(screen.getByText('Page 2 of 3')).toBeTruthy()
    const prev = screen.getByRole('link', { name: '‹ Previous' })
    const next = screen.getByRole('link', { name: 'Next ›' })
    expect(prev.getAttribute('href')).toBe(
      '/admin/courses/4000-1?q=w&hidden=true',
    )
    expect(next.getAttribute('href')).toBe(
      '/admin/courses/4000-1?q=w&page=3&hidden=true',
    )
    // Card links keep "show hidden" so prev/next on the card page match.
    expect(
      screen.getByRole('link', { name: 'word0' }).getAttribute('href'),
    ).toBe('/admin/courses/4000-1/cards/g0?hidden=true')
  })

  it('has no previous link on page 1 and no next on the last', async () => {
    await renderWithRouter(
      <CardsPage {...props} search={{}} pageCount={1} total={2} />,
    )
    expect(screen.queryByRole('link', { name: '‹ Previous' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Next ›' })).toBeNull()
  })

  it('searches and toggles hidden cards', async () => {
    const onSearch = vi.fn()
    const onShowHidden = vi.fn()
    await renderWithRouter(
      <CardsPage {...props} onSearch={onSearch} onShowHidden={onShowHidden} />,
    )
    fireEvent.change(screen.getByLabelText('Search words'), {
      target: { value: 'afr' },
    })
    fireEvent.submit(screen.getByRole('search'))
    expect(onSearch).toHaveBeenCalledWith('afr')
    fireEvent.click(screen.getByLabelText('Show hidden'))
    expect(onShowHidden).toHaveBeenCalledWith(true)
  })

  it('says when nothing matches', async () => {
    await renderWithRouter(
      <CardsPage {...props} cards={[]} total={0} pageCount={0} />,
    )
    expect(screen.getByText('No cards match.')).toBeTruthy()
  })
})

describe('CardPage', () => {
  const card: CardFields & {
    id: string
    position: number
    hidden: boolean
  } = {
    id: 'g11',
    position: 11,
    hidden: true,
    word: 'afraid',
    meaning: 'When someone is afraid, they feel fear.',
    example: 'She was afraid.',
    exampleWord: 'afraid',
    meaningWord: 'afraid',
    translation: 'sợ',
    ipa: null,
    wordAudio: null,
    exampleAudio: null,
    image: null,
  }

  it('shows the three views, where the card sits, and neighbours', async () => {
    await renderWithRouter(
      <CardPage
        course={course}
        card={card}
        prevId="g10"
        nextId={null}
        search={{}}
      />,
    )
    expect(screen.getByRole('region', { name: 'Open card' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Cloze front' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Cloze back' })).toBeTruthy()
    expect(screen.getByText(/#12/)).toBeTruthy()
    expect(screen.getByText('hidden')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: '‹ Previous' }).getAttribute('href'),
    ).toBe('/admin/courses/4000-1/cards/g10')
    expect(screen.queryByRole('link', { name: 'Next ›' })).toBeNull()
    expect(
      screen
        .getByRole('link', { name: /4000 Essential English Words/ })
        .getAttribute('href'),
    ).toBe('/admin/courses/4000-1')
  })
})
