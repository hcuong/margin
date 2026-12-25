import { describe, expect, it } from 'vitest'
import { englishForms, grade, normalizeAnswer } from './grade'

const card = (
  word: string,
  exampleWord = word,
  meaningWord: string | null = null,
) => ({
  word,
  exampleWord,
  meaningWord,
})

describe('normalizeAnswer', () => {
  it('ignores case, outer spaces, repeated spaces and curly quotes', () => {
    expect(normalizeAnswer('  Give   UP ')).toBe('give up')
    expect(normalizeAnswer('don’t')).toBe("don't")
  })
})

describe('englishForms', () => {
  it('adds -s, -ed and -ing', () => {
    expect(englishForms('walk')).toEqual(
      expect.arrayContaining(['walks', 'walked', 'walking']),
    )
  })
  it('adds -es after s, x, z, ch, sh and o', () => {
    for (const [word, form] of [
      ['pass', 'passes'],
      ['fix', 'fixes'],
      ['watch', 'watches'],
      ['wish', 'wishes'],
      ['go', 'goes'],
    ]) {
      expect(englishForms(word)).toContain(form)
    }
  })
  it('handles a final e', () => {
    expect(englishForms('arrive')).toEqual(
      expect.arrayContaining(['arrives', 'arrived', 'arriving']),
    )
  })
  it('turns a final consonant + y into -ies and -ied', () => {
    expect(englishForms('reply')).toEqual(
      expect.arrayContaining(['replies', 'replied', 'replying']),
    )
    expect(englishForms('play')).toEqual(
      expect.arrayContaining(['plays', 'played']),
    )
    expect(englishForms('play')).not.toContain('plaies')
  })
  it('doubles a final consonant after a single vowel', () => {
    expect(englishForms('stop')).toEqual(
      expect.arrayContaining(['stopped', 'stopping']),
    )
    expect(englishForms('show')).not.toContain('showwed')
  })
  it.each([
    ['agree', 'agreeing'],
    ['lie', 'lying'],
    ['be', 'being'],
    ['quit', 'quitting'],
    ['quiz', 'quizzes'],
    ['panic', 'panicked'],
    ['prefer', 'preferred'],
    ['occur', 'occurring'],
    ['hero', 'heroes'],
    ['photo', 'photos'],
    ['stomach', 'stomachs'],
    ['travel', 'travelled'],
    ['travel', 'traveled'],
    ['visit', 'visited'],
    ['offer', 'offering'],
  ])('%s has the form %s', (word, form) => {
    expect(englishForms(word)).toContain(form)
  })
  it.each([
    ['arrive', 'arriveed'],
    ['arrive', 'arriveing'],
    ['agree', 'agreing'],
    ['lie', 'lieing'],
    ['reply', 'replyed'],
    ['reply', 'replys'],
    ['stop', 'stoped'],
    ['stop', 'stoping'],
    ['watch', 'watchs'],
    ['panic', 'paniced'],
    ['prefer', 'prefered'],
    ['visit', 'visitted'],
    ['offer', 'offerred'],
  ])('%s does not have the misspelling %s', (word, form) => {
    expect(englishForms(word)).not.toContain(form)
  })
  it('has no forms for phrases', () => {
    expect(englishForms('give up')).toEqual([])
  })
})

describe('grade', () => {
  it('accepts the word, the example form and the meaning form', () => {
    const c = card('arrive', 'arrives', 'arrival')
    expect(grade('arrive', c, 'en')).toBe('good')
    expect(grade('Arrives', c, 'en')).toBe('good')
    expect(grade('arrival', c, 'en')).toBe('good')
  })
  it('accepts regular English forms of the word', () => {
    expect(grade('arrived', card('arrive', 'arrives'), 'en')).toBe('good')
    expect(grade('replied', card('reply'), 'en')).toBe('good')
  })
  it('rejects other words, typos and longer words', () => {
    expect(grade('arive', card('arrive'), 'en')).toBe('again')
    expect(grade('hunter', card('hunt'), 'en')).toBe('again')
    expect(grade('cat', card('dog'), 'en')).toBe('again')
  })
  it('treats a shown answer and empty input as again', () => {
    expect(grade(null, card('arrive'), 'en')).toBe('again')
    expect(grade('   ', card('arrive'), 'en')).toBe('again')
  })
  it('matches phrases with any spacing', () => {
    expect(grade(' give  up', card('give up'), 'en')).toBe('good')
  })
  it('accepts curly apostrophes', () => {
    expect(grade('don’t', card("don't"), 'en')).toBe('good')
  })
  it('uses exact matches only for other languages', () => {
    expect(grade('chats', card('chat'), 'fr')).toBe('again')
    expect(grade('Chat', card('chat'), 'fr')).toBe('good')
  })
})
