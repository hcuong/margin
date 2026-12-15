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

/** The letter hint on a cloze card's front: the first letter, then "…". */
export function hintFor(answer: string): string {
  const [first] = graphemes.segment(answer)
  return `${first.segment}…`
}
