// The card as students meet it, front and back. Display only: no checking, no
// database. Used by the admin preview and the study screen.
import { hintFor, splitAt } from '#/lib/learning/cloze'
import { mediaUrl, playAudio } from './audio'

export type CardFields = {
  word: string
  meaning: string
  example: string
  exampleWord: string
  meaningWord: string | null
  translation: string | null
  ipa: string | null
  wordAudio: string | null
  meaningAudio: string | null
  exampleAudio: string | null
  image: string | null
}

type Props = {
  card: CardFields
  /** The course's translation language, e.g. `vi`. */
  translationLang?: string | null
}

function PlayButton({ file, label }: { file: string; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => playAudio([file])}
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
      className="group flex flex-col gap-3 rounded-lg border border-rule bg-sheet p-5"
    >
      {children}
    </section>
  )
}

/** The hint on the front, the word on the back. */
function WordLine({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-center gap-x-3 gap-y-1">
      {children}
    </div>
  )
}

const topWord = 'font-book text-[1.75rem] leading-tight font-semibold'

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
    <p lang={translationLang ?? undefined} className="translation text-center">
      {card.translation}
    </p>
  )
}

/**
 * Its height is kept while it loads, so nothing below it moves. On a phone it
 * is smaller while typing, to leave the hint in view above the keyboard.
 */
function Picture({ card }: { card: CardFields }) {
  if (!card.image) return null
  return (
    <img
      src={mediaUrl(card.image)}
      alt=""
      className="h-36 w-auto max-w-full self-center rounded-md object-contain max-sm:group-has-[input:focus]:h-28 sm:h-56"
    />
  )
}

/**
 * The question: the word is blanked wherever it appears. The text box comes
 * first, so it stays put when a phone's keyboard opens, with the picture,
 * translation and hint in view under it. `label` says when a card is special.
 * `answer` replaces the disabled text box (the study screen puts a working one
 * there).
 */
export function ClozeFront({
  card,
  translationLang,
  label,
  answer,
}: Props & { label?: string; answer?: React.ReactNode }) {
  return (
    <Sheet title="Cloze front">
      {label && <p className="text-[0.9rem] font-medium">{label}</p>}
      {answer ?? (
        <input
          disabled
          aria-label="Your answer"
          placeholder="Type the word…"
          className="h-10 w-full self-center rounded-lg border border-rule bg-paper px-3 font-book sm:w-72"
        />
      )}
      <Picture card={card} />
      <Translation card={card} translationLang={translationLang} />
      <WordLine>
        <p aria-label="Hint" className={topWord}>
          {hintFor(card.word)}
        </p>
      </WordLine>
      <p>
        <WithPart text={card.meaning} part={card.meaningWord} as="blank" />
      </p>
      <Example card={card} as="blank" withAudio={false} />
    </Sheet>
  )
}

/** The answer. `result`, if any, goes under the word. */
export function ClozeBack({
  card,
  translationLang,
  label,
  result,
}: Props & { label?: string; result?: React.ReactNode }) {
  return (
    <Sheet title="Cloze back">
      {label && <p className="text-[0.9rem] font-medium">{label}</p>}
      <WordLine>
        <h3 className={topWord}>{card.word}</h3>
        {card.ipa && <p className="text-ink-soft">{card.ipa}</p>}
        {card.wordAudio && (
          <PlayButton file={card.wordAudio} label="Play the word" />
        )}
      </WordLine>
      {result}
      <Picture card={card} />
      <Translation card={card} translationLang={translationLang} />
      <p className="flex items-start gap-2">
        <span className="flex-1">{card.meaning}</span>
        {card.meaningAudio && (
          <span className="-my-1 flex">
            <PlayButton file={card.meaningAudio} label="Play the meaning" />
          </span>
        )}
      </p>
      <Example card={card} as="mark" withAudio />
    </Sheet>
  )
}
