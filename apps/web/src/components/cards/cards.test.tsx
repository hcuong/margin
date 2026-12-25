import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { fakeAudio } from '#/lib/testing/audio'
import { ClozeBack, ClozeFront } from './CardViews'
import type { CardFields } from './CardViews'

const audio = (c: string) => `${c.repeat(64)}.mp3`

const full: CardFields = {
  word: 'afraid',
  meaning: 'When someone is afraid, they feel fear.',
  example: 'The girl was afraid of the dark.',
  exampleWord: 'afraid',
  meaningWord: 'afraid',
  translation: 'sợ hãi',
  ipa: '/əˈfreɪd/',
  wordAudio: audio('a'),
  meaningAudio: audio('d'),
  exampleAudio: audio('b'),
  image: `${'c'.repeat(64)}.jpg`,
}

const minimal: CardFields = {
  word: 'arrive',
  meaning: 'To reach a place.',
  example: 'We arrived at noon.',
  exampleWord: 'arrived',
  meaningWord: null,
  translation: null,
  ipa: null,
  wordAudio: null,
  meaningAudio: null,
  exampleAudio: null,
  image: null,
}

describe('ClozeFront', () => {
  it('never shows the answer', () => {
    const { container } = render(<ClozeFront card={full} />)
    expect(container.textContent).not.toMatch(/afraid/i)
    expect(container.textContent).toContain('When someone is')
    expect(container.textContent).toContain('of the dark.')
    expect(screen.getAllByLabelText('blank')).toHaveLength(2)
  })

  it('gives a hint for the word and a disabled answer box', () => {
    render(<ClozeFront card={minimal} />)
    expect(screen.getByLabelText('Hint').textContent).toBe(
      'a _ _ _ _ e'.replaceAll(' ', '\u00a0'),
    )
    const box = screen.getByLabelText<HTMLInputElement>('Your answer')
    expect(box.disabled).toBe(true)
  })

  it('says what kind of card it is', () => {
    render(<ClozeFront card={minimal} label="Quick check" />)
    expect(screen.getByText('Quick check')).toBeTruthy()
  })

  it('shows the picture but no audio', () => {
    const { container } = render(<ClozeFront card={full} />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(container.querySelector('img')).toBeTruthy()
  })

  it('shows the meaning whole when it does not contain the word', () => {
    render(<ClozeFront card={minimal} />)
    expect(screen.getByText('To reach a place.')).toBeTruthy()
    expect(screen.getAllByLabelText('blank')).toHaveLength(1)
  })
})

/** Whether the elements come in this order on the page. */
const inOrder = (...elements: (Element | null)[]) =>
  elements.every((element, i) => {
    const next = elements.at(i + 1)
    return (
      element !== null &&
      (i === elements.length - 1 ||
        Boolean(
          next &&
          element.compareDocumentPosition(next) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ))
    )
  })

describe('the order on a card', () => {
  it('starts with the text box, then the picture, translation and hint', () => {
    const { container } = render(<ClozeFront card={full} />)
    expect(
      inOrder(
        screen.getByLabelText('Your answer'),
        container.querySelector('img'),
        screen.getByText('sợ hãi'),
        screen.getByLabelText('Hint'),
        screen.getByText(/When someone is/),
        screen.getByText(/of the dark/),
      ),
    ).toBe(true)
  })
  it('starts with the word on the back, then the result', () => {
    const { container } = render(
      <ClozeBack card={full} result={<p>the result</p>} />,
    )
    expect(
      inOrder(
        screen.getByRole('heading', { name: 'afraid' }),
        screen.getByText('the result'),
        container.querySelector('img'),
        screen.getByText('sợ hãi'),
        screen.getByText(/When someone is/),
        screen.getByText(/of the dark/),
      ),
    ).toBe(true)
  })
})

describe('ClozeBack', () => {
  it('shows everything about the word', () => {
    const { container } = render(<ClozeBack card={full} translationLang="vi" />)
    expect(screen.getByRole('heading', { name: 'afraid' })).toBeTruthy()
    expect(screen.getByText('/əˈfreɪd/')).toBeTruthy()
    expect(screen.getByText('sợ hãi').getAttribute('lang')).toBe('vi')
    expect(screen.getByRole('button', { name: 'Play the word' })).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Play the meaning' }),
    ).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Play the example' }),
    ).toBeTruthy()
    expect(container.querySelector('img')?.getAttribute('src')).toBe(
      `/media/${full.image}`,
    )
    // The word is marked in the example.
    expect(container.querySelector('mark')?.textContent).toBe('afraid')
  })

  it('leaves out what a card does not have', () => {
    const { container } = render(<ClozeBack card={minimal} />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('To reach a place.')).toBeTruthy()
  })

  it('marks the form used in the example', () => {
    const { container } = render(<ClozeBack card={minimal} />)
    expect(container.querySelector('mark')?.textContent).toBe('arrived')
  })
})

describe('audio', () => {
  it('plays the media file when pressed', () => {
    const fake = fakeAudio()
    try {
      render(<ClozeBack card={full} />)
      fireEvent.click(screen.getByRole('button', { name: 'Play the word' }))
      expect(fake.played).toEqual([`/media/${full.wordAudio}`])
    } finally {
      fake.restore()
    }
  })
})
