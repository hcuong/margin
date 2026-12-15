// Grading a typed cloze answer. Right is Good, anything else is Again: there
// are no buttons to rate yourself.

export type Grade = 'good' | 'again'

type Answers = {
  word: string
  exampleWord: string
  meaningWord: string | null
}

/** Case, outer and repeated spaces, and curly apostrophes don't count. */
export function normalizeAnswer(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

const VOWEL = /[aeiou]/
const CONSONANT = /[b-df-hj-np-tv-z]/

/**
 * The regular forms of an English word: -s/-es, -ed/-d, -ing, y → -ies/-ied,
 * a dropped final e, a doubled final consonant. One-word entries only.
 */
export function englishForms(word: string): string[] {
  const w = normalizeAnswer(word)
  if (!/^[a-z]{2,}$/.test(w)) return []
  const forms = new Set([`${w}s`, `${w}ed`, `${w}ing`])
  const last = w.at(-1) ?? ''
  const before = w.at(-2) ?? ''
  if (/(s|x|z|ch|sh|o)$/.test(w)) forms.add(`${w}es`)
  if (last === 'e') {
    forms.add(`${w}d`)
    forms.add(`${w.slice(0, -1)}ing`)
  }
  if (last === 'y' && CONSONANT.test(before)) {
    forms.add(`${w.slice(0, -1)}ies`)
    forms.add(`${w.slice(0, -1)}ied`)
  }
  const third = w.at(-3) ?? ''
  if (
    CONSONANT.test(last) &&
    !'wxy'.includes(last) &&
    VOWEL.test(before) &&
    !VOWEL.test(third)
  ) {
    forms.add(`${w}${last}ed`)
    forms.add(`${w}${last}ing`)
  }
  return [...forms]
}

/**
 * Good if `typed` is the word, the form in the example or in the meaning, or
 * (English courses) a regular form of the word. `null` means the student
 * pressed Show answer.
 */
export function grade(
  typed: string | null,
  card: Answers,
  language: string,
): Grade {
  if (typed === null) return 'again'
  const answer = normalizeAnswer(typed)
  if (!answer) return 'again'
  const accepted = new Set(
    [card.word, card.exampleWord, card.meaningWord]
      .filter((text): text is string => Boolean(text))
      .map(normalizeAnswer),
  )
  if (language === 'en') {
    for (const form of englishForms(card.word)) accepted.add(form)
  }
  return accepted.has(answer) ? 'good' : 'again'
}
