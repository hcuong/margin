import type { StudyCard } from '#/lib/study/queries'
import type { Summary } from '#/lib/learning/session'
import { primaryButton } from '#/components/buttons'

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`

export function SessionSummary({
  summary,
  cards,
  saving,
  onBack,
}: {
  summary: Summary
  cards: Map<string, StudyCard>
  /** Answers still being saved; going back waits for them. */
  saving: boolean
  onBack: () => void
}) {
  const did = [
    summary.reviews > 0 && count(summary.reviews, 'review'),
    summary.newWords > 0 && count(summary.newWords, 'new word'),
  ].filter((part) => part !== false)
  return (
    <section className="flex flex-col items-start gap-3">
      <h1 className="font-book text-2xl font-semibold">Done!</h1>
      <p>{did.join(' · ')}</p>
      {summary.reviews > 0 && (
        <p>
          {summary.remembered} of {summary.reviews} remembered the first time
        </p>
      )}
      {summary.missed.length > 0 && (
        <>
          <h2 className="mt-2 font-semibold">Missed</h2>
          <ul className="flex flex-col gap-1">
            {summary.missed.map((id) => {
              const card = cards.get(id)
              if (!card) return null
              return (
                <li key={id}>
                  <span className="font-book font-semibold">{card.word}</span>
                  <span className="text-ink-soft"> · {card.meaning}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {saving && <p className="text-ink-soft">Saving your answers…</p>}
      <button
        type="button"
        autoFocus
        disabled={saving}
        onClick={onBack}
        className={`${primaryButton} mt-2`}
      >
        Back to Today
      </button>
    </section>
  )
}
