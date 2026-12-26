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
    // What was typed; null when nothing was.
    answer: text('answer'),
    durationMs: integer('duration_ms').notNull(),
    // Whether the card asked the student to type, so the teacher can compare
    // `answer` with the word. The rating is still the student's own.
    quickCheck: integer('quick_check', { mode: 'boolean' })
      .notNull()
      .default(false),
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

// What a student has chosen for a course. No row until they change something,
// so everyone else follows the default (src/lib/learning/new-words.ts).
export const studySettings = sqliteTable(
  'study_settings',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseId: text('course_id')
      .notNull()
      .references(() => courses.id),
    newPerDay: integer('new_per_day').notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.courseId] })],
)

// A teacher's class: one course and a join code.
export const classes = sqliteTable('classes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  teacherId: text('teacher_id')
    .notNull()
    .references(() => users.id),
  courseId: text('course_id')
    .notNull()
    .references(() => courses.id),
  // Upper case, no dash (shown as ABCD-EFGH).
  joinCode: text('join_code').notNull().unique(),
  // Whether new students can join with the code.
  joining: integer('joining', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at').notNull(),
  // When the class was put away; null while in use. Joining stays closed, and
  // its students can go on studying.
  archivedAt: integer('archived_at'),
})

export const classMembers = sqliteTable(
  'class_members',
  {
    classId: text('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: integer('joined_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.classId, table.userId] }),
    index('class_members_user').on(table.userId),
  ],
)

// Better Auth's tables live with the auth code.
export * from '../auth/schema'
