// What a write may do when it changes the stage of a stored piece.

const ARRIVED = ['P_IN', 'P_HELD', 'P_SHELF'];
const NINE = [...ARRIVED, 'P_READY', 'P_IN_WORK', 'P_BUILT', 'P_USED', 'P_EMPTY', 'P_GONE'];
const COUNT_FIELDS = ['inCount', 'passedOn', 'looseMark'];

// The result of read(), or the fallback when it throws.
const safely = (read, fallback) => {
  try {
    return read();
  } catch {
    return fallback;
  }
};

const isPlain = (value) => safely(() => {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}, false);

const changesStage = (stored, sent) => isPlain(stored) && isPlain(sent)
  && safely(() => Object.hasOwn(sent, 'stage') && sent.stage !== stored.stage, false);

const spelled = (stage) => (typeof stage === 'string' ? stage.trim().toUpperCase().replace(/[ -]+/g, '_') : null);

const countOf = (stored, field) => safely(() => Number(stored[field]) || 0, 0);

// The number of arrived units, or 0 when facts gives no finite number above 0.
const arrivedOf = (stored, facts) => safely(() => {
  const units = facts.arrived(stored);
  return Number.isFinite(units) && units > 0 ? units : 0;
}, 0);

export const laterStageRefusal = (stored, sent, facts) => {
  if (!changesStage(stored, sent)) return null;
  const to = safely(() => spelled(sent.stage), null);
  if (!NINE.includes(to)) return null;
  if (NINE.includes(safely(() => spelled(stored.stage), null))) return null;
  if (arrivedOf(stored, facts) > 0) return null;
  return safely(() => facts.owes(stored) === true, false) ? { to } : null;
};

export const keepArrivedCount = (stored, sent, facts) => {
  if (!changesStage(stored, sent)) return;
  if (ARRIVED.includes(sent.stage)) return;
  if (countOf(stored, 'inCount') !== 0 || countOf(stored, 'passedOn') !== 0) return;
  const units = arrivedOf(stored, facts);
  if (units === 0) return;
  sent.inCount = units;
  if (safely(() => facts.loose(stored) === true, false)) sent.looseMark = true;
};

export const keepCounts = (stored, sent) => {
  if (!isPlain(stored) || !isPlain(sent)) return;
  for (const field of COUNT_FIELDS) {
    safely(() => {
      if (Object.hasOwn(stored, field) && !Object.hasOwn(sent, field)) sent[field] = stored[field];
    });
  }
};
