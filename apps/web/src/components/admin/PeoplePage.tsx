// Everyone with an account. A name opens the person's classes.
import { Link } from '@tanstack/react-router'
import { useId, useState } from 'react'
import { smallButton } from '#/components/buttons'
import type { PeopleList, PeopleRole, Person } from '#/lib/admin/people'
import type { PeopleSearch } from '#/lib/admin/search'
import { ROLES, hasRole } from '#/lib/auth/roles'
import { formatCount } from './format'

/** Teacher, or `Admin, teacher` for someone with both roles. */
function roleName(stored: string): string {
  const text = ROLES.filter((role) => hasRole(stored, role)).join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function PersonClasses({ person }: { person: Person }) {
  const { teaches, studiesIn } = person
  if (teaches.length + studiesIn.length === 0) {
    return (
      <p>{hasRole(person.role, 'teacher') ? 'No classes' : 'Not in a class'}</p>
    )
  }
  return (
    <>
      {teaches.length > 0 && <p>{`Teaches: ${teaches.join(', ')}`}</p>}
      {studiesIn.length > 0 && <p>{`In: ${studiesIn.join(', ')}`}</p>}
    </>
  )
}

// Two lines on a phone: name and role, then how they sign in.
function PersonRow({ person }: { person: Person }) {
  const [open, setOpen] = useState(false)
  const detailsId = useId()
  return (
    <li className="border-b border-rule last:border-0">
      <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 py-3 md:grid-cols-[1fr_1fr_9rem]">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={detailsId}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 items-baseline gap-2 text-left hover:text-tim"
        >
          <span
            aria-hidden
            className="w-3 shrink-0 text-xl leading-none text-ink-soft"
          >
            {open ? '▾' : '▸'}
          </span>
          <span className="min-w-0 wrap-anywhere">{person.name}</span>
        </button>
        <span className="text-[0.9rem] text-ink-soft md:order-last">
          {roleName(person.role)}
        </span>
        <span className="col-span-2 pl-5 text-[0.9rem] wrap-anywhere text-ink-soft md:col-span-1 md:pl-0">
          {person.login}
        </span>
      </div>
      <div id={detailsId} hidden={!open} className="pb-4 pl-5 text-[0.95rem]">
        <PersonClasses person={person} />
      </div>
    </li>
  )
}

const FILTERS: { role?: PeopleRole; label: string }[] = [
  { label: 'All' },
  { role: 'teacher', label: 'Teachers' },
  { role: 'student', label: 'Students' },
]

function nobody({ q, role }: PeopleSearch): string {
  if (q) return `No one matches “${q}”.`
  return role ? `No ${role}s yet.` : 'No one yet.'
}

export function PeoplePage({
  people,
  counts,
  more,
  search,
  onSearch,
}: PeopleList & {
  search: PeopleSearch
  onSearch: (q: string) => void
}) {
  const [q, setQ] = useState(search.q ?? '')
  // Follow the address when it changes (Back, or the menu's People link), but
  // not to our own search: more may have been typed while it loaded.
  const [searched, setSearched] = useState(search.q)
  const [sent, setSent] = useState(search.q)
  if (searched !== search.q) {
    setSearched(search.q)
    if (search.q !== sent) setQ(search.q ?? '')
    setSent(search.q)
  }
  const send = (text: string) => {
    setSent(text || undefined)
    onSearch(text)
  }

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">People</h1>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          send(q.trim())
        }}
      >
        <input
          type="search"
          value={q}
          onChange={(event) => {
            setQ(event.target.value)
            // Clearing the box, or its ✕, shows everyone again.
            if (!event.target.value && search.q) send('')
          }}
          aria-label="Search people"
          placeholder="Name, username or email"
          className="h-10 w-full rounded-lg border border-rule bg-sheet px-3 outline-none focus:border-tim md:w-96"
        />
      </form>
      <nav
        aria-label="Role"
        className="mt-4 mb-2 flex flex-wrap gap-x-5 gap-y-1 text-[0.95rem]"
      >
        {FILTERS.map(({ role, label }) => {
          const current = search.role === role
          return (
            <Link
              key={label}
              to="/admin/people"
              search={{ q: search.q, role }}
              // Only our own mark: the router would mark links by address.
              activeOptions={{ exact: true, includeSearch: true }}
              activeProps={{ 'aria-current': undefined }}
              aria-current={current ? 'true' : undefined}
              className={
                current
                  ? 'font-semibold text-ink'
                  : 'text-ink-soft hover:text-ink'
              }
            >
              {label} {formatCount(counts[role ?? 'all'])}
            </Link>
          )
        })}
      </nav>
      {people.length === 0 ? (
        <p className="py-3 text-ink-soft">{nobody(search)}</p>
      ) : (
        <ul aria-label="People" className="border-t border-rule">
          {people.map((person) => (
            <PersonRow key={person.id} person={person} />
          ))}
        </ul>
      )}
      {more && (
        <Link
          to="/admin/people"
          search={{ ...search, page: (search.page ?? 1) + 1 }}
          replace
          resetScroll={false}
          className={`${smallButton} mt-4 inline-flex items-center`}
        >
          Show more
        </Link>
      )}
    </>
  )
}
