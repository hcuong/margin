import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { renderWithRouter } from '#/lib/testing/router'
import type {
  ClassDetail,
  MyClass,
  Student,
  TeacherClass,
} from '#/lib/classes/queries'
import { HomePage } from './HomePage'
import { JoinPage } from './JoinPage'
import { TeachClassPage } from './TeachClassPage'
import { TeachPage } from './TeachPage'

const myClass: MyClass = {
  id: 'k1',
  name: '10A1 English',
  teacherName: 'Ms. Lan',
  courseId: 'words-1',
  courseTitle: '4000 Essential English Words 1',
}

const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('HomePage', () => {
  it('lists classes with a Study link and a join box', async () => {
    const onJoinCode = vi.fn()
    await renderWithRouter(
      <HomePage
        classes={[myClass]}
        isTeacher={false}
        isAdmin={false}
        onJoinCode={onJoinCode}
      />,
    )
    expect(screen.getByText('10A1 English')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Study' }).getAttribute('href'),
    ).toBe('/study/words-1')
    expect(screen.queryByText('Teaching →')).toBeNull()
    change('Join code', ' abcd-efgh ')
    fireEvent.submit(screen.getByLabelText('Join code'))
    expect(onJoinCode).toHaveBeenCalledWith('abcd-efgh')
  })
  it('links staff to their areas', async () => {
    await renderWithRouter(
      <HomePage classes={[]} isTeacher isAdmin onJoinCode={() => undefined} />,
    )
    expect(screen.getByText('Join a class')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Teaching →' }).getAttribute('href'),
    ).toBe('/teach')
    expect(screen.getByRole('link', { name: 'Admin →' })).toBeTruthy()
  })
})

const open = {
  status: 'open' as const,
  name: '10A1 English',
  teacherName: 'Ms. Lan',
  courseTitle: '4000 Essential English Words 1',
  member: false,
}

function renderJoin(props: Partial<Parameters<typeof JoinPage>[0]> = {}) {
  const handlers = {
    onCode: vi.fn(),
    onJoin: vi.fn(async () => undefined),
    onSignInAndJoin: vi.fn(async () => 'ok' as const),
    onCreateAndJoin: vi.fn(async () => 'ok' as const),
  }
  const all = { ...handlers, ...props }
  return renderWithRouter(
    <JoinPage code="ABCD-EFGH" lookup={open} signedInAs={null} {...all} />,
  ).then(() => all)
}

describe('JoinPage', () => {
  it('asks for a code without one', async () => {
    const { onCode } = await renderJoin({ code: null, lookup: null })
    change('Join code', 'abcd efgh')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(onCode).toHaveBeenCalledWith('abcd efgh')
  })
  it('explains unknown and closed codes', async () => {
    await renderJoin({ lookup: { status: 'unknown' } })
    expect(screen.getByRole('alert').textContent).toMatch(
      /No class has that code/,
    )
  })
  it('says when joining is closed', async () => {
    await renderJoin({ lookup: { status: 'closed' } })
    expect(screen.getByRole('alert').textContent).toMatch(/isn't taking/)
  })
  it('joins in one click when signed in', async () => {
    const { onJoin } = await renderJoin({ signedInAs: 'minh' })
    expect(screen.getByText('Join 10A1 English')).toBeTruthy()
    expect(screen.getByText('Signed in as minh.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    expect(onJoin).toHaveBeenCalled()
  })
  it('says when already a member', async () => {
    await renderJoin({ signedInAs: 'minh', lookup: { ...open, member: true } })
    expect(screen.getByText("You're already in this class.")).toBeTruthy()
  })
  it('makes a new student account', async () => {
    const { onCreateAndJoin } = await renderJoin()
    change('Your name', ' Nguyễn Minh ')
    change('Username', 'Minh')
    change('Password', 'correct horse')
    change('Password again', 'correct horse')
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Create account and join' }),
      )
    })
    expect(onCreateAndJoin).toHaveBeenCalledWith({
      name: 'Nguyễn Minh',
      username: 'Minh',
      password: 'correct horse',
    })
  })
  it('checks the passwords match and shows a suggestion when taken', async () => {
    const { onCreateAndJoin } = await renderJoin({
      onCreateAndJoin: vi.fn(async () => ({
        status: 'taken' as const,
        suggestion: 'minh2',
      })),
    })
    change('Your name', 'Minh')
    change('Username', 'minh')
    change('Password', 'correct horse')
    change('Password again', 'correct hose')
    fireEvent.click(
      screen.getByRole('button', { name: 'Create account and join' }),
    )
    expect(screen.getByRole('alert').textContent).toBe(
      "The passwords don't match.",
    )
    change('Password again', 'correct horse')
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Create account and join' }),
      )
    })
    expect(onCreateAndJoin).toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe(
      'That username is taken. Try minh2.',
    )
  })
  it('signs in and joins with an account', async () => {
    const { onSignInAndJoin } = await renderJoin({
      onSignInAndJoin: vi.fn(async () => 'wrong' as const),
    })
    fireEvent.click(screen.getByRole('tab', { name: 'I have an account' }))
    change('Username or email', ' minh ')
    change('Password', 'nope nope')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Sign in and join' }))
    })
    expect(onSignInAndJoin).toHaveBeenCalledWith('minh', 'nope nope')
    expect(screen.getByRole('alert').textContent).toBe(
      'Username or password is wrong.',
    )
  })
})

const teacherClass: TeacherClass = {
  id: 'k1',
  name: '10A1 English',
  courseId: 'words-1',
  courseTitle: '4000 Essential English Words 1',
  joinCode: 'ABCDEFGH',
  joining: true,
  newPerDay: 10,
  studentCount: 24,
  createdAt: 1,
}

describe('TeachPage', () => {
  it('lists classes and creates one', async () => {
    const onCreate = vi.fn(async () => undefined)
    await renderWithRouter(
      <TeachPage
        classes={[teacherClass]}
        courses={[
          { id: 'real', title: 'Real course', testOnly: false },
          { id: 'test', title: 'Test course', testOnly: true },
        ]}
        onCreate={onCreate}
      />,
    )
    expect(screen.getByText('24 students')).toBeTruthy()
    expect(screen.getByText('ABCD-EFGH')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: '10A1 English' }).getAttribute('href'),
    ).toBe('/teach/classes/k1')
    expect(screen.getByText('Test course (test only)')).toBeTruthy()
    change('Name', ' 10A2 ')
    change('Course', 'test')
    change('New cards per day', '15')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Create class' }))
    })
    expect(onCreate).toHaveBeenCalledWith({
      name: '10A2',
      courseId: 'test',
      newPerDay: 15,
    })
  })
})

const detail: ClassDetail = {
  id: 'k1',
  name: '10A1 English',
  teacherId: 't1',
  teacherName: 'Ms. Lan',
  courseId: 'words-1',
  courseTitle: '4000 Essential English Words 1',
  joinCode: 'ABCDEFGH',
  joining: true,
  newPerDay: 10,
}

const students: Student[] = [
  {
    userId: 's1',
    name: 'Nguyễn Minh',
    username: 'minh',
    joinedAt: Date.UTC(2026, 11, 15),
  },
]

describe('TeachClassPage', () => {
  function renderClass() {
    const handlers = {
      onJoining: vi.fn(async () => undefined),
      onNewCode: vi.fn(async () => undefined),
      onNewPerDay: vi.fn(async () => undefined),
      onReset: vi.fn(async () => 'k7m2-x9pq'),
      onRemove: vi.fn(async () => undefined),
      onCopy: vi.fn(async () => undefined),
    }
    return renderWithRouter(
      <TeachClassPage
        info={detail}
        students={students}
        joinPath="/join/ABCD-EFGH"
        {...handlers}
      />,
    ).then(() => handlers)
  }

  it('shows the code and changes settings', async () => {
    const h = await renderClass()
    expect(screen.getByText('ABCD-EFGH')).toBeTruthy()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    })
    expect(h.onCopy).toHaveBeenCalledWith('/join/ABCD-EFGH')
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Joining open'))
    expect(h.onJoining).toHaveBeenCalledWith(false)
    fireEvent.click(screen.getByRole('button', { name: 'New code' }))
    expect(h.onNewCode).toHaveBeenCalled()
    change('New cards per day', '20')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(h.onNewPerDay).toHaveBeenCalledWith(20)
  })

  it('resets a password after asking, and shows it once', async () => {
    const h = await renderClass()
    expect(screen.getByText('Students (1)')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }))
    expect(screen.getByText("Reset Nguyễn Minh's password?")).toBeTruthy()
    expect(h.onReset).not.toHaveBeenCalled()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    })
    expect(h.onReset).toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toContain('k7m2-x9pq')
  })

  it('removes a student after asking', async () => {
    const h = await renderClass()
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(h.onRemove).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    })
    expect(h.onRemove).toHaveBeenCalled()
  })
})
