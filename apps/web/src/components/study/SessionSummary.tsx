import type { StudyCard } from '#/lib/study/queries'
import type { Summary } from '#/lib/learning/session'
import { primaryButton } from '#/components/buttons'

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
  return (
    <section className="flex flex-col items-start gap-3">
      <h1 className="font-book text-2xl font-semibold">Done!</h1>
      <p>
        {summary.cards} {summary.cards === 1 ? 'card' : 'cards'} ·{' '}
        {summary.rightFirstTime} right the first time
      </p>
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
