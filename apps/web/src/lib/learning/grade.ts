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

const words = (list: string) => new Set(list.split(' '))

/** Longer verbs stressed at the end double the last letter: preferred. */
const DOUBLES = words(
  'admit commit permit submit omit emit transmit prefer refer confer infer ' +
    'transfer defer occur incur recur concur begin forget regret upset forbid ' +
    'equip deter abhor',
)
/** Both spellings are in use: benefited, benefitted. */
const EITHER = words('benefit focus worship kidnap program')
/** Here "ch" sounds like k, so the plural is a plain -s. */
const HARD_CH = words('stomach monarch epoch tech')

/** How -ed and -ing attach to a word ending in one vowel + one consonant. */
function doubling(w: string): 'yes' | 'no' | 'either' {
  if (!/([^aeiou]|^|qu)[aeiou][b-df-hj-np-tvz]$/.test(w)) return 'no'
  const syllables = w.replace('qu', 'q').match(/[aeiouy]+/g)?.length ?? 0
  if (syllables === 1 || DOUBLES.has(w)) return 'yes'
  // British travelled, American traveled.
  return w.endsWith('l') || EITHER.has(w) ? 'either' : 'no'
}

/**
 * The regular forms of an English word (-s, -ed, -ing), spelled correctly:
 * "stopped" but not "stoped". One-word entries only.
 */
export function englishForms(word: string): string[] {
  const w = normalizeAnswer(word)
  if (!/^[a-z]{2,}$/.test(w)) return []
  const cut = w.slice(0, -1)
  // reply → replies, replied, replying
  if (/[^aeiou]y$/.test(w)) return [`${cut}ies`, `${cut}ied`, `${w}ing`]
  if (w.endsWith('e')) {
    // lie → lying; agree → agreeing; arrive → arriving
    const ing = w.endsWith('ie')
      ? `${w.slice(0, -2)}ying`
      : /[eoy]e$/.test(w) || w === 'be'
        ? `${w}ing`
        : `${cut}ing`
    return [`${w}s`, `${w}d`, ing]
  }
  // panic → panicked
  if (/[aeiou]c$/.test(w)) return [`${w}s`, `${w}ked`, `${w}king`]

  const double = doubling(w)
  const doubled = w + w.slice(-1)
  const stems =
    double === 'yes' ? [doubled] : double === 'no' ? [w] : [w, doubled]
  const forms = stems.flatMap((stem) => [`${stem}ed`, `${stem}ing`])
  if (/(s|x|z|ch|sh)$/.test(w) && !HARD_CH.has(w)) {
    // quiz → quizzes
    forms.push(w.endsWith('z') && double === 'yes' ? `${doubled}es` : `${w}es`)
  } else {
    forms.push(`${w}s`)
    // Heroes but photos: the spelling doesn't say which.
    if (w.endsWith('o')) forms.push(`${w}es`)
  }
  return forms
}

/**
 * Every answer that counts as right, the word itself first: the word, the form
 * in the example or in the meaning, and (English courses) its regular forms.
 */
export function acceptedAnswers(card: Answers, language: string): string[] {
  const own = [card.word, card.exampleWord, card.meaningWord].filter(
    (text): text is string => Boolean(text),
  )
  return language === 'en' ? [...own, ...englishForms(card.word)] : own
}

/**
 * Good if `typed` is one of the accepted answers. `null` means the student
 * pressed Show answer without typing.
 */
export function grade(
  typed: string | null,
  card: Answers,
  language: string,
): Grade {
  if (typed === null) return 'again'
  const answer = normalizeAnswer(typed)
  if (!answer) return 'again'
  return acceptedAnswers(card, language).some(
    (text) => normalizeAnswer(text) === answer,
  )
    ? 'good'
    : 'again'
}
