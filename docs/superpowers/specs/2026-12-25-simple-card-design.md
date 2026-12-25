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
5. **Give teachers some typed answers** to look at, without grading or forcing
   the student.

## Non-goals

- Hard and Easy buttons. Hard is often pressed for a forgotten word, and both
  make the question less simple than "did I remember it?"
- Accepting typos.
- New sentences for a word, new activity types.
- The teacher's progress view (the next feature).

## The card

The front, top to bottom:

1. An optional text box. It comes first so that it doesn't move when a phone's
   keyboard opens, and the next three stay in view while typing.
2. The picture, a little smaller on a phone while the text box is in use.
3. The translation.
4. A large hint: the first and last letters (`a _ _ _ _ k`; words of up to 3
   letters show only the first).
5. The meaning and the example, with the word blanked.

The back:

1. The word, IPA and ▶.
2. If the student typed something, what they typed with ✓ or ✗. They still
   choose the button themselves. A wrong answer is shown above the right one,
   lined up letter by letter, with the differences underlined and a gap for a
   missing letter. It is compared with the closest accepted form: `arived` with
   `arrived`.
3. The picture and the translation.
4. The meaning and the example, both with ▶, and the word marked in the example.

Everything is centered except the meaning and the example, which are sentences.
Each side starts scrolled to the top.

The app's header is hidden during a session. In its place, ✕ beside the progress
bar goes back to Today without asking, since every answer is saved as it is
given. If the last ones are still being saved, Start waits for them.

A bar at the bottom of the screen holds what is left ("16 new · 2 learning ·
0 review", the current card's kind in bold) above the buttons: **Show answer** on
the front, **Again** and **Good** on the back. "Learning" is cards that came back
after Again. The hint is in the text color: red would look like an error, and
purple means Vietnamese.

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

When the back opens, the word plays, then the meaning, then the example (about
8 seconds together in the current course). The buttons work right away, and
pressing one stops the sound. Missing or blocked audio never stops the student.

### Quick check

About 1 in 10 **due reviews**, picked at random when the session starts, says
"Try typing this one". Everything else is the same card: typing can be skipped,
the back says whether a typed answer was right, and the student chooses Again or
Good.

What they typed is saved, with a mark that the card asked for it, so a teacher
can later see how students really write the words. Never on new words, or on a
card coming back in the same session.

_Considered and dropped:_ the app grading these cards, and checking only words
the student is confident about. Both add rules for little gain.

### Keys and phones

Where nothing else is decided, follow Anki.

- Front: Enter shows the answer, typed or not.
- Back: `1` is Again, `2` is Good, and Enter or Space is Good, as in Anki. A key
  held down from the front is ignored, so it can't grade the card by accident.
- The text box is ready to type in on every card, on a phone too.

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
studied" stays reliable, but "% right" does not. The answers typed in quick
checks give the teacher a second look: a student who always presses Good but
types the words wrong, or never types, stands out.

## Data and rules

- `saveReview` takes the student's rating and what they typed, if anything.
- An answer is saved when Again or Good is pressed, not when the answer is shown.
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
- Server: the rating sent is the one kept; a retried save still counts once.
- Study page: optional typing, both buttons, keys, sound order and stopping,
  studying with no audio.
- By hand: a full session on phone and laptop widths, in light and dark mode.

## Open questions

1. Is 1 in 10 the right rate? Decide after playing step 5.
