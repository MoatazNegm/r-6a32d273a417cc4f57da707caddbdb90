# lib/stageChange.js

```
laterStageRefusal(stored, sent, facts) -> null | { to: string }
keepArrivedCount(stored, sent, facts) -> undefined   (may write sent.inCount and sent.looseMark)
keepCounts(stored, sent) -> undefined                (may write sent.inCount, sent.passedOn and sent.looseMark)
```

- `stored`: the piece as it is stored: `{ id, text, stage, count, price, inCount?, passedOn?, ... }`. Any field may be missing.
- `sent`: the values the write stores over it: only the changed fields, or a whole piece. Any field may be missing.
- `facts`: supplied by the caller, not part of this module:
  - `arrived(piece) -> number`: units of the piece that arrived. With a count (`inCount + passedOn`) it gives the count;
    without one it gives `count` for a piece whose stage alone tells that it arrived, else 0.
  - `owes(piece) -> boolean`: an amount is due for the piece.
  - `loose(piece) -> boolean`: the piece carries a link that points to nothing.

The caller first asks `laterStageRefusal` for every changed piece. One refusal: nothing is written at all. Otherwise it calls, for every piece, `keepArrivedCount`, and then stores `sent`:
one caller merges it over `stored`; the other replaces `stored` by it, and calls `keepCounts` just before `keepArrivedCount`.

## Samples
`facts` as in `test/current.test.js`; the stored piece has `count: 4` and is due, unless said otherwise.

| # | stored | sent | `laterStageRefusal` | `sent` after `keepArrivedCount` |
|---|---|---|---|---|
| 1 | `{ stage: 'P_IN' }` | `{ stage: 'P_READY' }` | `null` | `{ stage: 'P_READY', inCount: 4 }` |
| 2 | `{ stage: 'P_HELD' }` | `{ stage: 'P_ASKED', inCount: null }` | `null` | `{ stage: 'P_ASKED', inCount: 4 }` |
| 3 | `{ stage: 'P_IN', inCount: 3 }` | `{ stage: 'P_USED' }` | `null` | unchanged |
| 4 | `{ stage: 'P_IN' }` | `{ stage: 'P_SHELF' }` | `null` | unchanged |
| 5 | `{ stage: 'P_ASKED' }` | `{ stage: 'P_READY' }` | `{ to: 'P_READY' }` | not called |
| 6 | `{ stage: 'P_ASKED' }` | `{ stage: ' p_in-work ' }` | `{ to: 'P_IN_WORK' }` | not called |
| 7 | `{ stage: 'P_ASKED', inCount: 1 }` | `{ stage: 'P_BUILT' }` | `null` | unchanged |
| 8 | `{ stage: 'P_ASKED' }`, nothing due | `{ stage: 'P_GONE' }` | `null` | unchanged |
| 9 | `{ stage: 'P_READY' }` | `{ stage: 'P_GONE' }` | `null` | unchanged |
| 10 | `{ stage: 'P_IN' }`, link to nothing | `{ stage: 'P_USED' }` | `null` | `{ stage: 'P_USED', inCount: 4, looseMark: true }` |
| 11 | `{ stage: 'P_IN' }` | `{ price: 5 }` | `null` | unchanged |
| 12 | `{ stage: 'P_ASKED' }` | `{ stage: 'P_HELD' }` | `{ to: 'P_HELD' }` | not called |

| # | stored | sent | `sent` after `keepCounts` |
|---|---|---|---|
| 13 | `{ stage: 'P_IN', inCount: 3 }` | `{ stage: 'P_USED' }` | `{ stage: 'P_USED', inCount: 3 }` |
| 14 | `{ stage: 'P_ASKED', inCount: 1, passedOn: 2, looseMark: true }` | `{ stage: 'P_ASKED', inCount: null }` | `{ stage: 'P_ASKED', inCount: null, passedOn: 2, looseMark: true }` |
| 15 | `{ stage: 'P_IN' }` | `{ stage: 'P_IN' }` | unchanged |
