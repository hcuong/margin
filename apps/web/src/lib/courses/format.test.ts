import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { courseJsonSchema, courseSchema } from './format'

const HASH = 'a'.repeat(64)

function card(overrides: Record<string, unknown> = {}) {
  return {
    id: 'guid-1',
    word: 'arrive',
    meaning: 'to get to a place',
    example: 'We arrived late.',
    exampleWord: 'arrived',
    meaningWord: null,
    translation: null,
    ipa: null,
    wordAudio: null,
    meaningAudio: null,
    exampleAudio: null,
    image: null,
    ...overrides,
  }
}

function course(overrides: Record<string, unknown> = {}) {
  return {
    format: 1,
    id: 'my-course',
    title: 'My course',
    language: 'en',
    translation: null,
    license: 'Own work',
    testOnly: false,
    cards: [card()],
    ...overrides,
  }
}

function failingPaths(input: unknown): string[] {
  const result = courseSchema.safeParse(input)
  if (result.success) return []
  return result.error.issues.map((issue) => issue.path.join('.'))
}

test('a valid course with all optionals null parses', () => {
  expect(courseSchema.safeParse(course()).success).toBe(true)
})

test('a card with media and optional values parses', () => {
  const full = card({
    meaning: 'to get to a [place]',
    meaningWord: 'place',
    translation: 'đến',
    ipa: '/əˈraɪv/',
    wordAudio: `${HASH}.mp3`,
    meaningAudio: `${HASH}.ogg`,
    exampleAudio: `${HASH}.mp3`,
    image: `${HASH}.jpg`,
  })
  const result = courseSchema.safeParse(
    course({ translation: 'vi', cards: [full] }),
  )
  expect(result.success).toBe(true)
})

test.each([
  ['format: 2', { format: 2 }, 'format'],
  ['id: Bad Id', { id: 'Bad Id' }, 'id'],
  ['license: empty', { license: '' }, 'license'],
  ['cards: empty', { cards: [] }, 'cards'],
  ['unknown key foo', { foo: 1 }, ''],
])('rejects %s', (_name, overrides, path) => {
  expect(failingPaths(course(overrides))).toContain(path)
})

test('rejects an unknown key on a card', () => {
  expect(failingPaths(course({ cards: [card({ foo: 1 })] }))).toContain(
    'cards.0',
  )
})

test('rejects exampleWord that is not in the example', () => {
  const input = course({
    cards: [card({ example: 'We arrived.', exampleWord: 'leave' })],
  })
  expect(failingPaths(input)).toContain('cards.0.exampleWord')
})

test('rejects meaningWord that is not in the meaning', () => {
  const input = course({ cards: [card({ meaningWord: 'zz' })] })
  expect(failingPaths(input)).toContain('cards.0.meaningWord')
})

test('rejects a media name that is not a hashed file name', () => {
  const input = course({ cards: [card({ wordAudio: 'abc.mp3' })] })
  expect(failingPaths(input)).toContain('cards.0.wordAudio')
})

test('rejects two cards with the same id', () => {
  const input = course({ cards: [card(), card()] })
  expect(failingPaths(input)).toContain('cards.1.id')
})

test('course.schema.json is up to date with the zod schema', () => {
  const onDisk: unknown = JSON.parse(
    readFileSync('src/lib/courses/course.schema.json', 'utf8'),
  )
  expect(onDisk).toEqual(courseJsonSchema())
})
