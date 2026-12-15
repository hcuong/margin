// Joining a class with a code: signed in, one click; signed out, sign in or
// make a student account with a username.
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { field, primaryButton, secondaryButton } from '#/components/buttons'
import { USERNAME_RULE } from '#/lib/auth/usernames'
import type { SignInResult } from '#/lib/auth/sign-in'
import type { CodeLookup, NewStudentResult } from '#/lib/classes/functions'
import { JoinCodeForm } from './JoinCodeForm'

export type NewStudent = { name: string; username: string; password: string }

const signInMessages: Record<Exclude<SignInResult, 'ok'>, string> = {
  wrong: 'Username or password is wrong.',
  'too-many': 'Too many tries, wait a minute.',
  error: 'Something went wrong. Try again.',
}

const lookupMessages = {
  unknown: 'No class has that code. Check it with your teacher.',
  closed: "This class isn't taking new students.",
}

function Alert({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="text-flag">
      {children}
    </p>
  )
}

function Field({
  label,
  ...input
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1 text-[0.95rem]">
      {label}
      <input {...input} className={`${field} w-full`} />
    </label>
  )
}

function SignInAndJoin({
  onSubmit,
}: {
  onSubmit: (login: string, password: string) => Promise<SignInResult>
}) {
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        setBusy(true)
        setError(null)
        void onSubmit(login.trim(), password).then((result) => {
          if (result !== 'ok') {
            setError(signInMessages[result])
            setBusy(false)
          }
        })
      }}
    >
      <Field
        label="Username or email"
        required
        autoComplete="username"
        autoCapitalize="off"
        value={login}
        onChange={(event) => setLogin(event.target.value)}
      />
      <Field
        label="Password"
        type="password"
        required
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={busy} className={primaryButton}>
        Sign in and join
      </button>
    </form>
  )
}

function CreateAndJoin({
  onSubmit,
}: {
  onSubmit: (student: NewStudent) => Promise<NewStudentResult | SignInResult>
}) {
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (password !== again) {
          setError("The passwords don't match.")
          return
        }
        setBusy(true)
        setError(null)
        void onSubmit({
          name: name.trim(),
          username: username.trim(),
          password,
        })
          .then((result) => {
            if (result === 'ok') return
            setBusy(false)
            if (typeof result === 'string') setError(signInMessages[result])
            else if (result.status === 'taken') {
              setError(`That username is taken. Try ${result.suggestion}.`)
            } else if (result.status === 'invalid') setError(result.message)
            else if (result.status !== 'joined') {
              setError(lookupMessages[result.status])
            }
          })
          .catch((e: unknown) => {
            setBusy(false)
            setError(e instanceof Error ? e.message : 'Something went wrong.')
          })
      }}
    >
      <Field
        label="Your name"
        required
        autoComplete="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <Field
        label="Username"
        required
        autoComplete="username"
        autoCapitalize="off"
        spellCheck={false}
        value={username}
        onChange={(event) => setUsername(event.target.value)}
      />
      <p className="-mt-2 text-[0.85rem] text-ink-soft">{USERNAME_RULE}</p>
      <Field
        label="Password"
        type="password"
        required
        minLength={8}
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <Field
        label="Password again"
        type="password"
        required
        autoComplete="new-password"
        value={again}
        onChange={(event) => setAgain(event.target.value)}
      />
      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={busy} className={primaryButton}>
        Create account and join
      </button>
    </form>
  )
}

export function JoinPage({
  code,
  lookup,
  signedInAs,
  onCode,
  onJoin,
  onSignInAndJoin,
  onCreateAndJoin,
}: {
  /** From the link, or null on `/join`. */
  code: string | null
  lookup: CodeLookup | null
  /** Username or email, when signed in. */
  signedInAs: string | null
  onCode: (code: string) => void
  onJoin: () => Promise<void>
  onSignInAndJoin: (login: string, password: string) => Promise<SignInResult>
  onCreateAndJoin: (
    student: NewStudent,
  ) => Promise<NewStudentResult | SignInResult>
}) {
  const [way, setWay] = useState<'account' | 'new'>('new')
  const [busy, setBusy] = useState(false)

  const card = (children: React.ReactNode) => (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-6">
      <Link to="/" className="font-book text-lg font-semibold">
        Margin
      </Link>
      {children}
    </main>
  )

  if (!code || !lookup) {
    return card(
      <>
        <h1 className="font-book text-2xl font-semibold">Join a class</h1>
        <p className="text-ink-soft">Type the code your teacher gave you.</p>
        <JoinCodeForm button="Continue" onCode={onCode} />
      </>,
    )
  }

  if (lookup.status !== 'open') {
    return card(
      <>
        <h1 className="font-book text-2xl font-semibold">Join a class</h1>
        <Alert>{lookupMessages[lookup.status]}</Alert>
        <JoinCodeForm button="Try again" onCode={onCode} />
      </>,
    )
  }

  const heading = (
    <div>
      <h1 className="font-book text-2xl font-semibold">Join {lookup.name}</h1>
      <p className="text-ink-soft">
        with {lookup.teacherName} · {lookup.courseTitle}
      </p>
    </div>
  )

  if (signedInAs) {
    return card(
      <>
        {heading}
        {lookup.member ? (
          <>
            <p>You're already in this class.</p>
            <Link
              to="/"
              className={`${primaryButton} inline-flex items-center self-start`}
            >
              Go to my classes
            </Link>
          </>
        ) : (
          <>
            <p className="text-ink-soft">Signed in as {signedInAs}.</p>
            <button
              type="button"
              autoFocus
              disabled={busy}
              onClick={() => {
                setBusy(true)
                void onJoin().finally(() => setBusy(false))
              }}
              className={`${primaryButton} self-start`}
            >
              Join
            </button>
          </>
        )}
      </>,
    )
  }

  return card(
    <>
      {heading}
      <div role="tablist" className="flex gap-2">
        {(
          [
            ['new', "I'm new"],
            ['account', 'I have an account'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={way === value}
            onClick={() => setWay(value)}
            className={
              way === value
                ? `${primaryButton} h-9 px-4`
                : `${secondaryButton} h-9 px-4`
            }
          >
            {label}
          </button>
        ))}
      </div>
      {way === 'new' ? (
        <CreateAndJoin onSubmit={onCreateAndJoin} />
      ) : (
        <SignInAndJoin onSubmit={onSignInAndJoin} />
      )}
    </>,
  )
}
