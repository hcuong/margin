import { useState } from 'react'
import type { SignInResult } from '#/lib/auth/sign-in'

const messages: Record<Exclude<SignInResult, 'ok'>, string> = {
  wrong: 'Username or password is wrong.',
  'too-many': 'Too many tries, wait a minute.',
  error: 'Something went wrong. Try again.',
}

const field =
  'h-10 w-full rounded-lg border border-rule bg-paper px-3 outline-none focus:border-tim'

export function LoginForm({
  onSignIn,
  onSignedIn,
}: {
  onSignIn: (login: string, password: string) => Promise<SignInResult>
  onSignedIn: () => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <form
        className="flex w-full max-w-sm flex-col gap-4 rounded-lg border border-rule bg-sheet p-6"
        onSubmit={(event) => {
          event.preventDefault()
          setBusy(true)
          setError(null)
          void onSignIn(email.trim(), password).then((result) => {
            if (result === 'ok') {
              onSignedIn()
              return
            }
            setError(messages[result])
            setBusy(false)
          })
        }}
      >
        <h1 className="font-book text-2xl font-semibold">Margin</h1>
        <label className="flex flex-col gap-1 text-[0.95rem]">
          Username or email
          <input
            type="text"
            autoComplete="username"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={field}
          />
        </label>
        <label className="flex flex-col gap-1 text-[0.95rem]">
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={field}
          />
        </label>
        {error && (
          <p role="alert" className="text-[0.95rem] text-flag">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="h-10 rounded-full bg-tim px-5 font-medium text-sheet disabled:opacity-60"
        >
          Sign in
        </button>
      </form>
    </main>
  )
}
