import {
  foreignKey,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core'
import { users } from '../auth/schema'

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

// One row per user and card they have answered: the card's FSRS state, in
// ts-fsrs's fields (see src/lib/learning/scheduler.ts). Times are ms.
export const cardStates = sqliteTable(
  'card_states',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseId: text('course_id').notNull(),
    cardId: text('card_id').notNull(),
    due: integer('due').notNull(),
    stability: real('stability').notNull(),
    difficulty: real('difficulty').notNull(),
    // ts-fsrs `State` (0 new, 1 learning, 2 review, 3 relearning).
    state: integer('state').notNull(),
    // ts-fsrs `scheduleStatus`.
    status: text('status').notNull(),
    scheduledDays: integer('scheduled_days').notNull(),
    learningStep: integer('learning_step').notNull(),
    reps: integer('reps').notNull(),
    lapses: integer('lapses').notNull(),
    lastReview: integer('last_review'),
    // The student's local day (YYYY-MM-DD) of the first answer.
    firstDay: text('first_day').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.courseId, table.cardId] }),
    foreignKey({
      columns: [table.courseId, table.cardId],
      foreignColumns: [cards.courseId, cards.id],
    }),
    index('card_states_due').on(table.userId, table.courseId, table.due),
    index('card_states_first_day').on(
      table.userId,
      table.courseId,
      table.firstDay,
    ),
  ],
)

// One row per answer, never updated. The id comes from the browser, so a
// retried save is recognised.
export const reviews = sqliteTable(
  'reviews',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseId: text('course_id').notNull(),
    cardId: text('card_id').notNull(),
    reviewedAt: integer('reviewed_at').notNull(),
    // The student's local day (YYYY-MM-DD), days starting at 4 a.m.
    day: text('day').notNull(),
    // 1 Again, 3 Good.
    rating: integer('rating').notNull(),
    // What was typed; null when the answer was shown.
    answer: text('answer'),
    durationMs: integer('duration_ms').notNull(),
  },
  (table) => [
    index('reviews_user_course_day').on(
      table.userId,
      table.courseId,
      table.day,
    ),
    index('reviews_card').on(table.courseId, table.cardId),
  ],
)

// Better Auth's tables live with the auth code.
export * from '../auth/schema'
