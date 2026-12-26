// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { drizzle } from 'drizzle-orm/d1'
import { createClass, joinClass } from '#/lib/classes/queries'
import { courses, users } from '#/lib/db/schema'
import { createTestEnv } from '#/lib/testing/cf-env'
import { PEOPLE_PER_PAGE, listPeople } from './people'

let env: Awaited<ReturnType<typeof createTestEnv>>
let db: D1Database

const student = (id: string, name: string, username: string) => ({
  id,
  name,
  username,
  email: `${username}@students.invalid`,
  role: 'student',
})

beforeEach(async () => {
  env = await createTestEnv()
  db = env.env.DB
  const orm = drizzle(db)
  await orm.insert(users).values([
    student('s1', 'Trần Hoàng Bảo Ngọc', 'baongoc.tran'),
    student('s2', 'Đỗ Văn An', 'an.do'),
    {
      id: 't1',
      name: 'Nguyễn Thị Minh Hằng',
      email: 'hang@example.com',
      role: 'teacher',
    },
    { id: 'a1', name: 'Vũ Admin', email: 'vu@example.com', role: 'admin' },
  ])
  await orm.insert(courses).values({
    id: 'c',
    title: 'School Words 1',
    language: 'en',
    license: 'ours',
    testOnly: false,
    format: 1,
    importedAt: 1,
  })
  for (const name of ['8B1 English', '7A2 English']) {
    const { id } = await createClass(db, {
      teacherId: 't1',
      name,
      courseId: 'c',
      now: 1,
    })
    if (name === '7A2 English') {
      await joinClass(db, { classId: id, userId: 's1', now: 1 })
    }
  }
})

afterEach(() => env.dispose())

const names = async (input: Parameters<typeof listPeople>[1] = {}) =>
  (await listPeople(db, input)).people.map((p) => p.name)

describe('listPeople', () => {
  it('puts staff first, then students, each by name', async () => {
    expect(await names()).toEqual([
      'Nguyễn Thị Minh Hằng',
      'Vũ Admin',
      'Đỗ Văn An',
      'Trần Hoàng Bảo Ngọc',
    ])
  })

  it('gives the classes people teach and are in, by name', async () => {
    const { people } = await listPeople(db, {})
    const byId = new Map(people.map((p) => [p.id, p]))
    expect(byId.get('t1')).toMatchObject({
      login: 'hang@example.com',
      teaches: ['7A2 English', '8B1 English'],
      studiesIn: [],
    })
    expect(byId.get('s1')).toMatchObject({
      login: 'baongoc.tran',
      teaches: [],
      studiesIn: ['7A2 English'],
    })
    expect(byId.get('s2')).toMatchObject({ teaches: [], studiesIn: [] })
  })

  it('finds names without their accents, usernames and emails', async () => {
    expect(await names({ q: 'ngoc' })).toEqual(['Trần Hoàng Bảo Ngọc'])
    expect(await names({ q: 'NGỌC' })).toEqual(['Trần Hoàng Bảo Ngọc'])
    expect(await names({ q: ' do van ' })).toEqual(['Đỗ Văn An'])
    expect(await names({ q: 'an.do' })).toEqual(['Đỗ Văn An'])
    expect(await names({ q: 'hang@' })).toEqual(['Nguyễn Thị Minh Hằng'])
    expect(await names({ q: '%' })).toEqual([])
  })

  it("never matches a student's placeholder email", async () => {
    expect(await names({ q: 'students.invalid' })).toEqual([])
  })

  it('filters by role and counts the matches in each', async () => {
    expect(await names({ role: 'teacher' })).toEqual(['Nguyễn Thị Minh Hằng'])
    expect(await names({ role: 'student' })).toHaveLength(2)
    const all = await listPeople(db, { role: 'teacher' })
    expect(all.counts).toEqual({ all: 4, teacher: 1, student: 2 })
    const found = await listPeople(db, { q: 'ngoc', role: 'teacher' })
    expect(found.people).toEqual([])
    expect(found.counts).toEqual({ all: 1, teacher: 0, student: 1 })
  })

  it('counts someone with two roles as staff, not as a student', async () => {
    await drizzle(db).insert(users).values({
      id: 'x',
      name: 'Phạm Trang',
      email: 'trang@example.com',
      role: 'student,teacher',
    })
    const { counts } = await listPeople(db, {})
    expect(counts).toEqual({ all: 5, teacher: 2, student: 2 })
  })

  it('shows one page more each time', async () => {
    for (let i = 0; i < PEOPLE_PER_PAGE * 2; i++) {
      await drizzle(db)
        .insert(users)
        .values(student(`n${i}`, `Student ${i}`, `student${i}`))
    }
    const first = await listPeople(db, {})
    expect(first.people).toHaveLength(PEOPLE_PER_PAGE)
    expect(first.more).toBe(true)
    // More ids than D1 takes as separate parameters (100).
    const all = await listPeople(db, { page: 3 })
    expect(all.people).toHaveLength(PEOPLE_PER_PAGE * 2 + 4)
    expect(all.more).toBe(false)
  })
})
