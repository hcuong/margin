// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { drizzle } from 'drizzle-orm/d1'
import { createTestEnv } from '#/lib/testing/cf-env'
import { classMembers, courses, users } from '#/lib/db/schema'
import {
  archiveClass,
  classesOf,
  createClass,
  findClassByCode,
  getClass,
  isStudentOf,
  joinClass,
  listStudents,
  listClasses,
  newJoinCode,
  removeStudent,
  renameClass,
  restoreClass,
  setJoining,
  teachableCourses,
  userLogin,
} from './queries'

let env: Awaited<ReturnType<typeof createTestEnv>>
let db: D1Database

const course = (id: string, testOnly: boolean, importedAt = 1) => ({
  id,
  title: `Course ${id}`,
  language: 'en',
  translation: 'vi',
  license: 'ours',
  testOnly,
  format: 1,
  importedAt,
})

beforeEach(async () => {
  env = await createTestEnv()
  db = env.env.DB
  const orm = drizzle(db)
  await orm.insert(users).values([
    { id: 't1', name: 'Ms. Lan', email: 'lan@example.com', role: 'teacher' },
    { id: 't2', name: 'Mr. Bao', email: 'bao@example.com', role: 'teacher' },
    {
      id: 's1',
      name: 'Nguyễn Minh',
      email: 'minh@students.invalid',
      username: 'minh',
      role: 'student',
    },
    {
      id: 's2',
      name: 'An',
      email: 'an@students.invalid',
      username: 'an',
      role: 'student',
    },
  ])
  await orm
    .insert(courses)
    .values([course('real', false, 2), course('test', true, 1)])
})
afterEach(async () => {
  await env.dispose()
})

const make = (teacherId = 't1', name = '10A1 English', now = 1000) =>
  createClass(db, { teacherId, name, courseId: 'real', now })

describe('createClass and listClasses', () => {
  it('makes a class with a code and lists it with its student count', async () => {
    const made = await make()
    expect(made.joinCode).toMatch(/^[A-Z2-9]{8}$/)
    await make('t1', '10A2 English', 2000)
    await make('t2', 'Other')
    await joinClass(db, { classId: made.id, userId: 's1', now: 1 })

    const list = await listClasses(db, 't1')
    expect(list.map((c) => c.name)).toEqual(['10A2 English', '10A1 English'])
    expect(list[1]).toMatchObject({
      id: made.id,
      courseTitle: 'Course real',
      joinCode: made.joinCode,
      joining: true,
      studentCount: 1,
    })
  })
})

describe('listClasses without a teacher', () => {
  it("lists everyone's classes with their teacher", async () => {
    await make('t1', '7A2', 1)
    await make('t2', '8B1', 2)
    const list = await listClasses(db)
    expect(list.map((c) => [c.name, c.teacherName])).toEqual([
      ['8B1', 'Mr. Bao'],
      ['7A2', 'Ms. Lan'],
    ])
  })
})

describe('getClass', () => {
  it('has the course and teacher, or is null', async () => {
    const made = await make()
    expect(await getClass(db, made.id)).toMatchObject({
      name: '10A1 English',
      teacherId: 't1',
      teacherName: 'Ms. Lan',
      courseId: 'real',
      courseTitle: 'Course real',
    })
    expect(await getClass(db, 'nope')).toBeNull()
  })
})

describe('joining', () => {
  it('finds a class by code and joins once', async () => {
    const made = await make()
    expect(await findClassByCode(db, made.joinCode)).toEqual({
      id: made.id,
      name: '10A1 English',
      teacherName: 'Ms. Lan',
      courseTitle: 'Course real',
      joining: true,
    })
    expect(await findClassByCode(db, 'ZZZZZZZZ')).toBeNull()
    expect(
      await joinClass(db, { classId: made.id, userId: 's1', now: 5 }),
    ).toBe('joined')
    expect(
      await joinClass(db, { classId: made.id, userId: 's1', now: 6 }),
    ).toBe('already')
    expect(await listStudents(db, made.id)).toEqual([
      { userId: 's1', name: 'Nguyễn Minh', username: 'minh', joinedAt: 5 },
    ])
  })

  it('lists a student’s classes', async () => {
    const a = await make()
    await make('t2', 'Not mine')
    await joinClass(db, { classId: a.id, userId: 's1', now: 5 })
    expect(await classesOf(db, 's1')).toEqual([
      {
        id: a.id,
        name: '10A1 English',
        teacherName: 'Ms. Lan',
        courseId: 'real',
        courseTitle: 'Course real',
      },
    ])
    expect(await classesOf(db, 's2')).toEqual([])
  })

  it('closes joining and replaces the code', async () => {
    const made = await make()
    await setJoining(db, made.id, false)
    expect((await findClassByCode(db, made.joinCode))?.joining).toBe(false)
    const code = await newJoinCode(db, made.id)
    expect(code).not.toBe(made.joinCode)
    expect(await findClassByCode(db, made.joinCode)).toBeNull()
    expect((await findClassByCode(db, code))?.id).toBe(made.id)
  })

  it('removes a student from the class only', async () => {
    const made = await make()
    await joinClass(db, { classId: made.id, userId: 's1', now: 5 })
    await removeStudent(db, made.id, 's1')
    expect(await listStudents(db, made.id)).toEqual([])
    expect(await drizzle(db).select().from(classMembers)).toEqual([])
    expect(await userLogin(db, 's1')).toEqual({
      role: 'student',
      username: 'minh',
      email: 'minh@students.invalid',
    })
    expect(await userLogin(db, 'nobody')).toBeNull()
  })
})

describe('renaming and archiving', () => {
  it('renames only that class', async () => {
    const made = await make()
    const other = await make('t1', '10A2 English')
    await renameClass(db, made.id, ' 11A1 English ')
    expect((await getClass(db, made.id))?.name).toBe('11A1 English')
    expect((await getClass(db, other.id))?.name).toBe('10A2 English')
  })

  it('closes joining for good while archived, and keeps the students', async () => {
    const made = await make()
    await joinClass(db, { classId: made.id, userId: 's1', now: 5 })
    await archiveClass(db, made.id, 9000)
    expect(await getClass(db, made.id)).toMatchObject({
      archivedAt: 9000,
      joining: false,
    })
    await setJoining(db, made.id, true)
    expect((await findClassByCode(db, made.joinCode))?.joining).toBe(false)
    expect((await listClasses(db, 't1'))[0]).toMatchObject({
      archivedAt: 9000,
      studentCount: 1,
    })
    // What lets a student study is being in the class.
    expect(await classesOf(db, 's1')).toHaveLength(1)
  })

  it('restores with joining still closed, to be opened again', async () => {
    const made = await make()
    await archiveClass(db, made.id, 9000)
    await restoreClass(db, made.id)
    expect(await getClass(db, made.id)).toMatchObject({
      archivedAt: null,
      joining: false,
    })
    await setJoining(db, made.id, true)
    expect((await getClass(db, made.id))?.joining).toBe(true)
  })
})

describe('ownership', () => {
  it('knows whose students are whose', async () => {
    const mine = await make()
    const theirs = await make('t2', 'Other')
    await joinClass(db, { classId: theirs.id, userId: 's2', now: 1 })
    await joinClass(db, { classId: mine.id, userId: 's1', now: 1 })
    expect(await isStudentOf(db, 't1', 's1')).toBe(true)
    expect(await isStudentOf(db, 't1', 's2')).toBe(false)
  })
})

describe('teachableCourses', () => {
  it('hides test-only courses unless asked', async () => {
    expect((await teachableCourses(db, false)).map((c) => c.id)).toEqual([
      'real',
    ])
    expect(await teachableCourses(db, true)).toEqual([
      { id: 'real', title: 'Course real', testOnly: false },
      { id: 'test', title: 'Course test', testOnly: true },
    ])
  })
})
