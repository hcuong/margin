// Card sound: one thing plays at a time. Playing something new, or `stopAudio`,
// ends what was playing. Sound that is missing or blocked is skipped.
export const mediaUrl = (file: string) => `/media/${file}`

let current: HTMLAudioElement | null = null

export function stopAudio() {
  const audio = current
  current = null
  audio?.pause()
}

/** Plays the files one after another. */
export function playAudio(files: string[]) {
  stopAudio()
  if (files.length === 0) return
  // One element for the whole list: phones only let a tap start one, and then
  // allow that same one to go on.
  const audio = new window.Audio()
  current = audio
  const playFrom = (index: number) => {
    if (current !== audio) return
    if (index >= files.length) {
      current = null
      return
    }
    let moved = false
    const next = () => {
      if (moved) return
      moved = true
      playFrom(index + 1)
    }
    audio.onended = next
    audio.onerror = next
    audio.src = mediaUrl(files[index])
    // `play` also rejects when `stopAudio` interrupts it; `playFrom` sees that.
    Promise.resolve(audio.play()).catch(next)
  }
  playFrom(0)
}
