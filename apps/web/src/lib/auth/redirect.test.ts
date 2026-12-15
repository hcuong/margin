import { describe, expect, it } from 'vitest'
import { safeRedirect } from './redirect'

describe('safeRedirect', () => {
  it('keeps a local path with its query', () => {
    expect(safeRedirect('/admin/courses/x?page=2')).toBe(
      '/admin/courses/x?page=2',
    )
  })

  it('falls back to /admin for anything else', () => {
    for (const value of [
      undefined,
      '',
      'admin',
      'https://evil.example/',
      '//evil.example/',
      '/\\evil.example/',
      '/\tevil',
      42,
    ]) {
      expect(safeRedirect(value)).toBe('/admin')
    }
  })
})
