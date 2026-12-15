import { SignOutButton } from './admin/AdminLayout'

export function NoAccess({
  email,
  onSignOut,
}: {
  email: string | null
  onSignOut: () => void
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold">You don't have access</h1>
      <p className="text-ink-soft">
        {email ? `${email} can't open this page.` : "You can't open this page."}
      </p>
      {email && <SignOutButton onSignOut={onSignOut} />}
    </main>
  )
}
