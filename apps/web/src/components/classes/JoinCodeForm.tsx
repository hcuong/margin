import { useState } from 'react'
import { field, primaryButton } from '#/components/buttons'

/** A box for a join code. */
export function JoinCodeForm({
  label = 'Join code',
  button = 'Join',
  initial = '',
  onCode,
}: {
  label?: string
  button?: string
  initial?: string
  onCode: (code: string) => void
}) {
  const [code, setCode] = useState(initial)
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (code.trim()) onCode(code.trim())
      }}
    >
      <input
        aria-label={label}
        placeholder="ABCD-EFGH"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        className={`${field} w-40 font-mono tracking-widest uppercase`}
      />
      <button type="submit" className={primaryButton}>
        {button}
      </button>
    </form>
  )
}
