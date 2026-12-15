import { Link } from '@tanstack/react-router'
import { SignOutButton } from '#/components/admin/AdminLayout'

/** The header for signed-in pages outside the admin area. */
export function AppLayout({
  who,
  onSignOut,
  children,
}: {
  /** The username, or the email for staff. */
  who: string
  onSignOut: () => void
  children: React.ReactNode
}) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-rule bg-sheet">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-5 py-3">
          <Link to="/" className="font-book text-lg font-semibold">
            Margin
          </Link>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-[0.9rem] text-ink-soft">{who}</span>
            <SignOutButton onSignOut={onSignOut} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-8">{children}</main>
    </div>
  )
}

/** How a signed-in user is named in the header. */
export const whoIs = (user: { username: string | null; email: string }) =>
  user.username ?? user.email
