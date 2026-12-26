// The rarely used actions on someone's account. Each asks first; one that
// makes a new password shows it once.
import { useState } from 'react'
import { smallButton } from './buttons'

export type AccountAction = {
  label: string
  question: string
  /** The button that goes ahead. */
  confirm: string
  /** Returns the new password, if it made one. */
  run: () => Promise<string | undefined>
}

export function NewPassword({
  name,
  password,
}: {
  name: string
  password: string
}) {
  return (
    <div role="status">
      New password: <span className="font-mono font-semibold">{password}</span>
      <p className="text-[0.85rem] text-ink-soft">
        Give this to {name}. You can't see it again here.
      </p>
    </div>
  )
}

export function AccountActions({
  name,
  actions,
}: {
  name: string
  actions: AccountAction[]
}) {
  const [asking, setAsking] = useState<AccountAction | null>(null)
  const [password, setPassword] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(action: AccountAction) {
    setBusy(true)
    try {
      setPassword((await action.run()) ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    }
    setAsking(null)
    setBusy(false)
  }

  if (password) return <NewPassword name={name} password={password} />
  if (asking) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span>{asking.question}</span>
        <button
          type="button"
          disabled={busy}
          className={smallButton}
          onClick={() => void run(asking)}
        >
          {asking.confirm}
        </button>
        <button
          type="button"
          disabled={busy}
          className={smallButton}
          onClick={() => setAsking(null)}
        >
          Cancel
        </button>
      </div>
    )
  }
  return (
    <>
      {error && (
        <p role="alert" className="text-flag">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            className={smallButton}
            onClick={() => {
              setError(null)
              setAsking(action)
            }}
          >
            {action.label}
          </button>
        ))}
      </div>
    </>
  )
}
