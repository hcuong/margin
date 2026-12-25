// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestEnv } from '#/lib/testing/cf-env'
import type { MarginEnv } from '#/lib/testing/cf-env'
import { serveMedia } from './serve'

const NAME = `${'a'.repeat(64)}.mp3`
const CACHE = 'public, max-age=31536000, immutable'

const signedIn = async () => true
const signedOut = async () => false

describe('serveMedia', () => {
  let ctx: Awaited<ReturnType<typeof createTestEnv>>
  let env: MarginEnv
  let gets: string[]
  // The real local R2 bucket, with every `get` recorded.
  let bucket: R2Bucket

  beforeEach(async () => {
    ctx = await createTestEnv()
    env = ctx.env
    gets = []
    bucket = new Proxy(env.MEDIA, {
      get(target, prop) {
        if (prop === 'get') {
          return (key: string) => {
            gets.push(key)
            return target.get(key)
          }
        }
        const value = Reflect.get(target, prop, target)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
  })
  afterEach(async () => {
    await ctx.dispose()
  })

  it('serves a stored file for the student’s own browser to keep', async () => {
    const bytes = new Uint8Array([1, 2, 3, 4])
    await env.MEDIA.put(`media/${NAME}`, bytes, {
      httpMetadata: { contentType: 'audio/mpeg', cacheControl: CACHE },
    })
    const stored = await env.MEDIA.head(`media/${NAME}`)

    const res = await serveMedia(bucket, NAME, signedIn)

    expect(res.status).toBe(200)
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes)
    expect(res.headers.get('Content-Type')).toBe('audio/mpeg')
    expect(res.headers.get('Cache-Control')).toBe(
      'private, max-age=31536000, immutable',
    )
    expect(res.headers.get('ETag')).toBe(stored?.httpEtag)
    expect(gets).toEqual([`media/${NAME}`])
  })

  it('refuses signed-out visitors without reading the bucket', async () => {
    await env.MEDIA.put(`media/${NAME}`, new Uint8Array([1]))
    const res = await serveMedia(bucket, NAME, signedOut)
    expect(res.status).toBe(401)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(gets).toEqual([])
  })

  it('returns 404 for a well-formed name that is not stored', async () => {
    const res = await serveMedia(bucket, `${'b'.repeat(64)}.mp3`, signedIn)
    expect(res.status).toBe(404)
    expect(gets).toHaveLength(1)
  })

  it.each(['../x', `${'A'.repeat(64)}.mp3`, 'x'])(
    'returns 404 for %s without reading the bucket',
    async (file) => {
      const res = await serveMedia(bucket, file, signedIn)
      expect(res.status).toBe(404)
      expect(gets).toEqual([])
    },
  )
})
