import { expect, test } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Home } from './Home'

test('shows the product name', () => {
  render(<Home />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Margin')
})

test('says what is coming', () => {
  render(<Home />)
  expect(screen.getByText('Classroom cards are coming.')).toBeTruthy()
})
