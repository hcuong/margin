import { expect, test } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Home } from './Home'

test('shows the product name', () => {
  render(<Home />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Margin')
})
