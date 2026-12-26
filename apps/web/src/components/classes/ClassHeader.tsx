// A class's name and course, with renaming and archiving.
import { useState } from 'react'
import { field, primaryButton, smallButton } from '#/components/buttons'
import type { ClassDetail } from '#/lib/classes/queries'

export function ClassHeader({
  info,
  onRename,
  onArchived,
}: {
  info: ClassDetail
  onRename: (name: string) => Promise<void>
  onArchived: (archived: boolean) => Promise<void>
}) {
  const [doing, setDoing] = useState<'rename' | 'archive' | null>(null)
  const [name, setName] = useState(info.name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = (action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    action()
      .then(() => setDoing(null))
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'Something went wrong.'),
      )
      .finally(() => setBusy(false))
  }
  const cancel = (
    <button
      type="button"
      disabled={busy}
      className={smallButton}
      onClick={() => {
        setDoing(null)
        setError(null)
      }}
    >
      Cancel
    </button>
  )

  return (
    <div className="mt-2 flex flex-col gap-2">
      {doing === 'rename' ? (
        <form
          aria-label="Rename class"
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (name.trim()) run(() => onRename(name.trim()))
          }}
        >
          <input
            aria-label="Class name"
            required
            autoFocus
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={`${field} w-full min-w-0 sm:w-auto sm:flex-1`}
          />
          <button type="submit" disabled={busy} className={primaryButton}>
            Save
          </button>
          {cancel}
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="font-book text-2xl font-semibold wrap-anywhere">
            {info.name}
          </h1>
          {doing === null && (
            <div className="flex items-center gap-2 sm:ml-auto">
              {info.archivedAt === null ? (
                <>
                  <button
                    type="button"
                    className={smallButton}
                    onClick={() => {
                      setName(info.name)
                      setDoing('rename')
                    }}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    className={smallButton}
                    onClick={() => setDoing('archive')}
                  >
                    Archive
                  </button>
                </>
              ) : (
                <>
                  <span className="text-ink-soft">Archived</span>
                  <button
                    type="button"
                    disabled={busy}
                    className={smallButton}
                    onClick={() => run(() => onArchived(false))}
                  >
                    Restore
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
      <p className="text-ink-soft">{info.courseTitle}</p>
      {doing === 'archive' && (
        <div className="flex flex-wrap items-center gap-2">
          <span>
            Archive {info.name}? No one new can join. Students can keep
            studying.
          </span>
          <button
            type="button"
            disabled={busy}
            className={smallButton}
            onClick={() => run(() => onArchived(true))}
          >
            Archive
          </button>
          {cancel}
        </div>
      )}
      {error && (
        <p role="alert" className="text-flag">
          {error}
        </p>
      )}
    </div>
  )
}
