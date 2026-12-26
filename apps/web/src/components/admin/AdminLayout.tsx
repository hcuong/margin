import { Link, useLocation } from '@tanstack/react-router'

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

const MENU = [
  { to: '/admin', label: 'Courses' },
  { to: '/admin/classes', label: 'Classes' },
  { to: '/admin/people', label: 'People' },
] as const

export function AdminLayout({
  email,
  onSignOut,
  children,
}: {
  email: string
  onSignOut: () => void
  children: React.ReactNode
}) {
  const { pathname } = useLocation()
  // Courses is also current on a course's own pages (/admin/courses/…).
  const here =
    MENU.slice(1).find(({ to }) => pathname.startsWith(to)) ?? MENU[0]
  return (
    <div className="min-h-dvh">
      <header className="border-b border-rule bg-sheet">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
          <Link to="/admin" className="font-book text-lg font-semibold">
            Margin
          </Link>
          {/* Its own line on a phone. */}
          <nav className="order-last flex w-full gap-5 text-[0.95rem] sm:order-none sm:w-auto">
            {MENU.map(({ to, label }) => {
              const current = to === here.to
              return (
                <Link
                  key={to}
                  to={to}
                  activeOptions={{ exact: true }}
                  aria-current={current ? 'page' : undefined}
                  className={
                    current ? 'text-ink' : 'text-ink-soft hover:text-ink'
                  }
                >
                  {label}
                </Link>
              )
            })}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-[0.9rem] text-ink-soft sm:inline">
              {email}
            </span>
            <SignOutButton onSignOut={onSignOut} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
    </div>
  )
}
