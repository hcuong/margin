// Everyone with an account, for the admin People page. A plain function on a
// D1 binding; the caller checks for an admin (functions.ts).
import { asc, eq, sql } from 'drizzle-orm'
import type { SQLWrapper } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { hasRole } from '#/lib/auth/roles'
import { classMembers, classes, users } from '#/lib/db/schema'

export const PEOPLE_PER_PAGE = 50

export type PeopleRole = 'teacher' | 'student'

export type Person = {
  id: string
  name: string
  /** What they sign in with: a username, or an email for staff. */
  login: string
  /** As stored; may hold two roles, e.g. `admin,teacher`. */
  role: string
  /** Names of the classes they teach, and of those they study in. */
  teaches: string[]
  studiesIn: string[]
}

export type PeopleList = {
  people: Person[]
  /** How many match the search, in all and in each role. */
  counts: { all: number } & Record<PeopleRole, number>
  more: boolean
}

export const isStaff = (role: string) =>
  hasRole(role, 'admin') || hasRole(role, 'teacher')

const inRole = (role: string, wanted: PeopleRole) =>
  wanted === 'teacher' ? hasRole(role, 'teacher') : !isStaff(role)

/** Lowercase, without Vietnamese accents: `Đỗ Ngọc` → `do ngoc`. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll('đ', 'd')

/** `column in ids` as one parameter: D1 takes at most 100 in a query. */
const isOneOf = (column: SQLWrapper, ids: string[]) =>
  sql`${column} in (select value from json_each(${JSON.stringify(ids)}))`

/**
 * Staff first, then students, each by name. Page 2 is the first two pages
 * together, for "Show more". SQLite can't ignore accents, so names are matched
 * here, on everyone; fine for the thousands of accounts a school has.
 */
export async function listPeople(
  db: D1Database,
  { q = '', role, page = 1 }: { q?: string; role?: PeopleRole; page?: number },
): Promise<PeopleList> {
  const orm = drizzle(db)
  const everyone = await orm
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      email: users.email,
      role: users.role,
    })
    .from(users)
  const wanted = plain(q.trim())
  const byName = new Intl.Collator('vi').compare
  const matches = everyone
    .map(({ username, email, ...user }) => ({
      ...user,
      login: username ?? email,
      role: user.role ?? '',
    }))
    .filter(
      (p) => plain(p.name).includes(wanted) || plain(p.login).includes(wanted),
    )
    .sort(
      (a, b) =>
        Number(isStaff(b.role)) - Number(isStaff(a.role)) ||
        byName(a.name, b.name) ||
        byName(a.login, b.login),
    )

  const listed = role ? matches.filter((p) => inRole(p.role, role)) : matches
  const shown = listed.slice(0, page * PEOPLE_PER_PAGE)
  const ids = shown.map((p) => p.id)
  const [taught, joined] = await Promise.all([
    orm
      .select({ userId: classes.teacherId, name: classes.name })
      .from(classes)
      .where(isOneOf(classes.teacherId, ids))
      .orderBy(asc(classes.name), classes.id),
    orm
      .select({ userId: classMembers.userId, name: classes.name })
      .from(classMembers)
      .innerJoin(classes, eq(classes.id, classMembers.classId))
      .where(isOneOf(classMembers.userId, ids))
      .orderBy(asc(classes.name), classes.id),
  ])
  const classNames = (rows: { userId: string; name: string }[], id: string) =>
    rows.filter((row) => row.userId === id).map((row) => row.name)

  return {
    people: shown.map((person) => ({
      ...person,
      teaches: classNames(taught, person.id),
      studiesIn: classNames(joined, person.id),
    })),
    counts: {
      all: matches.length,
      teacher: matches.filter((p) => inRole(p.role, 'teacher')).length,
      student: matches.filter((p) => inRole(p.role, 'student')).length,
    },
    more: listed.length > shown.length,
  }
}
