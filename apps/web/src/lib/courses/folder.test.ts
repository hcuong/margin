import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readCourseFolder } from './folder'

const sha = (bytes: Uint8Array) =>
  createHash('sha256').update(bytes).digest('hex')

const audio = new TextEncoder().encode('fake audio bytes')
const audioName = `${sha(audio)}.mp3`

const baseCard = {
  id: 'g1',
  word: 'cat',
  meaning: 'a small animal',
  example: 'The cat sat.',
  exampleWord: 'cat',
  meaningWord: null,
  translation: null,
  ipa: null,
  wordAudio: audioName,
  meaningAudio: null,
  exampleAudio: null,
  image: null,
}

const course = {
  format: 1,
  id: 'demo',
  title: 'Demo',
  language: 'en',
  translation: null,
  license: 'test-only',
  testOnly: true,
  cards: [baseCard],
}

describe('readCourseFolder', () => {
  let dir: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'margin-folder-'))
    await mkdir(join(dir, 'media'))
  })
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('accepts a valid folder', async () => {
    await writeFile(join(dir, 'course.json'), JSON.stringify(course))
    await writeFile(join(dir, 'media', audioName), audio)

    const result = await readCourseFolder(dir)
    expect(result.problems).toEqual([])
    expect(result.course.id).toBe('demo')
  })

  it('reports a missing file and a hash mismatch in one call', async () => {
    const wrongBytes = new TextEncoder().encode('other bytes')
    const mismatched = `${sha(audio)}.png`
    const missing = `${'a'.repeat(64)}.mp3`
    const data = {
      ...course,
      cards: [
        { ...baseCard, wordAudio: mismatched, image: null },
        { ...baseCard, id: 'g2', wordAudio: missing },
      ],
    }
    await writeFile(join(dir, 'course.json'), JSON.stringify(data))
    await writeFile(join(dir, 'media', mismatched), wrongBytes)

    const { problems } = await readCourseFolder(dir)
    expect(problems).toEqual([
      `media hash mismatch: ${mismatched}`,
      `media file missing: ${missing}`,
    ])
  })

  it('reports schema problems with their paths', async () => {
    const data = {
      ...course,
      cards: [{ ...baseCard, exampleWord: 'dog', wordAudio: null }],
    }
    await writeFile(join(dir, 'course.json'), JSON.stringify(data))

    const { problems } = await readCourseFolder(dir)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('cards.0.exampleWord')
  })

  it('reports invalid JSON as one problem without throwing', async () => {
    await writeFile(join(dir, 'course.json'), '{ not json')

    const { problems } = await readCourseFolder(dir)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('course.json')
  })

  it('reports a missing course.json as one problem', async () => {
    const { problems } = await readCourseFolder(dir)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('course.json')
  })
})
