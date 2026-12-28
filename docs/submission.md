# False Pass

**Tagline:** Mutation testing for math worksheets: find the misconceptions your quiz can't see.

## The problem

A student believes longer decimals are bigger. On this quiz they answer 0.5 < 0.75, 0.61 > 0.3 and 0.46 > 0.1, and score 8 out of 8. Every answer is right and the idea behind them is wrong. The gradebook records "understood", the class moves on, and the misconception goes with them.

This is not rare. Steinle and Stacey's research at the University of Melbourne put "longer is larger" thinking at roughly a quarter of the students they tested across Years 5 to 10, and higher in the youngest years.

Most tools try to fix the student. We looked at the instrument. If a quiz cannot tell understanding from a lucky rule, its grades cannot either, and that is one way grades can hold steady while readiness falls.

## What it does

Software engineers have a way to check whether their tests are any good. They plant bugs on purpose and see if the tests notice. It is called mutation testing.

False Pass does this to a worksheet. You paste your questions, and up to 22 imaginary students sit it, each following one misconception documented in education research. You then see:

- **Who passes anyway.** Each student's full paper, answered and marked.
- **The smallest fix.** Which one or two numbers to change so the misconception shows. For example, 268 − 106 becomes 200 − 106.
- **An answer key that explains wrong answers.** "106 for 200 − 106: takes the smaller digit from the bigger one."

It runs in the browser. No account, no student data, no AI calls, so a teacher can use it today without asking anyone's permission.

## How we tested it

**On a published textbook.** In section 1.3 of OpenStax *Prealgebra 2e*, subtraction questions 159 to 170 never need regrouping. A student who always takes the smaller digit from the bigger one scores 12/12. The full set, 159 to 182, never requires borrowing across a zero, so a student who can't do that scores 24/24. Two changed questions fix either set. The three other sets we checked were sound or nearly so. We checked those sets only, not whole chapters.

**On 2,000 random sheets.** Among random eight-question sheets, at least one misconception scored 100% on 18% of decimal comparison sheets, 8% of fraction comparison sheets, 9% of order of operations sheets and 73% of three-digit subtraction sheets. Every sheet could be repaired, usually with one or two changes. Random sheets are not teacher-made ones, so this shows how easily chance leaves a gap, not how often teachers do.

Both results are reproducible with `npm run eval`.

## How it is built

Plain JavaScript with no dependencies. Each misconception is a small function that returns the answer that student would write, using exact fractions. Repair is a search over small number edits. It rejects any edit that makes a question odd, much harder, or hides a misconception that was already caught.

We chose rules over a language model on purpose. A teacher has to be able to trust the verdict, and here every verdict can be checked by hand.

## Challenges

- **False alarms.** Early versions asked a class learning hundredths to compare thousandths. Misconceptions now count only when the sheet is already in their territory.
- **Some gaps can't be fixed by changing numbers.** If only one question tests an idea, the tool suggests a new one instead.
- **One wrong answer proves little.** We call a misconception caught only after two wrong answers that fit it. That threshold is a judgement call, and we say so.

## Limits and what's next

It covers arithmetic only, and it has not been trialled with teachers yet. The next steps, in order:

1. **Teacher trial.** Ask 5 to 10 teachers to bring a worksheet they have already used. Measure how many sheets have a gap the teacher agrees matters, and how many suggested swaps they would accept unchanged. If they reject most swaps, the repair rules need work before anything else.
2. **Check against real papers.** Compare the predicted wrong answers with anonymised student work, and drop any misconception that does not show up.
3. **Linear equations**, then a simple format so teachers can add misconceptions they see in class.

## Prior work

The idea stands on Brown and Burton's BUGGY (1978), Steinle and Stacey's Decimal Comparison Test, and Conceptual Mutation Testing for programming problems (Prasad, Greenman, Nelson and Krishnamurthi, 2024). We did not find a tool that audits and repairs a teacher's own math worksheet this way.

## AI use

Built with Claude Code (Anthropic), which did the research, design, code, tests and writing. Student portraits are Microsoft Fluent Emoji (MIT). The product itself uses no AI.

**Built with:** javascript, html, css, node.js
