// Saves answers in the background, in order. A failed save is retried for as
// long as the page is open; after the second failure the page is told, so it
// can stop the session until saving works again.

import type { Grade } from '#/lib/learning/grade'

export type PendingReview = {
  /** Made in the browser, so a retried save is recognised by the server. */
  id: string
  cardId: string
  grade: Grade
  answer: string | null
  quickCheck: boolean
  durationMs: number
}

export type SaverStatus = { pending: number; failed: boolean }

/** 1 s, 2 s, 4 s, then every 5 s. */
const defaultDelay = (attempt: number) => Math.min(1000 * 2 ** attempt, 5000)

export class ReviewSaver {
  private queue: PendingReview[] = []
  private running = false
  private closed = false
  private failed = false

  constructor(
    private save: (review: PendingReview) => Promise<unknown>,
    private options: {
      retryDelay?: (attempt: number) => number
      onChange?: (status: SaverStatus) => void
    } = {},
  ) {}

  status(): SaverStatus {
    return { pending: this.queue.length, failed: this.failed }
  }

  add(review: PendingReview) {
    this.queue.push(review)
    this.changed()
    void this.run()
  }

  /** Starts (or resumes) saving. Call when the page mounts. */
  open() {
    this.closed = false
    void this.run()
  }

  /** Stops saving; pending reviews wait for `open`. Call on unmount. */
  close() {
    this.closed = true
  }

  private changed() {
    this.options.onChange?.(this.status())
  }

  private async run() {
    if (this.running) return
    this.running = true
    let attempt = 0
    while (this.queue.length > 0 && !this.closed) {
      try {
        await this.save(this.queue[0])
        this.queue.shift()
        attempt = 0
        this.failed = false
        this.changed()
      } catch {
        attempt++
        if (attempt >= 2 && !this.failed) {
          this.failed = true
          this.changed()
        }
        const delay = (this.options.retryDelay ?? defaultDelay)(attempt - 1)
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
    }
    this.running = false
  }
}
