import { expect, test } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithRouter } from '#/lib/testing/router'
import { Home } from './Home'

test('shows the product name and the ways in', async () => {
  await renderWithRouter(<Home />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Margin')
  expect(
    screen.getByRole('link', { name: 'Sign in' }).getAttribute('href'),
  ).toBe('/login')
  expect(
    screen.getByRole('link', { name: 'Join a class' }).getAttribute('href'),
  ).toBe('/join')
})
