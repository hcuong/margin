import { describe, expect, it } from 'vitest'
import { contentTypeFor } from './content-type'

describe('contentTypeFor', () => {
  it.each([
    ['x.MP3', 'audio/mpeg'],
    ['x.ogg', 'audio/ogg'],
    ['x.wav', 'audio/wav'],
    ['x.m4a', 'audio/mp4'],
    ['x.jpg', 'image/jpeg'],
    ['x.jpeg', 'image/jpeg'],
    ['x.png', 'image/png'],
    ['x.gif', 'image/gif'],
    ['x.webp', 'image/webp'],
    ['x.svg', 'image/svg+xml'],
    ['x.bin', 'application/octet-stream'],
    ['noextension', 'application/octet-stream'],
  ])('%s -> %s', (file, type) => {
    expect(contentTypeFor(file)).toBe(type)
  })
})
