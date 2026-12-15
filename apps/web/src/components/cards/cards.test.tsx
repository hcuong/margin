import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { ClozeBack, ClozeFront, OpenCard } from './CardViews'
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
  exampleAudio: null,
  image: null,
}

describe('OpenCard', () => {
  it('shows everything about the word', () => {
    const { container } = render(<OpenCard card={full} translationLang="vi" />)
    expect(screen.getByRole('heading', { name: 'afraid' })).toBeTruthy()
    expect(screen.getByText('/əˈfreɪd/')).toBeTruthy()
    expect(screen.getByText('sợ hãi').getAttribute('lang')).toBe('vi')
    expect(screen.getByRole('button', { name: 'Play the word' })).toBeTruthy()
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
    const { container } = render(<OpenCard card={minimal} />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('To reach a place.')).toBeTruthy()
  })
})

describe('ClozeFront', () => {
  it('never shows the answer', () => {
    const { container } = render(<ClozeFront card={full} />)
    expect(container.textContent).not.toMatch(/afraid/i)
    expect(container.textContent).toContain('When someone is')
    expect(container.textContent).toContain('of the dark.')
    expect(screen.getAllByLabelText('blank')).toHaveLength(2)
  })

  it('gives the first letter and a disabled answer box', () => {
    render(<ClozeFront card={minimal} />)
    expect(screen.getByText('a…')).toBeTruthy()
    const box = screen.getByLabelText<HTMLInputElement>('Your answer')
    expect(box.disabled).toBe(true)
  })

  it('has no audio or image', () => {
    const { container } = render(<ClozeFront card={full} />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
  })

  it('shows the meaning whole when it does not contain the word', () => {
    render(<ClozeFront card={minimal} />)
    expect(screen.getByText('To reach a place.')).toBeTruthy()
    expect(screen.getAllByLabelText('blank')).toHaveLength(1)
  })
})

describe('ClozeBack', () => {
  it('shows the answer in the example, with audio and image', () => {
    const { container } = render(<ClozeBack card={full} />)
    expect(screen.getByRole('heading', { name: 'afraid' })).toBeTruthy()
    expect(container.querySelector('mark')?.textContent).toBe('afraid')
    expect(screen.getAllByRole('button')).toHaveLength(2)
    expect(container.querySelector('img')).toBeTruthy()
  })

  it('marks the form used in the example', () => {
    const { container } = render(<ClozeBack card={minimal} />)
    expect(container.querySelector('mark')?.textContent).toBe('arrived')
  })
})

describe('audio', () => {
  it('plays the media file when pressed', () => {
    const played: string[] = []
    const original = window.Audio
    window.Audio = class {
      constructor(public src: string) {}
      play() {
        played.push(this.src)
        return Promise.resolve()
      }
    } as unknown as typeof window.Audio
    try {
      render(<OpenCard card={full} />)
      fireEvent.click(screen.getByRole('button', { name: 'Play the word' }))
      expect(played).toEqual([`/media/${full.wordAudio}`])
    } finally {
      window.Audio = original
    }
  })
})
