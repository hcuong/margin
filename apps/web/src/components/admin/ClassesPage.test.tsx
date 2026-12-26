import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { TeacherClass } from '#/lib/classes/queries'
import { renderWithRouter } from '#/lib/testing/router'
import { ClassesPage } from './ClassesPage'

const cls = (extra: Partial<TeacherClass> = {}): TeacherClass => ({
  id: 'k1',
  name: '7A2 English',
  teacherName: 'Nguyễn Thị Minh Hằng',
  courseId: 'c',
  courseTitle: 'School Words 1',
  joinCode: 'ABCDEFGH',
  joining: true,
  studentCount: 45,
  createdAt: 1,
  archivedAt: null,
  ...extra,
})

describe('ClassesPage', () => {
  it('lists each class with its teacher, course and size', async () => {
    await renderWithRouter(<ClassesPage classes={[cls()]} />)
    const row = screen.getByRole('listitem')
    expect(row.textContent).toContain('Nguyễn Thị Minh Hằng')
    expect(row.textContent).toContain('School Words 1')
    expect(row.textContent).toContain('45 students')
    expect(
      screen.getByRole('link', { name: '7A2 English' }).getAttribute('href'),
    ).toBe('/admin/classes/k1')
    expect(screen.queryByText(/Archived/)).toBeNull()
  })

  it('keeps archived classes apart', async () => {
    await renderWithRouter(
      <ClassesPage classes={[cls({ name: '9A1', archivedAt: 5 })]} />,
    )
    expect(screen.getByText('No classes in use.')).toBeTruthy()
    expect(screen.getByText('9A1').closest('details')?.textContent).toContain(
      'Archived (1)',
    )
  })

  it('says when there are none', async () => {
    await renderWithRouter(<ClassesPage classes={[]} />)
    expect(
      screen.getByText('No classes yet. Teachers create them.'),
    ).toBeTruthy()
  })
})
