// A first guess at how long today's cards take. `reviews.duration_ms` will
// let us check it.
const SECONDS_PER_REVIEW = 10
const SECONDS_PER_NEW_CARD = 30

export function estimateMinutes(reviews: number, fresh: number): number {
  return Math.ceil(
    (reviews * SECONDS_PER_REVIEW + fresh * SECONDS_PER_NEW_CARD) / 60,
  )
}
