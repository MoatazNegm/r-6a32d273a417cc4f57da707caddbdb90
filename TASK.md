# Task: a piece that arrived stays counted when its stage changes; a piece that never arrived gets no stage of an arrived one

Read `CONTRACT.md`. Write the three functions of `lib/stageChange.js` (as delivered they do nothing) and add tests in `test/stageChange.test.js`.

## The fault (reproduce it first)
Some stored pieces have no count: that they arrived is told by their stage alone (`P_IN`, `P_HELD`, `P_SHELF`). A write that gives such a piece another
stage wipes out the only proof. And a piece that never arrived can be given a stage that only an arrived piece can have.
And a write that replaces a whole piece wipes out a stored count when the count is left out.
Write these first as tests: samples 1, 5 and 13 of `CONTRACT.md`. They must fail on the code as delivered.

## What it must do
A write **changes the stage** when `stored` and `sent` are both plain objects, `sent` has a field `stage` of its own, and its value is not the same (`!==`) as `stored.stage`.
When the write does not change the stage, `laterStageRefusal` returns `null` and `keepArrivedCount` does nothing.

**Arrived stages:** `P_IN`, `P_HELD`, `P_SHELF`. **Later stages:** `P_READY`, `P_IN_WORK`, `P_BUILT`, `P_USED`, `P_EMPTY`, `P_GONE`.
Only a piece that arrived can have one of these nine.

### 1. `laterStageRefusal(stored, sent, facts)`
Returns `{ to }` (the sent stage in its plain spelling) when all of these hold, otherwise `null`:
- the sent stage is one of the nine;
- the stored stage is none of the nine (a missing or unknown stage is none of them);
- `facts.arrived(stored)` is not a finite number above 0;
- `facts.owes(stored)` is `true`.

Here both stages are compared in their **plain spelling**: trimmed, in capitals, each run of spaces and `-` as one `_` (`' p_in-work '` is `P_IN_WORK`). A stage that is not a text is no known stage.
Ask `facts.owes` only when all the other points hold.

### 2. `keepArrivedCount(stored, sent, facts)`
Called when nothing refuses the write any more. Returns nothing. When the write changes the stage, and
- the sent stage is not **exactly** one of the three arrived stages (`'p_in'` is another value, so the count is written),
- `stored.inCount` and `stored.passedOn` both read as 0 (`Number(value) || 0`), and
- `facts.arrived(stored)` is a finite number above 0,

then `sent.inCount` becomes that number, whatever `sent.inCount` was; and when `facts.loose(stored)` is `true`, `sent.looseMark` becomes `true`.
In every other case `sent` is not touched. This holds for any new stage: a later one, an earlier one, an unknown one.

### 3. `keepCounts(stored, sent)`
Called, before `keepArrivedCount`, only by a write that replaces the whole piece, also when the stage does not change. Returns nothing. For each of `inCount`, `passedOn` and `looseMark`:
when `stored` has the field as its own and `sent` does not, `sent` gets the stored value as it is. A field that `sent` has, with any value (also `0`, `null` or `undefined`), stays as sent.
When `stored` or `sent` is not a plain object, nothing happens.

### 4. All three
- `stored` is never changed. No field of `sent` other than `inCount`, `passedOn` and `looseMark` is ever changed.
- A `facts` function that throws, or a value that cannot be read as a number, causes no error: it counts as "not arrived", "owes nothing", "not loose", 0.

## Must stay as it is
- `test/current.test.js`, the names and place of the three exports. No imports in `lib/stageChange.js`.
- The stage texts and the field names `stage`, `inCount`, `passedOn`, `looseMark`, written out exactly like this (they are replaced when the module is put in place). Do not name `TASK.md` or `CONTRACT.md` in the code.

## Success
- `npm test` passes, with your tests for each point above and every sample of `CONTRACT.md`.
- Hidden tests check the same rules, also with other `facts`.

## Report
REPRODUCED or NOT-REPRODUCED, the test output before and after, the number of tests.
