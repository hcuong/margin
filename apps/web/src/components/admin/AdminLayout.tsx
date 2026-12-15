import { Link } from '@tanstack/react-router'

export function SignOutButton({ onSignOut }: { onSignOut: () => void }) {
  return (
    <button
      type="button"
      onClick={onSignOut}
      className="h-8 rounded-full border border-rule px-3 text-[0.85rem] text-ink-soft hover:text-ink"
    >
      Sign out
    </button>
  )
}

export function AdminLayout({
  email,
  onSignOut,
  children,
}: {
  email: string
  onSignOut: () => void
  children: React.ReactNode
}) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-rule bg-sheet">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-3">
          <Link to="/admin" className="font-book text-lg font-semibold">
            Margin
          </Link>
          <nav className="text-[0.95rem]">
            <Link
              to="/admin"
              activeOptions={{ exact: false }}
              className="text-ink-soft hover:text-ink"
            >
              Courses
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-[0.9rem] text-ink-soft">{email}</span>
            <SignOutButton onSignOut={onSignOut} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
    </div>
  )
}
