# Classes: teachers, join codes and student accounts

Status: for approval · 2026-12-15 · local only

Part of `2026-12-14-classroom-cards-design.md` (roles, classes). Answers its
open question 1 (how students get accounts). Follows
`2026-12-15-study-loop-design.md`, which built studying for admins only. This
spec lets a teacher make a class, lets students join it with a code (signing
up with a username if they are new), and opens studying to them.

## Why

1. **Students can't study yet.** `canStudy` lets only admins in. Classes are
   what decide who studies which course.
2. **Accounts without email.** Many students have no email address they use.
   A username and password, made on the join page, is all they need.
3. **Every account belongs to a class.** Sign-up only happens through a join
   code, so strangers can't make accounts and every student starts in a class.

## Goals

1. **Teachers create classes**: a name, one course, new cards per day. Each
   class gets a join code and a join link.
2. **Students join with the code.** Signed in: one click. Not signed in: sign
   in, or make an account with a name, username and password.
3. **Usernames for students**, through Better Auth's `username` plugin.
   Admins and teachers keep signing in with email. One sign-in box takes
   either.
4. **Teachers look after their class**: see who joined, reset a student's
   password, remove a student, close joining, make a new code.
5. **Studying opens to class members**: `canStudy` becomes "is in a class
   using this course", and the class's new-cards-per-day setting is used.
6. **A home page** for signed-in users: their classes with a Study button, and
   links to teaching and admin pages for those roles.

## Non-goals

- The teacher's progress view (days active, streak, % right, hard words).
  The next spec, built on the `reviews` table.
- Email of any kind: email sign-up, verification, reset by email, adding an
  email to a student account.
- Students changing their own password or username. A teacher resets it.
- An admin screen for classes or users, changing roles in the app.
- Changing a class's course, archiving or deleting classes.
- Teachers creating student accounts for them, bulk import of students.
- A per-class day start hour (stays 4 a.m.).

## Anti-goals

- **Open sign-up.** No page or endpoint makes an account without a valid,
  open join code.
- **Teachers reaching beyond their classes.** A teacher sees and resets only
  students in their own classes, and never a teacher's or admin's password.
- **Test-only courses reaching students.** Real teachers can't pick them.
- **Guessable codes.** Codes are random, long enough, and lookups are rate
  limited.

## Approaches considered

1. **Join code, then sign in or sign up with a username** _(chosen)_. Least
   work for teachers, no email needed, and every account comes with a class.
2. **Teachers create student accounts and hand out passwords.** Works for
   young children, but it is a chore for every class and every lost slip of
   paper. Could be added later as a second way in.
3. **Email sign-up with verification.** Needs email sending we don't have, and
   students without email can't join. Rejected.

## Decisions made

- **Usernames:** 3–30 characters, `a–z`, `0–9`, `.` and `_`, starting with a
  letter or digit, stored lowercase, unique across the app. Taken → "That
  username is taken. Try `<suggestion>`." (the name with a number added).
- **Placeholder email:** Better Auth requires an email on every user, so a
  student's is `<username>@students.invalid` (`.invalid` is reserved; nothing
  can be sent there). Never shown.
- **Sign-in box: "Username or email".** Contains `@` → email sign-in,
  otherwise username sign-in. Same error for both: "Username or password is
  wrong."
- **Accounts are made on the server** with the admin plugin's `createUser`
  (as `pnpm user:create` does), only after the join code checks out. Better
  Auth's own sign-up stays disabled.
- **Join codes:** 8 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no
  `0/O`, `1/I/L`), shown as `ABCD-EFGH`. Typing is forgiving: case, spaces
  and dashes don't matter. Join link: `/join/ABCD-EFGH`.
- **Code lookups are rate limited** per IP (about 10 a minute), so codes
  can't be guessed by trying many.
- **Joining can be closed** by the teacher; a closed code says "This class
  isn't taking new students." **New code** replaces the old one at once.
- **Password reset by the teacher:** the app makes a temporary password (8
  characters from the code alphabet, lowercase, e.g. `k7m2-x9pq`), shows it
  once, and signs the student out everywhere. The teacher passes it on.
- **Removing a student** takes them out of the class only. Their account and
  progress stay (progress belongs to the student and the course).
- **New cards per day:** a class setting, 1–50, default 10. A student in
  several classes with the same course gets the highest.
- **Teachers' course list:** every course except test-only ones. A teacher
  who is also an admin sees test-only courses too, marked "test only", so we
  can try classes locally with the 4000-word deck.
- **Teacher accounts** come from the terminal:
  `pnpm user:create <email> --teacher` (combine with `--admin` for both).
- **Admins can still study any course** without a class, as now, at 10 new
  cards a day.

## How it works

### Data (one migration)

`users` gets the `username` plugin's `username` (unique) and
`display_username` columns (nullable: staff have none).

`classes`:

| Column        | Notes                           |
| ------------- | ------------------------------- |
| `id`          | random id                       |
| `name`        | e.g. "10A1 English"             |
| `teacher_id`  | → `users.id`                    |
| `course_id`   | → `courses.id`                  |
| `join_code`   | unique, stored without the dash |
| `joining`     | boolean, default true           |
| `new_per_day` | integer, default 10             |
| `created_at`  | ms                              |

`class_members`: `class_id` → `classes.id`, `user_id` → `users.id` (delete
cascades), `joined_at` (ms). Primary key `(class_id, user_id)`; index on
`user_id`.

### Code

- **Auth (`src/lib/auth/`)**: add the `username` plugin; `createUser` takes an
  optional username; `setPassword` finds a user by email or username;
  `isUsername`, `normalizeUsername` and `placeholderEmail` live here. Still
  imports nothing from classes or courses.
- **Classes (`src/lib/classes/`)**: plain functions on a D1 binding, tested
  with `createTestEnv()`: join codes (make, format, read back), create a
  class, list a teacher's classes with student counts, get a class with its
  students, look up a code, join, remove, set joining, new code, set new per
  day, and the teacher check (`isTeacherOf(userId, classId)`).
- **Study**: `canStudy(db, user, courseId)` becomes async: admins, or members
  of a class using the course. `NEW_PER_DAY` becomes `newPerDay(db, user,
courseId)`: the highest setting among the student's classes with that
  course, else 10.
- **Server functions** check roles and ownership themselves, as before. The
  join functions are the only ones callable signed out, and they are rate
  limited.

### Pages

**`/login`**: "Username or email" and password. After sign-in, the
`redirect` path if local, else `/`.

**`/`**, signed out: Margin, **Sign in**, **Join a class**.

**`/`**, signed in:

```
Margin                                      minh · Sign out
My classes
  10A1 English · Ms. Lan
  4000 Essential English Words 1           [ Study ]
Join another class: [ ABCD-EFGH ] [ Join ]
Teaching →        (teachers)
Admin →           (admins)
```

No classes and not staff: just the code box. Study goes to
`/study/$courseId`.

**`/join` and `/join/$code`**: enter a code (or it is filled from the link),
then:

```
Join 10A1 English
with Ms. Lan · 4000 Essential English Words 1

Signed in as minh:      [ Join ]

Not signed in:
  ( I have an account )  username or email, password → [ Sign in and join ]
  ( I'm new )            name, username, password ×2 → [ Create account and join ]
```

Unknown code → "No class has that code. Check it with your teacher."
Closed → "This class isn't taking new students." Already a member → straight
to `/`. Joined → `/`, with the class listed.

"I'm new" creates the account and the membership on the server, then the
browser signs in with the new username and password.

**`/teach`** (teachers): their classes, newest first, with course, student
count and code; **Create class** (name, course, new cards per day).

**`/teach/classes/$classId`** (the class's teacher only):

```
← Classes
10A1 English · 4000 Essential English Words 1
Join code  ABCD-EFGH   [ Copy link ]   [x] Joining open   [ New code ]
New cards per day  [ 10 ]  [ Save ]

Students (24)
  Name           Username     Joined
  Nguyễn Minh    minh         15 Dec   [ Reset password ] [ Remove ]
```

Reset password asks to confirm, then shows the temporary password once with
"Give this to Minh. They can't see it again here." Remove asks to confirm.

### Scripts

- `pnpm user:create <email> [--admin] [--teacher] [--remote] [--yes]`.
- `pnpm user:password <email-or-username> [--remote] [--yes]`.

## Testing

- Usernames: valid and invalid names, normalising, the placeholder email,
  suggestions when taken.
- Auth with `createTestEnv()`: create a student with a username, sign in by
  username and by email (staff), wrong password, the sign-up endpoint still
  refuses.
- Join codes: alphabet, format and forgiving read-back, uniqueness on clash.
- Classes: create, list with counts, join, join twice, closed code, new code
  invalidates the old, remove keeps progress, highest new-per-day wins.
- Access: a teacher can't see or change another teacher's class; reset is
  refused for a student outside their classes and for staff; `canStudy` for
  member, non-member, removed member, admin.
- The join functions refuse signed-out sign-up with a bad or closed code, and
  are rate limited.
- Pages: render tests for the home page per role, the join page's three
  states, the teacher class page.
- By hand: make a teacher, create a class on the test course, join from a
  private window as a new student, study, reset the student's password, sign
  in with the new one.

## Left to the builder

- How the rate limit is kept (Workers rate-limiting binding or a D1 table),
  as long as it works locally and across isolates.
- Whether the username plugin's own checks run under the admin `createUser`;
  if not, ours (`normalizeUsername`, `isUsername`) run first.
- Exact layouts within the existing look.

## Open questions

None blocking.
