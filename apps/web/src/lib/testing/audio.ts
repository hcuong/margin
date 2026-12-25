// A stand-in for `window.Audio`, which jsdom can't play.
export function fakeAudio() {
  const original = window.Audio
  const played: string[] = []
  let last: FakeAudio | null = null
  let paused = 0
  let blocked = false

  class FakeAudio {
    src = ''
    onended: (() => void) | null = null
    onerror: (() => void) | null = null
    play() {
      last = this
      played.push(this.src)
      return blocked ? Promise.reject(new Error('blocked')) : Promise.resolve()
    }
    pause() {
      paused++
    }
  }
  window.Audio = FakeAudio as unknown as typeof window.Audio

  return {
    played,
    paused: () => paused,
    /** The current file reaches its end. */
    end: () => last?.onended?.(),
    /** The current file can't be loaded. */
    fail: () => last?.onerror?.(),
    block: () => {
      blocked = true
    },
    restore: () => {
      window.Audio = original
    },
  }
}
