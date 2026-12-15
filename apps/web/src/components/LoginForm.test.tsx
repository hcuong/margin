import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { LoginForm } from './LoginForm'
import type { SignInResult } from '#/lib/auth/sign-in'

async function submit(result: SignInResult) {
  const onSignIn = vi.fn(() => Promise.resolve(result))
  const onSignedIn = vi.fn()
  render(<LoginForm onSignIn={onSignIn} onSignedIn={onSignedIn} />)
  fireEvent.change(screen.getByLabelText('Username or email'), {
    target: { value: ' Ada@Example.com ' },
  })
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'correct horse' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  return { onSignIn, onSignedIn }
}

describe('LoginForm', () => {
  it('signs in with the trimmed email and moves on', async () => {
    const { onSignIn, onSignedIn } = await submit('ok')
    expect(onSignIn).toHaveBeenCalledWith('Ada@Example.com', 'correct horse')
    await vi.waitFor(() => expect(onSignedIn).toHaveBeenCalled())
  })

  it('never says which of the two was wrong', async () => {
    const { onSignedIn } = await submit('wrong')
    expect(
      await screen.findByText('Username or password is wrong.'),
    ).toBeTruthy()
    expect(onSignedIn).not.toHaveBeenCalled()
  })

  it('asks to wait after too many tries', async () => {
    await submit('too-many')
    expect(
      await screen.findByText('Too many tries, wait a minute.'),
    ).toBeTruthy()
  })

  it('has a message for anything else', async () => {
    await submit('error')
    expect(
      await screen.findByText('Something went wrong. Try again.'),
    ).toBeTruthy()
  })
})
