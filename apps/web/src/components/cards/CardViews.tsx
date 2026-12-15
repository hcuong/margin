// The card as students meet it: open the first time, then as a cloze (front
// and back). Display only: no checking, no database. Used by the admin
// preview and the study screen.
import { hintFor, splitAt } from '#/lib/learning/cloze'

export type CardFields = {
  word: string
  meaning: string
  example: string
  exampleWord: string
  meaningWord: string | null
  translation: string | null
  ipa: string | null
  wordAudio: string | null
  exampleAudio: string | null
  image: string | null
}

type Props = {
  card: CardFields
  /** The course's translation language, e.g. `vi`. */
  translationLang?: string | null
}

export const mediaUrl = (file: string) => `/media/${file}`

function PlayButton({ file, label }: { file: string; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => void new window.Audio(mediaUrl(file)).play()}
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-tim hover:bg-tim-soft"
    >
      ▶
    </button>
  )
}

/** `text` with `part` highlighted (`mark`) or replaced by a blank. */
function WithPart({
  text,
  part,
  as,
}: {
  text: string
  part: string | null
  as: 'mark' | 'blank'
}) {
  const split = splitAt(text, part)
  if (!split) return <>{text}</>
  return (
    <>
      {split.before}
      {as === 'mark' ? (
        <mark className="bg-transparent font-semibold text-tim">
          {split.part}
        </mark>
      ) : (
        <span
          aria-label="blank"
          role="img"
          className="inline-block min-w-[4.5em] border-b-2 border-ink-soft align-baseline"
        >
          &nbsp;
        </span>
      )}
      {split.after}
    </>
  )
}

function Sheet({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-3 rounded-lg border border-rule bg-sheet p-5"
    >
      {children}
    </section>
  )
}

function WordHeader({ card }: { card: CardFields }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-rule pb-3">
      <h3 className="font-book text-[1.75rem] leading-tight font-semibold">
        {card.word}
      </h3>
      {card.ipa && <p className="text-ink-soft">{card.ipa}</p>}
      {card.wordAudio && (
        <PlayButton file={card.wordAudio} label="Play the word" />
      )}
    </div>
  )
}

function Example({
  card,
  as,
  withAudio,
}: {
  card: CardFields
  as: 'mark' | 'blank'
  withAudio: boolean
}) {
  return (
    <p className="book-text flex items-start gap-2 border-l-2 border-rule pl-3">
      <span className="flex-1">
        <WithPart text={card.example} part={card.exampleWord} as={as} />
      </span>
      {withAudio && card.exampleAudio && (
        <PlayButton file={card.exampleAudio} label="Play the example" />
      )}
    </p>
  )
}

function Translation({ card, translationLang }: Props) {
  if (!card.translation) return null
  return (
    <p lang={translationLang ?? undefined} className="translation">
      {card.translation}
    </p>
  )
}

function Picture({ card }: { card: CardFields }) {
  if (!card.image) return null
  return (
    <img
      src={mediaUrl(card.image)}
      alt=""
      loading="lazy"
      className="max-h-56 w-auto self-start rounded-md"
    />
  )
}

/** The first meeting with a word: everything shown. */
export function OpenCard({ card, translationLang }: Props) {
  return (
    <Sheet title="Open card">
      <WordHeader card={card} />
      <p>{card.meaning}</p>
      <Example card={card} as="mark" withAudio />
      <Translation card={card} translationLang={translationLang} />
      <Picture card={card} />
    </Sheet>
  )
}

/**
 * The question: the word is blanked wherever it appears. `answer` replaces
 * the disabled text box (the study screen puts a working one there).
 */
export function ClozeFront({
  card,
  translationLang,
  answer,
}: Props & { answer?: React.ReactNode }) {
  return (
    <Sheet title="Cloze front">
      <p>
        <WithPart text={card.meaning} part={card.meaningWord} as="blank" />
      </p>
      <Example card={card} as="blank" withAudio={false} />
      <Translation card={card} translationLang={translationLang} />
      <p className="font-mono tracking-widest text-ink-soft">
        {hintFor(card.exampleWord)}
      </p>
      {answer ?? (
        <input
          disabled
          aria-label="Your answer"
          placeholder="Type the word…"
          className="h-10 w-56 rounded-lg border border-rule bg-paper px-3 font-book"
        />
      )}
    </Sheet>
  )
}

/** The answer: the word, its sound, and the example with the word marked. */
export function ClozeBack({ card }: Props) {
  return (
    <Sheet title="Cloze back">
      <WordHeader card={card} />
      <Example card={card} as="mark" withAudio />
      <Picture card={card} />
    </Sheet>
  )
}
