import { z } from 'zod'

/** Media files are named `<sha256 hex>.<lowercase extension>`. */
export const MEDIA_NAME = /^[0-9a-f]{64}\.[a-z0-9]+$/

const text = z.string().min(1)
const optionalText = text.nullable()
const optionalMedia = z.string().regex(MEDIA_NAME).nullable()

const cardShape = z.strictObject({
  id: text,
  word: text,
  meaning: text,
  example: text,
  exampleWord: text,
  meaningWord: optionalText,
  translation: optionalText,
  ipa: optionalText,
  wordAudio: optionalMedia,
  meaningAudio: optionalMedia,
  exampleAudio: optionalMedia,
  image: optionalMedia,
})

/** Structure only. Refinements are not expressible in JSON Schema. */
const courseShape = z.strictObject({
  format: z.literal(1),
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: text,
  language: text,
  translation: optionalText,
  license: text,
  testOnly: z.boolean(),
  cards: z.array(cardShape).min(1),
})

export const courseSchema = courseShape.superRefine((course, ctx) => {
  const seen = new Set<string>()
  course.cards.forEach((card, index) => {
    if (!card.example.includes(card.exampleWord)) {
      ctx.addIssue({
        code: 'custom',
        path: ['cards', index, 'exampleWord'],
        message: 'exampleWord must appear in example',
      })
    }
    if (card.meaningWord !== null && !card.meaning.includes(card.meaningWord)) {
      ctx.addIssue({
        code: 'custom',
        path: ['cards', index, 'meaningWord'],
        message: 'meaningWord must appear in meaning',
      })
    }
    if (seen.has(card.id)) {
      ctx.addIssue({
        code: 'custom',
        path: ['cards', index, 'id'],
        message: 'card id must be unique',
      })
    }
    seen.add(card.id)
  })
})

export type Course = z.infer<typeof courseSchema>
export type CourseCard = Course['cards'][number]

/** JSON Schema of the structure, for the Python pipeline to validate against. */
export function courseJsonSchema(): object {
  return z.toJSONSchema(courseShape)
}
