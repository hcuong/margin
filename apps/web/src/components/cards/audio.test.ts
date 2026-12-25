import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fakeAudio } from '#/lib/testing/audio'
import { playAudio, stopAudio } from './audio'

let audio: ReturnType<typeof fakeAudio>
beforeEach(() => {
  audio = fakeAudio()
})
afterEach(() => {
  stopAudio()
  audio.restore()
})

describe('playAudio', () => {
  it('plays files one after another', () => {
    playAudio(['a.mp3', 'b.mp3'])
    expect(audio.played).toEqual(['/media/a.mp3'])
    audio.end()
    expect(audio.played).toEqual(['/media/a.mp3', '/media/b.mp3'])
    audio.end()
    expect(audio.played).toHaveLength(2)
  })
  it('skips a file that fails, once', async () => {
    audio.block()
    playAudio(['a.mp3', 'b.mp3'])
    audio.fail()
    await new Promise((resolve) => setTimeout(resolve))
    expect(audio.played).toEqual(['/media/a.mp3', '/media/b.mp3'])
  })
  it('plays nothing more after stopping', () => {
    playAudio(['a.mp3', 'b.mp3'])
    stopAudio()
    expect(audio.paused()).toBe(1)
    audio.end()
    expect(audio.played).toEqual(['/media/a.mp3'])
  })
  it('stops the last list when a new one starts', () => {
    playAudio(['a.mp3', 'b.mp3'])
    playAudio(['c.mp3'])
    expect(audio.paused()).toBe(1)
    expect(audio.played).toEqual(['/media/a.mp3', '/media/c.mp3'])
  })
  it('does nothing without files', () => {
    playAudio([])
    expect(audio.played).toEqual([])
  })
})
