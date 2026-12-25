/** `text` cut around the first exact occurrence of `part`, or null. */
export function splitAt(
  text: string,
  part: string | null,
): { before: string; part: string; after: string } | null {
  if (!part) return null
  const at = text.indexOf(part)
  if (at < 0) return null
  return {
    before: text.slice(0, at),
    part,
    after: text.slice(at + part.length),
  }
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

const LETTER = /\p{L}/u
const NBSP = '\u00a0'

/**
 * The hint on a card's front: the first and last letters with a line for each
 * letter between, "a _ _ _ _ k". Up to 3 letters, only the first: the last
 * would nearly give the word away. A phrase gets a hint for each word.
 */
export function hintFor(word: string): string {
  return word
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => {
      const chars = [...graphemes.segment(part)].map((g) => g.segment)
      const letters = chars.flatMap((c, i) => (LETTER.test(c) ? [i] : []))
      const shown = new Set([letters.at(0)])
      if (letters.length > 3) shown.add(letters.at(-1))
      return chars
        .map((c, i) => (!LETTER.test(c) || shown.has(i) ? c : '_'))
        .join(NBSP)
    })
    .join(`${NBSP} ${NBSP}`)
}
