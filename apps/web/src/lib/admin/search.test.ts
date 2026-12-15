import { describe, expect, it } from 'vitest'
import { cardSearch, cardsSearch } from './search'

describe('cardsSearch', () => {
  it('keeps good values', () => {
    expect(cardsSearch({ q: 'afr', page: 3, hidden: true })).toEqual({
      q: 'afr',
      page: 3,
      hidden: true,
    })
  })

  it('drops defaults and bad values', () => {
    expect(cardsSearch({})).toEqual({})
    expect(cardsSearch({ q: '', page: 1, hidden: false })).toEqual({})
    expect(cardsSearch({ q: 5, page: -2, hidden: 'yes' })).toEqual({})
    expect(cardsSearch({ page: 2.5 })).toEqual({})
  })

  it('reads a page given as text', () => {
    expect(cardsSearch({ page: '4' })).toEqual({ page: 4 })
  })
})

describe('cardSearch', () => {
  it('keeps only hidden', () => {
    expect(cardSearch({ hidden: true, q: 'x' })).toEqual({ hidden: true })
    expect(cardSearch({})).toEqual({})
  })
})
