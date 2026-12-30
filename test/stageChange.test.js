import test from 'node:test';
import assert from 'node:assert/strict';
import { laterStageRefusal, keepArrivedCount, keepCounts } from '../lib/stageChange.js';

const ARRIVED = ['P_IN', 'P_HELD', 'P_SHELF'];
const LATER = ['P_READY', 'P_IN_WORK', 'P_BUILT', 'P_USED', 'P_EMPTY', 'P_GONE'];
const NINE = [...ARRIVED, ...LATER];

const counted = (p) => (Number(p.inCount) || 0) + (Number(p.passedOn) || 0);
const facts = {
  arrived: (p) => counted(p) || (ARRIVED.includes(p.stage) ? p.count : 0),
  owes: (p) => p.price > 0,
  loose: (p) => p.link === 'nothing',
};
const piece = (extra = {}) => ({ id: 'a', text: 'thing', stage: 'P_IN', count: 4, price: 50, ...extra });
const boom = () => { throw new Error('boom'); };
const says = (arrived, owes = true, loose = false) => ({ arrived: () => arrived, owes: () => owes, loose: () => loose });

// [number, stored extra, sent, refusal, sent afterwards (null: keepArrivedCount is not called)]
const samples = [
  [1, { stage: 'P_IN' }, { stage: 'P_READY' }, null, { stage: 'P_READY', inCount: 4 }],
  [2, { stage: 'P_HELD' }, { stage: 'P_ASKED', inCount: null }, null, { stage: 'P_ASKED', inCount: 4 }],
  [3, { stage: 'P_IN', inCount: 3 }, { stage: 'P_USED' }, null, { stage: 'P_USED' }],
  [4, { stage: 'P_IN' }, { stage: 'P_SHELF' }, null, { stage: 'P_SHELF' }],
  [5, { stage: 'P_ASKED' }, { stage: 'P_READY' }, { to: 'P_READY' }, null],
  [6, { stage: 'P_ASKED' }, { stage: ' p_in-work ' }, { to: 'P_IN_WORK' }, null],
  [7, { stage: 'P_ASKED', inCount: 1 }, { stage: 'P_BUILT' }, null, { stage: 'P_BUILT' }],
  [8, { stage: 'P_ASKED', price: 0 }, { stage: 'P_GONE' }, null, { stage: 'P_GONE' }],
  [9, { stage: 'P_READY' }, { stage: 'P_GONE' }, null, { stage: 'P_GONE' }],
  [10, { stage: 'P_IN', link: 'nothing' }, { stage: 'P_USED' }, null, { stage: 'P_USED', inCount: 4, looseMark: true }],
  [11, { stage: 'P_IN' }, { price: 5 }, null, { price: 5 }],
  [12, { stage: 'P_ASKED' }, { stage: 'P_HELD' }, { to: 'P_HELD' }, null],
];

for (const [n, extra, sent, refusal, after] of samples) {
  test(`sample ${n}`, () => {
    const stored = piece(extra);
    const before = { ...stored };
    const s = { ...sent };
    assert.deepStrictEqual(laterStageRefusal(stored, s, facts), refusal);
    assert.deepStrictEqual(s, sent);
    if (after) {
      assert.equal(keepArrivedCount(stored, s, facts), undefined);
      assert.deepStrictEqual(s, after);
    }
    assert.deepStrictEqual(stored, before);
  });
}

const kept = [
  [13, { stage: 'P_IN', inCount: 3 }, { stage: 'P_USED' }, { stage: 'P_USED', inCount: 3 }],
  [14, { stage: 'P_ASKED', inCount: 1, passedOn: 2, looseMark: true }, { stage: 'P_ASKED', inCount: null },
    { stage: 'P_ASKED', inCount: null, passedOn: 2, looseMark: true }],
  [15, { stage: 'P_IN' }, { stage: 'P_IN' }, { stage: 'P_IN' }],
];

for (const [n, extra, sent, after] of kept) {
  test(`sample ${n}`, () => {
    const stored = piece(extra);
    const before = { ...stored };
    const s = { ...sent };
    assert.equal(keepCounts(stored, s), undefined);
    assert.deepStrictEqual(s, after);
    assert.deepStrictEqual(stored, before);
  });
}

const notPlain = () => [undefined, null, 5, 'P_READY', true, [], new Map(), new (class A {})(), () => {}];

test('the stage counts as changed only for plain objects and an own stage field', () => {
  const open = says(0, true);
  const ready = piece({ stage: 'P_ASKED' });
  for (const bad of notPlain()) {
    const sent = bad !== null && typeof bad === 'object' || typeof bad === 'function' ? Object.assign(bad, { stage: 'P_READY' }) : bad;
    assert.equal(laterStageRefusal(ready, sent, open), null);
    assert.equal(laterStageRefusal(bad, { stage: 'P_READY' }, open), null);
  }
  assert.equal(laterStageRefusal(ready, Object.create({ stage: 'P_READY' }), open), null);
  const inherited = Object.create({ stage: 'P_USED' });
  keepArrivedCount(piece(), inherited, says(4));
  assert.deepEqual(Object.keys(inherited), []);
  const bare = Object.assign(Object.create(null), { stage: 'P_READY' });
  assert.deepStrictEqual(laterStageRefusal(ready, bare, open), { to: 'P_READY' });
  keepArrivedCount(piece(), bare, says(4));
  assert.equal(bare.inCount, 4);
});

test('the same value is no change', () => {
  for (const stage of ['P_ASKED', 'p_used', undefined]) {
    const sent = { stage };
    assert.equal(laterStageRefusal(piece({ stage }), sent, says(0)), null);
    keepArrivedCount(piece({ stage }), sent, says(4));
    assert.deepStrictEqual(sent, { stage });
  }
});

test('the sent and stored stages are compared in plain spelling', () => {
  for (const stage of NINE) {
    const spelled = `  ${stage.toLowerCase().replaceAll('_', ' - ')}\t`;
    assert.deepStrictEqual(laterStageRefusal(piece({ stage: 'P_ASKED' }), { stage }, says(0)), { to: stage });
    assert.deepStrictEqual(laterStageRefusal(piece({ stage: 'P_ASKED' }), { stage: spelled }, says(0)), { to: stage });
    for (const to of NINE) {
      assert.equal(laterStageRefusal(piece({ stage: spelled }), { stage: to }, says(0)), null);
    }
  }
  assert.deepStrictEqual(laterStageRefusal(piece({ stage: 'P_ASKED' }), { stage: 'p  - in--work' }, says(0)), { to: 'P_IN_WORK' });
});

test('a stage that is not a text or not one of the nine is no known stage', () => {
  for (const stage of [undefined, null, 1, ['P_READY'], { toString: () => 'P_READY' }, new String('P_READY'), Symbol('P_READY'), '', 'P__IN', 'P_ASKED', 'PIN']) {
    assert.equal(laterStageRefusal(piece({ stage: 'P_ASKED' }), { stage }, says(0)), null);
  }
  for (const stored of [{}, { stage: null }, { stage: 7 }, { stage: ['P_IN'] }, { stage: 'other' }]) {
    assert.deepStrictEqual(laterStageRefusal(stored, { stage: 'P_USED' }, says(0)), { to: 'P_USED' });
  }
});

test('refused only without a finite arrived number above 0 and with owes exactly true', () => {
  const stored = piece({ stage: 'P_ASKED' });
  const sent = { stage: 'P_USED' };
  for (const arrived of [0, -1, NaN, Infinity, -Infinity, '4', 4n, null, undefined, {}]) {
    assert.deepStrictEqual(laterStageRefusal(stored, sent, says(arrived)), { to: 'P_USED' });
  }
  for (const arrived of [1, 0.5]) assert.equal(laterStageRefusal(stored, sent, says(arrived)), null);
  for (const owes of [false, 1, 'true', {}, null, undefined]) {
    assert.equal(laterStageRefusal(stored, sent, { arrived: () => 0, owes: () => owes }), null);
  }
});

test('owes is asked only when all the other points hold', () => {
  let asked = 0;
  const spy = (arrived) => ({ arrived: () => arrived, owes: (p) => { asked += 1; assert.equal(p, stored); return true; } });
  let stored = piece({ stage: 'P_ASKED' });
  laterStageRefusal(stored, { price: 1 }, spy(0));
  laterStageRefusal(stored, { stage: 'P_ASKED' }, spy(0));
  laterStageRefusal(stored, { stage: 'P_OTHER' }, spy(0));
  laterStageRefusal(stored, { stage: 'P_USED' }, spy(2));
  stored = piece({ stage: 'P_READY' });
  laterStageRefusal(stored, { stage: 'P_USED' }, spy(0));
  assert.equal(asked, 0);
  stored = piece({ stage: 'P_ASKED' });
  laterStageRefusal(stored, { stage: 'P_USED' }, spy(0));
  assert.equal(asked, 1);
});

test('only the three exact arrived stages leave the count unwritten', () => {
  for (const stage of ARRIVED) {
    const sent = { stage };
    keepArrivedCount(piece({ stage: 'P_ASKED' }), sent, says(4, true, true));
    assert.deepStrictEqual(sent, { stage });
  }
  for (const stage of [...LATER, 'p_in', ' P_HELD', 'P-SHELF', 'P_ASKED', 'other', '', null, undefined, 3]) {
    const sent = { stage, inCount: 99, price: 1 };
    keepArrivedCount(piece(), sent, says(4));
    assert.deepStrictEqual(sent, { stage, inCount: 4, price: 1 });
  }
});

test('stored counts must both read as 0', () => {
  for (const zero of [undefined, null, 0, '0', '', 'x', NaN, false, [], {}, Symbol('n'), Object.create(null), { valueOf: boom }]) {
    for (const field of ['inCount', 'passedOn']) {
      const sent = { stage: 'P_USED' };
      keepArrivedCount(piece({ [field]: zero }), sent, says(4));
      assert.deepStrictEqual(sent, { stage: 'P_USED', inCount: 4 });
    }
  }
  for (const some of [1, -1, '2', true, [3], 5n, Infinity]) {
    for (const field of ['inCount', 'passedOn']) {
      const sent = { stage: 'P_USED' };
      keepArrivedCount(piece({ [field]: some }), sent, says(4, true, true));
      assert.deepStrictEqual(sent, { stage: 'P_USED' });
    }
  }
});

test('nothing is written without a finite arrived number above 0', () => {
  for (const arrived of [0, -2, NaN, Infinity, '4', null, undefined]) {
    const sent = { stage: 'P_USED' };
    keepArrivedCount(piece(), sent, says(arrived, true, true));
    assert.deepStrictEqual(sent, { stage: 'P_USED' });
  }
});

test('the loose mark is written only for exactly true', () => {
  for (const loose of [false, 1, 'true', null, undefined]) {
    const sent = { stage: 'P_USED', looseMark: 'kept' };
    keepArrivedCount(piece(), sent, says(2, true, loose));
    assert.deepStrictEqual(sent, { stage: 'P_USED', looseMark: 'kept', inCount: 2 });
  }
});

test('facts that throw or are missing cause no error', () => {
  const throwing = { arrived: boom, owes: boom, loose: boom };
  for (const f of [throwing, {}, undefined, null]) {
    const sent = { stage: 'P_USED' };
    assert.equal(laterStageRefusal(piece({ stage: 'P_ASKED' }), sent, f), null);
    keepArrivedCount(piece(), sent, f);
    assert.deepStrictEqual(sent, { stage: 'P_USED' });
  }
  assert.deepStrictEqual(laterStageRefusal(piece({ stage: 'P_ASKED' }), { stage: 'P_USED' }, { arrived: boom, owes: () => true }), { to: 'P_USED' });
  const sent = { stage: 'P_USED' };
  keepArrivedCount(piece(), sent, { arrived: () => 4, loose: boom });
  assert.deepStrictEqual(sent, { stage: 'P_USED', inCount: 4 });
});

test('a count that cannot be read at all reads as 0', () => {
  const stored = piece();
  Object.defineProperty(stored, 'inCount', { get: boom, enumerable: true });
  const sent = { stage: 'P_USED' };
  keepArrivedCount(stored, sent, says(4));
  assert.deepStrictEqual(sent, { stage: 'P_USED', inCount: 4 });
  const whole = { stage: 'P_USED' };
  keepCounts(stored, whole);
  assert.deepStrictEqual(whole, { stage: 'P_USED' });
});

test('keepCounts copies own stored fields only where sent has none of its own', () => {
  const mark = { any: 'value' };
  const stored = { stage: 'P_IN', inCount: undefined, passedOn: 'two', looseMark: mark, price: 5 };
  const sent = {};
  keepCounts(stored, sent);
  assert.deepStrictEqual(Object.keys(sent), ['inCount', 'passedOn', 'looseMark']);
  assert.equal(sent.inCount, undefined);
  assert.equal(sent.passedOn, 'two');
  assert.equal(sent.looseMark, mark);
  for (const value of [0, null, undefined]) {
    const own = { inCount: value, passedOn: value, looseMark: value };
    keepCounts({ inCount: 1, passedOn: 2, looseMark: true }, own);
    assert.deepStrictEqual(own, { inCount: value, passedOn: value, looseMark: value });
  }
  const none = {};
  keepCounts(Object.create({ inCount: 1, passedOn: 2, looseMark: true }), none);
  keepCounts({}, none);
  assert.deepStrictEqual(none, {});
});

test('keepCounts does nothing unless both are plain objects', () => {
  for (const bad of notPlain()) {
    const sent = {};
    const stored = bad !== null && typeof bad === 'object' || typeof bad === 'function' ? Object.assign(bad, { inCount: 1 }) : bad;
    keepCounts(stored, sent);
    assert.deepStrictEqual(sent, {});
    if (bad !== null && typeof bad === 'object') {
      delete bad.inCount;
      keepCounts({ inCount: 1 }, bad);
      assert.equal(Object.hasOwn(bad, 'inCount'), false);
    } else {
      assert.equal(keepCounts({ inCount: 1 }, bad), undefined);
    }
  }
});

test('only spaces and - are joined as one _ in the plain spelling', () => {
  const stored = piece({ stage: 'P_ASKED' });
  for (const gap of ['\t', '\n', '\r\n', '\u00a0', ' \t']) {
    assert.equal(laterStageRefusal(stored, { stage: `P_IN${gap}WORK` }, says(0)), null);
  }
  assert.deepStrictEqual(laterStageRefusal(stored, { stage: '\n p_in - work \t' }, says(0)), { to: 'P_IN_WORK' });
});
