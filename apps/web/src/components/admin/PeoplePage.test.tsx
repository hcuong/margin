import { act, fireEvent, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Person } from '#/lib/admin/people'
import { renderWithRouter } from '#/lib/testing/router'
import { AdminLayout } from './AdminLayout'
import { PeoplePage } from './PeoplePage'

const hang: Person = {
  id: 't1',
  name: 'Nguyễn Thị Minh Hằng',
  login: 'hang@example.com',
  role: 'teacher',
  teaches: ['7A2 English', '8B1 English'],
  studiesIn: [],
}
const ngoc: Person = {
  id: 's1',
  name: 'Trần Hoàng Bảo Ngọc',
  login: 'baongoc.tran',
  role: 'student',
  teaches: [],
  studiesIn: ['7A2 English'],
}

const props = {
  people: [hang, ngoc],
  counts: { all: 1048, teacher: 3, student: 1045 },
  more: false,
  search: {},
  onSearch: () => undefined,
  onAddTeacher: async () => 'k7mp-x4ra',
  onReset: async () => 'k7mp-x4ra',
  onSetTeacher: async () => undefined,
}
const click = (name: string) =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
  })

describe('PeoplePage', () => {
  it('lists people with how they sign in and their role', async () => {
    await renderWithRouter(<PeoplePage {...props} />)
    const rows = within(
      screen.getByRole('list', { name: 'People' }),
    ).getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(rows[0].textContent).toContain('hang@example.com')
    expect(rows[0].textContent).toContain('Teacher')
    expect(rows[1].textContent).toContain('baongoc.tran')
    expect(rows[1].textContent).toContain('Student')
  })

  it("opens a person's classes from their name", async () => {
    await renderWithRouter(
      <PeoplePage
        {...props}
        people={[hang, ngoc, { ...ngoc, id: 's2', name: 'An', studiesIn: [] }]}
      />,
    )
    const open = (name: string) => {
      const button = screen.getByRole('button', { name })
      expect(button.getAttribute('aria-expanded')).toBe('false')
      fireEvent.click(button)
      expect(button.getAttribute('aria-expanded')).toBe('true')
    }
    open(hang.name)
    expect(screen.getByText('Teaches: 7A2 English, 8B1 English')).toBeTruthy()
    open(ngoc.name)
    expect(screen.getByText('In: 7A2 English')).toBeTruthy()
    open('An')
    expect(screen.getByText('Not in a class')).toBeTruthy()
  })

  it('names both roles of an admin who teaches', async () => {
    await renderWithRouter(
      <PeoplePage {...props} people={[{ ...hang, role: 'admin,teacher' }]} />,
    )
    expect(screen.getByText('Admin, teacher')).toBeTruthy()
  })

  it('links to each role with its count, keeping the search', async () => {
    await renderWithRouter(
      <PeoplePage
        {...props}
        search={{ q: 'ngoc', role: 'student', page: 2 }}
      />,
    )
    const students = screen.getByRole('link', { name: 'Students 1,045' })
    expect(students.getAttribute('aria-current')).toBe('true')
    const teachers = screen.getByRole('link', { name: 'Teachers 3' })
    expect(teachers.getAttribute('href')).toBe(
      '/admin/people?q=ngoc&role=teacher',
    )
    expect(teachers.getAttribute('aria-current')).toBeNull()
  })

  it('searches on Enter, and shows everyone again when cleared', async () => {
    const onSearch = vi.fn()
    await renderWithRouter(
      <PeoplePage {...props} search={{ q: 'ngoc' }} onSearch={onSearch} />,
    )
    const box = screen.getByRole('searchbox')
    expect((box as HTMLInputElement).value).toBe('ngoc')
    fireEvent.change(box, { target: { value: ' hang ' } })
    expect(onSearch).not.toHaveBeenCalled()
    fireEvent.submit(box)
    expect(onSearch).toHaveBeenLastCalledWith('hang')
    fireEvent.change(box, { target: { value: '' } })
    expect(onSearch).toHaveBeenLastCalledWith('')
  })

  it('keeps what is typed while results load, and follows Back', async () => {
    function Page() {
      const [q, setQ] = useState<string>()
      return (
        <>
          <PeoplePage {...props} search={{ q }} />
          <button onClick={() => setQ('ngoc')}>results arrive</button>
          <button onClick={() => setQ(undefined)}>go back</button>
        </>
      )
    }
    await renderWithRouter(<Page />)
    const box = screen.getByRole<HTMLInputElement>('searchbox')
    fireEvent.change(box, { target: { value: 'ngoc' } })
    fireEvent.submit(box)
    fireEvent.change(box, { target: { value: 'ngoc tran' } })
    fireEvent.click(screen.getByText('results arrive'))
    expect(box.value).toBe('ngoc tran')
    fireEvent.click(screen.getByText('go back'))
    expect(box.value).toBe('')
  })

  it('says when no one matches', async () => {
    await renderWithRouter(
      <PeoplePage {...props} people={[]} search={{ q: 'ngocc' }} />,
    )
    expect(screen.getByText('No one matches “ngocc”.')).toBeTruthy()
  })

  it('says when there is no one with a role', async () => {
    await renderWithRouter(
      <PeoplePage {...props} people={[]} search={{ role: 'student' }} />,
    )
    expect(screen.getByText('No students yet.')).toBeTruthy()
  })

  it('offers more only when there are more', async () => {
    const { unmount } = await renderWithRouter(<PeoplePage {...props} />)
    expect(screen.queryByRole('link', { name: 'Show more' })).toBeNull()
    unmount()
    await renderWithRouter(
      <PeoplePage {...props} more search={{ role: 'student' }} />,
    )
    expect(
      screen.getByRole('link', { name: 'Show more' }).getAttribute('href'),
    ).toBe('/admin/people?role=student&page=2')
  })
})

describe('adding a teacher', () => {
  const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  const submit = () =>
    act(async () => {
      fireEvent.submit(screen.getByRole('form', { name: 'Add teacher' }))
    })

  it('shows the new password until Done', async () => {
    const onAddTeacher = vi.fn(async () => 'k7mp-x4ra')
    await renderWithRouter(
      <PeoplePage {...props} onAddTeacher={onAddTeacher} />,
    )
    await click('Add teacher')
    type('Name', ' Phạm Thu Trang ')
    type('Email', 'Trang@example.com')
    await submit()
    expect(onAddTeacher).toHaveBeenCalledWith({
      name: 'Phạm Thu Trang',
      email: 'Trang@example.com',
    })
    expect(
      screen.getByText(
        'Phạm Thu Trang can now sign in with trang@example.com.',
      ),
    ).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('k7mp-x4ra')
    await click('Done')
    expect(screen.queryByText('k7mp-x4ra')).toBeNull()
  })

  it('keeps what was typed when it fails', async () => {
    await renderWithRouter(
      <PeoplePage
        {...props}
        onAddTeacher={async () => {
          throw new Error('trang@example.com already has an account.')
        }}
      />,
    )
    await click('Add teacher')
    type('Name', 'Trang')
    type('Email', 'trang@example.com')
    await submit()
    expect(screen.getByRole('alert').textContent).toBe(
      'trang@example.com already has an account.',
    )
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Trang')
  })
})

describe("a person's account", () => {
  it('resets a password after asking', async () => {
    const onReset = vi.fn(async () => 'k7mp-x4ra')
    await renderWithRouter(
      <PeoplePage {...props} people={[ngoc]} onReset={onReset} />,
    )
    await click(ngoc.name)
    await click('Reset password')
    expect(onReset).not.toHaveBeenCalled()
    await click('Reset')
    expect(onReset).toHaveBeenCalledWith('s1')
    expect(screen.getByRole('status').textContent).toContain('k7mp-x4ra')
  })

  it('makes a student a teacher after asking', async () => {
    const onSetTeacher = vi.fn(async () => undefined)
    await renderWithRouter(
      <PeoplePage {...props} people={[ngoc]} onSetTeacher={onSetTeacher} />,
    )
    await click(ngoc.name)
    await click('Make teacher')
    expect(screen.getByText(`Make ${ngoc.name} a teacher?`)).toBeTruthy()
    await click('Make teacher')
    expect(onSetTeacher).toHaveBeenCalledWith('s1', true)
  })

  it('says why a role was not removed, and can try again', async () => {
    const message = `${hang.name} still has 2 classes. Give them to another teacher first.`
    await renderWithRouter(
      <PeoplePage
        {...props}
        people={[hang]}
        onSetTeacher={async () => {
          throw new Error(message)
        }}
      />,
    )
    await click(hang.name)
    await click('Remove teacher role')
    await click('Make student')
    expect(screen.getByRole('alert').textContent).toBe(message)
    expect(
      screen.getByRole('button', { name: 'Remove teacher role' }),
    ).toBeTruthy()
  })

  it('has no buttons for an admin', async () => {
    await renderWithRouter(
      <PeoplePage {...props} people={[{ ...hang, role: 'admin,teacher' }]} />,
    )
    await click(hang.name)
    expect(
      screen.getByText('Admin accounts are changed with the script.'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Reset password' })).toBeNull()
  })
})

describe('the admin menu', () => {
  it.each([
    ['/admin', 'Courses'],
    ['/admin/courses/c1', 'Courses'],
    ['/admin/classes', 'Classes'],
    ['/admin/classes/k1', 'Classes'],
    ['/admin/people', 'People'],
  ])('on %s marks %s', async (path, name) => {
    await renderWithRouter(
      <AdminLayout email="ada@example.com" onSignOut={() => undefined}>
        inside
      </AdminLayout>,
      path,
    )
    const current = within(screen.getByRole('navigation'))
      .getAllByRole('link')
      .filter((link) => link.hasAttribute('aria-current'))
    expect(current.map((link) => link.textContent)).toEqual([name])
  })
})
