import { SignOutButton } from '#/components/admin/AdminLayout'

export function StudyLayout({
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
        <div className="mx-auto flex max-w-2xl items-center gap-4 px-5 py-3">
          <span className="font-book text-lg font-semibold">Margin</span>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-[0.9rem] text-ink-soft">{email}</span>
            <SignOutButton onSignOut={onSignOut} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-5 py-8">{children}</main>
    </div>
  )
}
