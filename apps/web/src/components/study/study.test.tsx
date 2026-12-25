import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { startSession } from '#/lib/learning/session'
import { fakeAudio } from '#/lib/testing/audio'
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
  newPerDay: 20,
  studiedDays: ['2026-12-12', '2026-12-13', '2026-12-14'],
  cardsToday: 0,
  started: 60,
  words: 600,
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
  meaningAudio: null,
  exampleAudio: null,
  image: null,
})

const cards = new Map([
  ['a', card('a', 'arrive')],
  ['b', card('b', 'decide')],
])

const saved = async () => undefined

describe('TodayPanel', () => {
  it('shows the course, its progress and Start', () => {
    const onStart = vi.fn()
    render(
      <TodayPanel
        course={course}
        today={today}
        starting={false}
        onStart={onStart}
        onNewPerDay={saved}
      />,
    )
    expect(
      screen.getByRole('heading', { name: '4000 Essential English Words' }),
    ).toBeTruthy()
    expect(screen.getByText('60 of 600 words started')).toBeTruthy()
    expect(screen.getByText('about 7 min')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Stats' })).toBeTruthy()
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
        onNewPerDay={saved}
      />,
    )
    expect(screen.getByText(/All done for today/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull()
    expect(screen.queryByText(/about/)).toBeNull()
    expect(screen.queryByText(/streak/)).toBeNull()
  })
  it('explains the 100-review sessions', () => {
    render(
      <TodayPanel
        course={course}
        today={{ ...today, due: 240 }}
        starting={false}
        onStart={() => undefined}
        onNewPerDay={saved}
      />,
    )
    expect(
      screen.getByText('Sessions take 100 reviews at a time.'),
    ).toBeTruthy()
  })
})

describe('new words a day', () => {
  const picker = () =>
    screen.getByRole('combobox', {
      name: 'New words a day',
    }) as unknown as HTMLSelectElement
  const start = () =>
    screen.getByRole<HTMLButtonElement>('button', { name: 'Start' })
  const choose = (count: number) =>
    fireEvent.change(picker(), { target: { value: String(count) } })
  function panel(
    onNewPerDay: (count: number) => Promise<void>,
    now: Today = today,
  ) {
    return (
      <TodayPanel
        course={course}
        today={now}
        starting={false}
        onStart={() => undefined}
        onNewPerDay={onNewPerDay}
      />
    )
  }

  it('shows the student’s number and the choices', () => {
    render(panel(saved))
    expect(picker().value).toBe('20')
    expect([...picker().options].map((o) => o.text)).toEqual([
      '5',
      '10',
      '15',
      '20',
      '30',
      '50',
    ])
  })
  it('saves a choice at once, and holds Start until it is saved', async () => {
    let finish = () => {}
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const { rerender } = render(panel(save))
    choose(30)
    expect(picker().value).toBe('30')
    expect(start().disabled).toBe(true)
    await waitFor(() => expect(save).toHaveBeenCalledWith(30))
    rerender(panel(save, { ...today, newPerDay: 30, fresh: 20 }))
    finish()
    await waitFor(() => expect(start().disabled).toBe(false))
    expect(picker().value).toBe('30')
  })
  it('goes back to the old number when saving fails', async () => {
    render(panel(() => Promise.reject(new Error('offline'))))
    choose(30)
    expect((await screen.findByRole('alert')).textContent).toBe(
      "Couldn't save. Try again.",
    )
    expect(picker().value).toBe('20')
    expect(start().disabled).toBe(false)
  })
  it('saves quick changes in order, ending on the last', async () => {
    const finish: (() => void)[] = []
    const save = vi.fn(
      (_count: number) =>
        new Promise<void>((resolve) => void finish.push(resolve)),
    )
    render(panel(save))
    choose(15)
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    choose(10)
    choose(5)
    finish[0]()
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(save.mock.calls).toEqual([[15], [5]])
    expect(picker().value).toBe('5')
    await act(async () => finish[1]())
  })
  it('keeps the focus when a higher number brings Start back', async () => {
    const done = { ...today, due: 0, fresh: 0, minutes: 0 }
    const { rerender } = render(panel(saved, done))
    picker().focus()
    choose(30)
    await act(async () => undefined)
    rerender(panel(saved, { ...today, newPerDay: 30 }))
    expect(start()).toBeTruthy()
    expect(document.activeElement).toBe(picker())
  })
  it('stays when the student is done for today', () => {
    render(panel(saved, { ...today, due: 0, fresh: 0, minutes: 0 }))
    expect(screen.getByText(/All done for today/)).toBeTruthy()
    expect(picker().value).toBe('20')
  })
})

const never = () => 1
const always = () => 0

let audio: ReturnType<typeof fakeAudio>
beforeEach(() => {
  audio = fakeAudio()
})
afterEach(() => {
  audio.restore()
})

function renderSession(
  session = startSession(['a'], [], never),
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
      onLeave={() => undefined}
      {...props}
    />,
  )
  return { onAnswer, onDone }
}

/** The counts above the buttons, `*` before the current card's kind. */
const left = () =>
  [...screen.getByRole('list', { name: 'Cards left' }).children].map(
    (item) => (item.getAttribute('aria-current') ? '*' : '') + item.textContent,
  )
const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }))
const typeAnswer = (text: string) => {
  fireEvent.change(screen.getByRole('textbox', { name: 'Your answer' }), {
    target: { value: text },
  })
  fireEvent.submit(screen.getByRole('textbox', { name: 'Your answer' }))
}

describe('StudySession', () => {
  it('shows the answer without typing, then takes Good', () => {
    const { onAnswer, onDone } = renderSession()
    press('Show answer')
    expect(screen.queryByRole('status')).toBeNull()
    // Nothing is saved until the student chooses.
    expect(onAnswer).not.toHaveBeenCalled()
    press('Good')
    expect(onAnswer).toHaveBeenCalledWith({
      cardId: 'a',
      grade: 'good',
      answer: null,
      quickCheck: false,
      durationMs: 500,
    })
    expect(onDone).toHaveBeenCalledWith(
      expect.objectContaining({
        queue: [],
        answers: [{ cardId: 'a', grade: 'good' }],
      }),
    )
  })
  it('says whether a typed answer was right, and leaves the choice', () => {
    const { onAnswer } = renderSession()
    typeAnswer('arive')
    expect(screen.getByRole('status').textContent).toContain(
      'Wrong. You typed arive. The answer is arrive.',
    )
    press('Good')
    expect(onAnswer).toHaveBeenCalledWith(
      expect.objectContaining({ grade: 'good', answer: 'arive' }),
    )
  })
  it('compares with the form the student was going for', () => {
    renderSession()
    typeAnswer('arived')
    expect(screen.getByRole('status').textContent).toContain(
      'The answer is arrived.',
    )
  })
  it('puts the cursor in the text box on every card', () => {
    const box = () => screen.getByRole('textbox', { name: 'Your answer' })
    renderSession(startSession(['a', 'b'], [], never))
    expect(document.activeElement).toBe(box())
    press('Show answer')
    press('Good')
    expect(document.activeElement).toBe(box())
  })
  it('starts each side at the top after scrolling', () => {
    const page = document.documentElement
    renderSession(startSession(['a', 'b'], [], never))
    page.scrollTop = 300
    press('Show answer')
    expect(page.scrollTop).toBe(0)
    page.scrollTop = 300
    press('Good')
    expect(page.scrollTop).toBe(0)
  })
  it('brings a card back on Again', () => {
    const { onAnswer, onDone } = renderSession(
      startSession(['a', 'b'], [], never),
    )
    typeAnswer('arrived')
    expect(screen.getByRole('status').textContent).toBe('✓ arrived')
    press('Again')
    expect(onAnswer).toHaveBeenCalledWith(
      expect.objectContaining({ cardId: 'a', grade: 'again' }),
    )
    expect(left()).toEqual(['0 new', '1 learning', '*1 review'])
    expect(onDone).not.toHaveBeenCalled()
  })
  it('does not save Again on the first look at a new word', () => {
    const { onAnswer } = renderSession(startSession([], ['a'], never))
    expect(left()).toEqual(['*1 new', '0 learning', '0 review'])
    press('Show answer')
    press('Again')
    expect(onAnswer).not.toHaveBeenCalled()
    expect(left()).toEqual(['0 new', '*1 learning', '0 review'])
    press('Show answer')
    press('Good')
    expect(onAnswer).toHaveBeenCalledTimes(1)
  })
  it('holds the card while saving fails', () => {
    const { onDone } = renderSession(undefined, { blocked: true })
    expect(screen.getByRole('alert').textContent).toMatch(/Couldn't save/)
    press('Show answer')
    for (const name of ['Again', 'Good']) {
      expect(
        screen.getByRole<HTMLButtonElement>('button', { name }).disabled,
      ).toBe(true)
    }
    fireEvent.keyDown(document.body, { key: '2' })
    expect(onDone).not.toHaveBeenCalled()
  })
})

describe('keys on the back', () => {
  const grades = (key: string, init = {}) => {
    const { onAnswer } = renderSession()
    fireEvent.keyDown(document.body, { key })
    expect(onAnswer).not.toHaveBeenCalled()
    press('Show answer')
    fireEvent.keyDown(document.body, { key, ...init })
    return onAnswer.mock.calls.map(([answered]) => answered.grade)
  }
  it('takes 1 as Again', () => {
    expect(grades('1')).toEqual(['again'])
  })
  it.each(['2', 'Enter', ' '])('takes "%s" as Good', (key) => {
    expect(grades(key)).toEqual(['good'])
  })
  it.each(['1', '2'])('keeps "%s" out of the next text box', (key) => {
    renderSession(startSession(['a', 'b'], [], never))
    press('Show answer')
    // False: the default action, typing the digit, was prevented.
    expect(fireEvent.keyDown(document.body, { key })).toBe(false)
  })
  it('ignores a key held down from the front', () => {
    expect(grades('Enter', { repeat: true })).toEqual([])
  })
  it('leaves browser shortcuts alone', () => {
    expect(grades('1', { metaKey: true })).toEqual([])
  })
  it('stops a held Enter from pressing the focused button', () => {
    renderSession()
    press('Show answer')
    const good = screen.getByRole('button', { name: 'Good' })
    expect(document.activeElement).toBe(good)
    // False: the default action, a click, was prevented.
    expect(fireEvent.keyDown(good, { key: 'Enter', repeat: true })).toBe(false)
  })
})

describe('sound', () => {
  const withAudio = new Map([
    [
      'a',
      {
        ...card('a', 'arrive'),
        wordAudio: 'w.mp3',
        meaningAudio: 'm.mp3',
        exampleAudio: 'e.mp3',
      },
    ],
  ])
  it('plays the word, the meaning and the example when the answer shows', () => {
    renderSession(undefined, { cards: withAudio })
    expect(audio.played).toEqual([])
    press('Show answer')
    expect(audio.played).toEqual(['/media/w.mp3'])
    audio.end()
    audio.end()
    expect(audio.played).toEqual([
      '/media/w.mp3',
      '/media/m.mp3',
      '/media/e.mp3',
    ])
  })
  it('stops when a button is pressed', () => {
    renderSession(undefined, { cards: withAudio })
    press('Show answer')
    press('Good')
    audio.end()
    expect(audio.played).toEqual(['/media/w.mp3'])
  })
})

describe('quick check', () => {
  const check = () => startSession(['a'], [], always)
  it('asks for typing, and the student still chooses', () => {
    const { onAnswer } = renderSession(check())
    expect(screen.getByText('Try typing this one')).toBeTruthy()
    typeAnswer('arive')
    expect(screen.getByRole('status').textContent).toContain(
      'Wrong. You typed arive. The answer is arrive.',
    )
    expect(onAnswer).not.toHaveBeenCalled()
    press('Good')
    expect(onAnswer).toHaveBeenCalledWith({
      cardId: 'a',
      grade: 'good',
      answer: 'arive',
      quickCheck: true,
      durationMs: 500,
    })
  })
  it('can be skipped, and is saved as asked but not typed', () => {
    const { onAnswer } = renderSession(check())
    press('Show answer')
    expect(screen.queryByRole('status')).toBeNull()
    press('Again')
    expect(onAnswer).toHaveBeenCalledWith(
      expect.objectContaining({
        grade: 'again',
        answer: null,
        quickCheck: true,
      }),
    )
    // It comes back as a normal card.
    expect(screen.queryByText('Try typing this one')).toBeNull()
  })
})

describe('SessionSummary', () => {
  it('lists the missed words and waits for saves', () => {
    const onBack = vi.fn()
    render(
      <SessionSummary
        summary={{ reviews: 2, remembered: 1, newWords: 1, missed: ['b'] }}
        cards={cards}
        saving
        onBack={onBack}
      />,
    )
    expect(screen.getByText('2 reviews · 1 new word')).toBeTruthy()
    expect(screen.getByText('1 of 2 remembered the first time')).toBeTruthy()
    expect(screen.getByText('decide')).toBeTruthy()
    expect(screen.getByText('Saving your answers…')).toBeTruthy()
    const back = screen.getByRole('button', { name: 'Back to Today' })
    expect((back as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('SessionSummary with only new words', () => {
  it('leaves out the review line', () => {
    render(
      <SessionSummary
        summary={{ reviews: 0, remembered: 0, newWords: 10, missed: [] }}
        cards={cards}
        saving={false}
        onBack={() => undefined}
      />,
    )
    expect(screen.getByText('10 new words')).toBeTruthy()
    expect(screen.queryByText(/remembered/)).toBeNull()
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
          random={never}
          onNewPerDay={saved}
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
    await act(async () => {
      press('Good')
    })
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'id1', cardId: 'a', answer: 'arrive' }),
    )
    expect(screen.getByText('1 of 1 remembered the first time')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Back to Today' }))
    expect(onFinished).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy()
  })
  /** Two cards, the first answered, then ✕. */
  async function leaveEarly(save: () => Promise<unknown>) {
    const onFinished = vi.fn()
    render(
      <StudyPage
        course={course}
        today={today}
        loadCards={async () => ({
          due: [card('a', 'arrive'), card('b', 'decide')],
          fresh: [],
        })}
        save={save}
        random={never}
        onNewPerDay={saved}
        onFinished={onFinished}
        layout={(page) => (
          <>
            <header>Margin</header>
            {page}
          </>
        )}
      />,
    )
    expect(screen.getByRole('banner')).toBeTruthy()
    await act(async () => press('Start'))
    expect(screen.queryByRole('banner')).toBeNull()
    press('Show answer')
    await act(async () => press('Good'))
    await act(async () => press('Back to Today'))
    expect(screen.getByRole('banner')).toBeTruthy()
    return onFinished
  }
  const startButton = () =>
    screen.getByRole<HTMLButtonElement>('button', { name: 'Start' })

  it('hides the header in a session, and ✕ goes back to Today', async () => {
    const save = vi.fn(async () => undefined)
    const onFinished = await leaveEarly(save)
    expect(save).toHaveBeenCalledTimes(1)
    expect(onFinished).toHaveBeenCalledTimes(1)
    expect(startButton().disabled).toBe(false)
  })
  it('holds Start after ✕ until the last answer is saved', async () => {
    let finish = () => {}
    const onFinished = await leaveEarly(
      () => new Promise<void>((resolve) => (finish = resolve)),
    )
    expect(screen.getByText('Saving your answers…')).toBeTruthy()
    expect(startButton().disabled).toBe(true)
    expect(onFinished).not.toHaveBeenCalled()
    await act(async () => finish())
    expect(screen.queryByText('Saving your answers…')).toBeNull()
    expect(startButton().disabled).toBe(false)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })
  it('says when the cards could not load', async () => {
    render(
      <StudyPage
        course={course}
        today={today}
        loadCards={() => Promise.reject(new Error('offline'))}
        save={async () => undefined}
        onNewPerDay={saved}
        onFinished={() => undefined}
      />,
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    })
    expect(screen.getByRole('alert').textContent).toMatch(/Couldn't load/)
  })
})
