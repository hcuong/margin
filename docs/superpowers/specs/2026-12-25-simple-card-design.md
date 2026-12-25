# Simple card: remember, reveal, Again or Good

Status: approved · 2026-12-25

Changes how a student studies a card. Replaces these parts of
`2026-12-15-study-loop-design.md`: the open view, required typing, automatic
grading of every answer, and the summary's wording. Everything else there
(days, streaks, the 100-review cap, background saving) stays.

## Why

Cuong played the first version. The first four screens were only a word and a
**Next** button: nothing to do, and nothing saying that typing comes next.
Typing every answer is also slow, especially on a phone.

## Goals

1. **One kind of card.** New words and reviews work the same way.
2. **Always something to do:** try to remember, then look.
3. **Typing is optional.**
4. **Students hear every word** without looking for a play button.
5. **Stay honest:** a few random cards are graded by the app.

## Non-goals

- Hard and Easy buttons. Hard is often pressed for a forgotten word, and both
  make the question less simple than "did I remember it?"
- Accepting typos or pointing out wrong letters.
- New sentences for a word, new activity types.
- The teacher's progress view (the next feature).

## The card

**Front:** "New word" (new words only), the meaning and the example with the
word blanked, the translation, the first-letter hint, an optional text box and
**Show answer**.

**Back:** the word, IPA, the meaning, the example with the word marked, the
translation, the picture, ▶ buttons, then **Again** and **Good**. If the student
typed something, it also says whether that was right. They still choose the
button themselves.

- **Again:** the card comes back 3 cards later, until it gets Good.
- **Good:** done for today. The scheduler picks the next day.

### New words

The student guesses first, or just presses Show answer.

**Again on the first look at a new word is not saved.** The student had never
seen it, so it says nothing about their memory. Saving it would mark the word as
hard for good. From our scheduler, days between reviews when every later answer
is Good:

| First Again on a new word | Days between reviews |
| ------------------------- | -------------------- |
| Not saved _(chosen)_      | 3, 15, 62, 210       |
| Saved                     | 3, 4, 10, 27         |

Good on the first look is saved: they already knew it. If the student leaves
before answering the word again, it is simply still new next time.

### Sound

When the back opens, the word plays, then the example (typically about 4
seconds together in the current course). The buttons work right away, and
pressing one stops the sound. Missing or blocked audio never stops the student.

### Quick check

About 1 in 10 **due reviews**, picked at random when the session starts, must be
typed. The front says "Quick check: type this one", with **Check** and
**I don't know**.

- The app grades it with the existing rules (`grade.ts`): right is Good, wrong
  or "I don't know" is Again. The back shows the result and **Next**.
- Never on new words, or on a card coming back in the same session.
- A missed one comes back as a normal card.

### Keys and phones

Where nothing else is decided, follow Anki.

- Front: Enter shows the answer, typed or not. In a quick check, Enter checks,
  and does nothing while the box is empty.
- Back: `1` is Again, `2` is Good, and Enter or Space is Good, as in Anki. A key
  held down from the front is ignored, so it can't grade the card by accident.
- On a phone, the keyboard opens only when the student taps the box, except in
  a quick check. On a laptop the box is ready to type in.

## Summary

First looks at new words don't count as missed; otherwise every session would
end with a long list of failures.

```
Done! 12 reviews · 10 new words
10 of 12 remembered the first time
Missed: arrive, harm
```

## What we give up

Students grade themselves, so someone can press Good on everything. "Days
studied" stays reliable, but "% right" from normal cards does not. Quick checks
are the fair measure, so they are marked in the review log and a teacher's
"% right" should use only those.

## Data and rules

- `saveReview` takes the student's rating and, if they typed, the text. For a
  quick check the server ignores the rating and grades the text itself.
- An answer is saved when a button is pressed (for a quick check, on Check or
  I don't know), not when the answer is shown.
- `reviews` gets one new column, `quick_check` (yes/no, default no), in a new
  migration. It comes with the quick check step.
- `session.ts` loses the `open` view. A step knows whether it is a first look at
  a new word and whether it is a quick check.
- The admin card page shows the front and back only.

## Steps

Built in one go, then reviewed together.

1. This document.
2. Learning rules and saving, with tests. The old screen keeps working on top.
3. The new card: front, back, optional typing, buttons, keys, summary.
4. Sound.
5. Quick check.

## Testing

- `session`: a new word's first Again is not saved and comes back 3 later; first
  Good is saved; quick checks are only picked from due reviews; the summary
  leaves out first looks.
- Server: the rating sent is the one kept, except in a quick check; a retried
  save still counts once.
- Study page: optional typing, both buttons, keys, sound order and stopping,
  studying with no audio.
- By hand: a full session on phone and laptop widths, in light and dark mode.

## Open questions

1. Is 1 in 10 the right rate? Decide after playing step 5.
