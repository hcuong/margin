// Lines up a wrong answer with the right one, letter by letter, to show where
// they differ. Grading itself is in grade.ts.
import { normalizeAnswer } from './grade'

/** One letter of each; null is a gap. */
export type Column = {
  typed: string | null
  right: string | null
  same: boolean
}

/** Further than this from another form, compare with the word itself. */
const CLOSE = 2

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

const letters = (text: string) =>
  [...graphemes.segment(text.normalize('NFC').trim().replace(/\s+/g, ' '))].map(
    (g) => g.segment,
  )

/** A space normalizes to nothing, so it is only ever equal to a space. */
const same = (a: string, b: string) => normalizeAnswer(a) === normalizeAnswer(b)

/** The fewest changes that turn `typed` into `right` (Levenshtein). */
function align(typed: string[], right: string[]) {
  // cost[i][j]: changes needed for typed[i..] and right[j..].
  const cost = Array.from({ length: typed.length + 1 }, (_, i) =>
    Array.from({ length: right.length + 1 }, (__, j) =>
      i === typed.length ? right.length - j : typed.length - i,
    ),
  )
  for (let i = typed.length - 1; i >= 0; i--) {
    for (let j = right.length - 1; j >= 0; j--) {
      cost[i][j] = Math.min(
        cost[i + 1][j + 1] + (same(typed[i], right[j]) ? 0 : 1),
        cost[i + 1][j] + 1,
        cost[i][j + 1] + 1,
      )
    }
  }

  const columns: Column[] = []
  let i = 0
  let j = 0
  while (i < typed.length || j < right.length) {
    const both = i < typed.length && j < right.length
    const match = both && same(typed[i], right[j])
    if (both && cost[i][j] === cost[i + 1][j + 1] + (match ? 0 : 1)) {
      columns.push({ typed: typed[i++], right: right[j++], same: match })
    } else if (i < typed.length && cost[i][j] === cost[i + 1][j] + 1) {
      columns.push({ typed: typed[i++], right: null, same: false })
    } else {
      columns.push({ typed: null, right: right[j++], same: false })
    }
  }
  return { distance: cost[0][0], columns }
}

/**
 * Compares a wrong answer with the closest of `accepted` (the word itself
 * first, as `acceptedAnswers` gives them): "arived" with "arrived".
 */
export function compareAnswer(
  typed: string,
  accepted: string[],
): { right: string; columns: Column[] } {
  const all = accepted.map((right) => ({
    right,
    ...align(letters(typed), letters(right)),
  }))
  const [word] = all
  const closest = all.reduce((best, next) =>
    next.distance < best.distance ? next : best,
  )
  const { right, columns } = closest.distance <= CLOSE ? closest : word
  return { right, columns }
}
