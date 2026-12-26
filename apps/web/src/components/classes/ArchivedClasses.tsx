/** Classes that were put away, closed until asked for. */
export function ArchivedClasses({
  count,
  children,
}: {
  count: number
  children: React.ReactNode
}) {
  if (count === 0) return null
  return (
    <details>
      <summary className="cursor-pointer py-2 text-ink-soft hover:text-ink">
        Archived ({count})
      </summary>
      {children}
    </details>
  )
}
