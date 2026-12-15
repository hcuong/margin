import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core'

export const courses = sqliteTable('courses', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  language: text('language').notNull(),
  translation: text('translation'),
  license: text('license').notNull(),
  testOnly: integer('test_only', { mode: 'boolean' }).notNull(),
  format: integer('format').notNull(),
  importedAt: integer('imported_at').notNull(),
})

export const cards = sqliteTable(
  'cards',
  {
    courseId: text('course_id')
      .notNull()
      .references(() => courses.id),
    // Anki note guid.
    id: text('id').notNull(),
    // Index in course.json.
    position: integer('position').notNull(),
    word: text('word').notNull(),
    meaning: text('meaning').notNull(),
    example: text('example').notNull(),
    exampleWord: text('example_word').notNull(),
    meaningWord: text('meaning_word'),
    translation: text('translation'),
    ipa: text('ipa'),
    wordAudio: text('word_audio'),
    meaningAudio: text('meaning_audio'),
    exampleAudio: text('example_audio'),
    image: text('image'),
    hidden: integer('hidden', { mode: 'boolean' }).notNull().default(false),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.courseId, table.id] }),
    index('cards_course_hidden_position').on(
      table.courseId,
      table.hidden,
      table.position,
    ),
  ],
)

// Better Auth's tables live with the auth code.
export * from '../auth/schema'
