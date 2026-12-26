import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ClassTeacher } from './ClassTeacher'

const huy = { id: 'huy', name: 'Lê Quang Huy', login: 'huy@example.com' }

function show(props: Partial<Parameters<typeof ClassTeacher>[0]> = {}) {
  const onChange = vi.fn(async () => undefined)
  render(
    <ClassTeacher
      name="Nguyễn Thị Minh Hằng"
      next={{ testOnly: false, teachers: [huy] }}
      onChange={onChange}
      {...props}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Change' }))
  return onChange
}
const choose = () =>
  act(async () => {
    fireEvent.change(screen.getByLabelText('New teacher'), {
      target: { value: 'huy' },
    })
    fireEvent.submit(screen.getByRole('form'))
  })

describe('ClassTeacher', () => {
  it('gives the class to the teacher chosen', async () => {
    const onChange = show()
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
    expect(save.disabled).toBe(true)
    await choose()
    expect(onChange).toHaveBeenCalledWith('huy')
    expect(screen.getByText('Teacher: Nguyễn Thị Minh Hằng')).toBeTruthy()
  })

  it('explains when no one can take it', () => {
    show({ next: { testOnly: true, teachers: [] } })
    expect(screen.getByText(/must also be an admin/)).toBeTruthy()
    expect(screen.getByText('No other teacher can take it.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })

  it('says when it fails', async () => {
    show({
      onChange: async () => {
        throw new Error("This teacher can't take this class.")
      },
    })
    await choose()
    expect(screen.getByRole('alert').textContent).toBe(
      "This teacher can't take this class.",
    )
  })
})
