# False Pass

**Find the misconceptions your math quiz can't see.**

![The False Pass page: a quiz marked 8 out of 8 under the headline Full marks. Wrong idea.](docs/hero.png)

**[Try it live](https://mmrksmm.github.io/false-pass/)** or [watch the 46-second demo](https://mmrksmm.github.io/false-pass/docs/demo.mp4).

A student who believes "longer decimals are bigger" can get 8 out of 8 on a decimals quiz, if every longer decimal on it happens to be the bigger one. The grade says "understood". It isn't true, and nobody finds out.

False Pass borrows an idea from software. *Mutation testing* checks a test suite by planting bugs in the code and seeing whether the tests notice. False Pass plants misconceptions in imaginary students, sits them through your worksheet, and shows you who passes anyway.

## What it does

1. **Audits.** Paste a worksheet, one question per line. Up to 22 imaginary students answer it, each following one misconception documented in math education research.
2. **Repairs.** It searches for the smallest number changes that expose every hidden misconception, keeping the question type and rough difficulty. If number changes can't do it, it suggests a new question.
3. **Explains.** It prints an answer key that says what each wrong answer probably means: "32 for 75 − 47: takes the smaller digit from the bigger one".

It runs in the browser with no account, no server and no AI calls. No student data is involved at any point.

## What we found

`npm run eval` reproduces all of this (output in [eval/results.txt](eval/results.txt)).

**Published exercises.** In OpenStax *Prealgebra 2e*, section 1.3, subtraction questions 159–170 never need regrouping, so a student who always subtracts the smaller digit from the bigger scores 12/12. All of 159–182 avoid borrowing across a zero, so a student who can't do it scores 24/24. Two changed questions fix each set. The other three sets we checked (order of operations, ordering decimals, adding fractions) were sound or nearly so. We checked these sets only, not whole chapters.

**Random sheets.** 500 eight-question sheets per topic:

| Topic | A misconception scores 100% | One isn't clearly caught | Average repair |
|---|---|---|---|
| Comparing decimals | 18.2% | 66.0% | 1.6 swaps, 0.4 new questions |
| Comparing fractions | 7.8% | 30.6% | 1.3 swaps |
| Subtracting 3-digit numbers | 72.8% | 95.6% | 1.8 swaps |
| Order of operations | 9.2% | 70.6% | 1.4 new questions |

Every sheet could be repaired. Random sheets are not teacher-made sheets: this shows how easily chance leaves a gap, not how often teachers do.

## Run it

```
npm test          # engine tests, no dependencies to install
npm run eval      # reproduce the numbers above
npm start         # http://localhost:8080 (needs Python)
```

## How it works

`engine.js` parses each line with exact rational arithmetic. Each misconception is a small function that returns the answer such a student would write, or `null` when the belief isn't in play. A misconception is *unseen* with 0 wrong answers, *looks like a slip* with 1, and *caught* with 2 or more. Repair is a greedy search over one- and two-digit edits; an edit is rejected if it makes the question odd, much harder, or hides a misconception that was already caught.

To add a misconception, add one entry to `STUDENTS` and one line to the tests.

## Limits

- 22 misconceptions, arithmetic only. No word problems, algebra or geometry yet.
- Real students are less consistent than imaginary ones.
- "Two wrong answers means caught" is our judgement call, set by `NEED` in `engine.js`.
- Not yet trialled with teachers.

## Prior work

Brown and Burton's BUGGY (1978) modelled students' subtraction bugs as procedures. Steinle and Stacey's Decimal Comparison Test showed how to pick items that separate misconceptions. Prasad, Greenman, Nelson and Krishnamurthi's *Conceptual Mutation Testing* (2024) used misconception-based mutants for programming problems. False Pass turns the same idea on a worksheet a teacher already has. Full references are in the app and in `SOURCES`.

## Credits

Built for ConstructEd 2026 with Claude Code (Anthropic), which wrote the code, tests and text. Exercise numbers in `samples.js` come from OpenStax *Prealgebra 2e*. Student portraits are [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT, see `people/LICENSE`). Code is MIT licensed.
