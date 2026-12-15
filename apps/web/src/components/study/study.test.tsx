import { StrictMode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { startSession } from '#/lib/learning/session'
import type { StudyCard, StudyCourse, Today } from '#/lib/study/queries'
import { SessionSummary } from './SessionSummary'
import { StudyPage } from './StudyPage'
import { StudySession } from './StudySession'
import { TodayPanel } from './TodayPanel'

const course: StudyCourse = {
  id: 'c',
  title: '4000 Essential English Words',
  language: 'en',
  translation: 'vi',
}

const today: Today = {
  day: '2026-12-15',
  streak: 3,
  due: 12,
  fresh: 10,
  minutes: 7,
}

const card = (id: string, word: string): StudyCard => ({
  id,
  word,
  meaning: `To ${word} is to do something.`,
  example: `They ${word}s every day.`,
  exampleWord: `${word}s`,
  meaningWord: null,
  translation: null,
  ipa: null,
  wordAudio: null,
  exampleAudio: null,
  image: null,
})

const cards = new Map([
  ['a', card('a', 'arrive')],
  ['b', card('b', 'decide')],
])

describe('TodayPanel', () => {
  it('shows the streak, counts and Start', () => {
    const onStart = vi.fn()
    render(
      <TodayPanel
        course={course}
        today={today}
        starting={false}
        onStart={onStart}
      />,
    )
    expect(screen.getByText('3-day streak')).toBeTruthy()
    expect(screen.getByText('12 due · 10 new · about 7 min')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(onStart).toHaveBeenCalled()
  })
  it('says when there is nothing left', () => {
    render(
      <TodayPanel
        course={course}
        today={{ ...today, streak: 0, due: 0, fresh: 0, minutes: 0 }}
        starting={false}
        onStart={() => undefined}
      />,
    )
    expect(screen.getByText(/All done for today/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull()
    expect(screen.queryByText(/streak/)).toBeNull()
  })
  it('explains the 100-review sessions', () => {
    render(
      <TodayPanel
        course={course}
        today={{ ...today, due: 240 }}
        starting={false}
        onStart={() => undefined}
      />,
    )
    expect(
      screen.getByText('Sessions take 100 reviews at a time.'),
    ).toBeTruthy()
  })
})

function renderSession(
  session = startSession(['a'], []),
  props: Partial<Parameters<typeof StudySession>[0]> = {},
) {
  const onAnswer = vi.fn()
  const onDone = vi.fn()
  let time = 1000
  render(
    <StudySession
      initial={session}
      cards={cards}
      language="en"
      translationLang="vi"
      blocked={false}
      now={() => (time += 500)}
      onAnswer={onAnswer}
      onDone={onDone}
      {...props}
    />,
  )
  return { onAnswer, onDone }
}

const typeAnswer = (text: string) => {
  fireEvent.change(screen.getByRole('textbox', { name: 'Your answer' }), {
    target: { value: text },
  })
  fireEvent.submit(screen.getByRole('textbox', { name: 'Your answer' }))
}

describe('StudySession', () => {
  it('checks a right answer on Enter and moves on', () => {
    const { onAnswer, onDone } = renderSession()
    typeAnswer('arrived')
    expect(screen.getByRole('status').textContent).toBe('✓ Right')
    expect(onAnswer).toHaveBeenCalledWith({
      cardId: 'a',
      answer: 'arrived',
      durationMs: 500,
    })
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(onDone).toHaveBeenCalledWith(
      expect.objectContaining({
        queue: [],
        answers: [{ cardId: 'a', grade: 'good' }],
      }),
    )
  })
  it('does nothing on an empty Check', () => {
    const { onAnswer } = renderSession()
    typeAnswer('  ')
    expect(onAnswer).not.toHaveBeenCalled()
    expect(screen.queryByRole('status')).toBeNull()
  })
  it('shows a wrong answer and brings the card back', () => {
    const { onDone } = renderSession(startSession(['a', 'b'], []))
    typeAnswer('arive')
    expect(screen.getByRole('status').textContent).toBe('✗ You typed: arive')
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('2 left')).toBeTruthy()
    expect(onDone).not.toHaveBeenCalled()
  })
  it('counts Show answer as a miss', () => {
    const { onAnswer } = renderSession()
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }))
    expect(screen.getByRole('status').textContent).toBe('✗ Not this time')
    expect(onAnswer).toHaveBeenCalledWith(
      expect.objectContaining({ cardId: 'a', answer: null }),
    )
  })
  it('shows a new card open, then as a cloze', () => {
    renderSession(startSession([], ['a']))
    expect(screen.getByRole('region', { name: 'Open card' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('region', { name: 'Cloze front' })).toBeTruthy()
  })
  it('holds at the next card while saving fails', () => {
    renderSession(startSession(['a'], []), { blocked: true })
    expect(screen.getByRole('alert').textContent).toMatch(/Couldn't save/)
    typeAnswer('arrive')
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled,
    ).toBe(true)
  })
  it('plays the word once on the back', () => {
    const play = vi
      .spyOn(window.HTMLMediaElement.prototype, 'play')
      .mockResolvedValue()
    const withAudio = new Map([
      ['a', { ...card('a', 'arrive'), wordAudio: 'x.mp3' }],
    ])
    renderSession(startSession(['a'], []), { cards: withAudio })
    expect(play).not.toHaveBeenCalled()
    typeAnswer('arrive')
    expect(play).toHaveBeenCalledTimes(1)
    play.mockRestore()
  })
})

describe('SessionSummary', () => {
  it('lists the missed words and waits for saves', () => {
    const onBack = vi.fn()
    render(
      <SessionSummary
        summary={{ cards: 2, rightFirstTime: 1, missed: ['b'] }}
        cards={cards}
        saving
        onBack={onBack}
      />,
    )
    expect(screen.getByText('2 cards · 1 right the first time')).toBeTruthy()
    expect(screen.getByText('decide')).toBeTruthy()
    expect(screen.getByText('Saving your answers…')).toBeTruthy()
    const back = screen.getByRole('button', { name: 'Back to Today' })
    expect((back as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('StudyPage', () => {
  it('runs Today → session → summary and saves each answer', async () => {
    const save = vi.fn(async () => undefined)
    const onFinished = vi.fn()
    let n = 0
    // StrictMode mounts twice, as the dev server does.
    render(
      <StrictMode>
        <StudyPage
          course={course}
          today={today}
          loadCards={async () => ({ due: [card('a', 'arrive')], fresh: [] })}
          save={save}
          makeId={() => `id${++n}`}
          onFinished={onFinished}
        />
      </StrictMode>,
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    })
    await act(async () => {
      typeAnswer('arrive')
    })
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'id1', cardId: 'a', answer: 'arrive' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('1 card · 1 right the first time')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Back to Today' }))
    expect(onFinished).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy()
  })
  it('says when the cards could not load', async () => {
    render(
      <StudyPage
        course={course}
        today={today}
        loadCards={() => Promise.reject(new Error('offline'))}
        save={async () => undefined}
        onFinished={() => undefined}
      />,
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    })
    expect(screen.getByRole('alert').textContent).toMatch(/Couldn't load/)
  })
})
