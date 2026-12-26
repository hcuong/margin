import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { renderWithRouter } from '#/lib/testing/router'
import type { ClassDetail, MyClass, TeacherClass } from '#/lib/classes/queries'
import type { StudentProgress } from '#/lib/classes/progress'
import { lastDays } from '#/lib/learning/days'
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
  teacherName: 'Ms. Lan',
  courseId: 'words-1',
  courseTitle: '4000 Essential English Words 1',
  joinCode: 'ABCDEFGH',
  joining: true,
  studentCount: 24,
  createdAt: 1,
  archivedAt: null,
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
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Create class' }))
    })
    expect(onCreate).toHaveBeenCalledWith({
      name: '10A2',
      courseId: 'test',
    })
  })

  it('keeps archived classes apart, without their code', async () => {
    const old = { ...teacherClass, id: 'k0', name: '9A1', archivedAt: 5 }
    await renderWithRouter(
      <TeachPage
        classes={[old]}
        courses={[]}
        onCreate={async () => undefined}
      />,
    )
    expect(
      screen.getByText('No classes in use. Create one below.'),
    ).toBeTruthy()
    const link = screen.getByRole('link', { name: '9A1', hidden: true })
    expect(link.closest('details')?.textContent).toContain('Archived (1)')
    expect(screen.queryByText('ABCD-EFGH')).toBeNull()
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
  archivedAt: null,
}

const TODAY = '2026-12-25'

const progress = (
  name: string,
  days: string[],
  cards = 0,
  lastDay = days.at(-1) ?? null,
): StudentProgress => ({
  userId: name,
  name,
  username: 'minh',
  joinedAt: Date.UTC(2026, 11, 15),
  days: lastDays(days, TODAY),
  cards,
  lastDay,
})

const students = [progress('Nguyễn Minh', ['2026-12-23', '2026-12-24'], 61)]

describe('TeachClassPage', () => {
  function renderClass(shown = students, info = detail) {
    const handlers = {
      onRename: vi.fn(async () => undefined),
      onArchived: vi.fn(async () => undefined),
      onJoining: vi.fn(async () => undefined),
      onNewCode: vi.fn(async () => undefined),
      onReset: vi.fn(async () => 'k7m2-x9pq'),
      onRemove: vi.fn(async () => undefined),
      onCopy: vi.fn(async () => undefined),
    }
    return renderWithRouter(
      <TeachClassPage
        info={info}
        students={shown}
        today={TODAY}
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
  })

  const click = (name: string) =>
    act(async () => {
      fireEvent.click(screen.getByRole('button', { name }))
    })

  it('renames the class', async () => {
    const h = await renderClass()
    await click('Rename')
    change('Class name', ' 11A1 English ')
    await click('Save')
    expect(h.onRename).toHaveBeenCalledWith('11A1 English')
    expect(screen.getByRole('button', { name: 'Rename' })).toBeTruthy()
  })

  it('forgets a rename that was cancelled', async () => {
    const h = await renderClass()
    await click('Rename')
    change('Class name', 'oops')
    await click('Cancel')
    await click('Rename')
    expect(screen.getByLabelText<HTMLInputElement>('Class name').value).toBe(
      '10A1 English',
    )
    expect(h.onRename).not.toHaveBeenCalled()
  })

  it('archives after asking', async () => {
    const h = await renderClass()
    await click('Archive')
    expect(
      screen.getByText(
        'Archive 10A1 English? No one new can join. Students can keep studying.',
      ),
    ).toBeTruthy()
    expect(h.onArchived).not.toHaveBeenCalled()
    await click('Archive')
    expect(h.onArchived).toHaveBeenCalledWith(true)
  })

  it('shows an archived class without its code, to restore', async () => {
    const h = await renderClass([], { ...detail, archivedAt: 5 })
    expect(screen.getByText('Archived')).toBeTruthy()
    expect(screen.queryByText('ABCD-EFGH')).toBeNull()
    expect(screen.getByText('No one joined this class.')).toBeTruthy()
    await click('Restore')
    expect(h.onArchived).toHaveBeenCalledWith(false)
  })

  it('shows who is studying, in the order given', async () => {
    await renderClass([
      progress('Phạm Gia Huy', []),
      progress('Trần Quốc Bảo', [], 0, '2026-12-12'),
      progress('Lê Khánh Linh', [], 0, '2025-12-30'),
      progress('Đỗ Minh Quân', ['2026-12-24'], 1),
      progress('Bảo Trân', ['2026-12-24', TODAY], 214),
    ])
    expect(
      screen.getByRole('heading', {
        name: "1 of 5 studied today · 3 haven't studied in the last 7 days",
      }),
    ).toBeTruthy()
    const rows = screen.getAllByRole('listitem').map((li) => li.textContent)
    expect(rows[0]).toContain('Not yet · joined 15 Dec')
    expect(rows[0]).toContain('Studied 0 of the last 7 days')
    expect(rows[1]).toContain('Last studied: 12 Dec')
    expect(rows[2]).toContain('Last studied: 30 Dec 2025')
    expect(rows[3]).toContain('Yesterday')
    expect(rows[3]).toContain('1 card')
    expect(rows[4]).toContain('Today')
    expect(rows[4]).toContain('Studied 2 of the last 7 days')
    expect(rows[4]).toContain('214 cards')
  })
  it('leaves out the second count when everyone is studying', async () => {
    await renderClass()
    expect(
      screen.getByRole('heading', { name: '0 of 1 studied today' }),
    ).toBeTruthy()
  })
  it('puts the join code first in an empty class', async () => {
    await renderClass([])
    expect(screen.getByText(/No one has joined yet/)).toBeTruthy()
    expect(screen.getByText('ABCD-EFGH')).toBeTruthy()
    expect(screen.queryByRole('list')).toBeNull()
  })
  it('keeps the account actions behind the name', async () => {
    await renderClass()
    const name = screen.getByRole('button', { name: 'Nguyễn Minh' })
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
    fireEvent.click(name)
    expect(name.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('button', { name: 'Remove' })).toBeTruthy()
    fireEvent.click(name)
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
  })

  it('resets a password after asking, and shows it once', async () => {
    const h = await renderClass()
    const name = screen.getByRole('button', { name: 'Nguyễn Minh' })
    fireEvent.click(name)
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }))
    expect(screen.getByText("Reset Nguyễn Minh's password?")).toBeTruthy()
    expect(h.onReset).not.toHaveBeenCalled()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    })
    expect(h.onReset).toHaveBeenCalled()
    // Closing the row by mistake doesn't lose the password.
    fireEvent.click(name)
    fireEvent.click(name)
    expect(screen.getByRole('status').textContent).toContain('k7m2-x9pq')
  })

  it('removes a student after asking', async () => {
    const h = await renderClass()
    fireEvent.click(screen.getByRole('button', { name: 'Nguyễn Minh' }))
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
