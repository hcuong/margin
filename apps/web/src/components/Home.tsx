import { Link } from '@tanstack/react-router'
import { primaryButton, secondaryButton } from './buttons'

/** The home page for visitors who aren't signed in. */
export function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-book text-4xl font-semibold tracking-tight">
        Margin
      </h1>
      <p className="text-ink-soft">A few words a day, with your class.</p>
      <div className="flex gap-3">
        <Link
          to="/login"
          className={`${primaryButton} inline-flex items-center`}
        >
          Sign in
        </Link>
        <Link
          to="/join"
          className={`${secondaryButton} inline-flex items-center`}
        >
          Join a class
        </Link>
      </div>
    </main>
  )
}
