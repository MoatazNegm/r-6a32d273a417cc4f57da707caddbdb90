import test from 'node:test';
import assert from 'node:assert/strict';
import { laterStageRefusal, keepArrivedCount } from '../lib/stageChange.js';

// A stand-in for what the caller supplies.
const counted = (p) => (Number(p.inCount) || 0) + (Number(p.passedOn) || 0);
const facts = {
  arrived: (p) => counted(p) || (['P_IN', 'P_HELD', 'P_SHELF'].includes(p.stage) ? p.count : 0),
  owes: (p) => p.price > 0,
  loose: (p) => p.link === 'nothing',
};
const piece = (extra = {}) => ({ id: 'a', text: 'thing', stage: 'P_IN', count: 4, price: 50, ...extra });

test('a write that does not change the stage is left alone', () => {
  const sent = { price: 60 };
  assert.equal(laterStageRefusal(piece(), sent, facts), null);
  keepArrivedCount(piece(), sent, facts);
  assert.deepEqual(sent, { price: 60 });
});

test('a counted piece keeps what is sent', () => {
  const sent = { stage: 'P_USED' };
  assert.equal(laterStageRefusal(piece({ inCount: 3 }), sent, facts), null);
  keepArrivedCount(piece({ inCount: 3 }), sent, facts);
  assert.deepEqual(sent, { stage: 'P_USED' });
});

test('from one arrived stage to another nothing is written', () => {
  const sent = { stage: 'P_SHELF' };
  keepArrivedCount(piece(), sent, facts);
  assert.deepEqual(sent, { stage: 'P_SHELF' });
});
