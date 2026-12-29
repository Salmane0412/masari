const assert = require('node:assert/strict');
const { rank, session } = require('../weak.js');

const today = '2026-12-29';
const ids = choices => choices.map(choice => choice.g);
assert.deepEqual(rank({}, today), []);
assert.deepEqual(session(null, today, 5), { choices: [], groups: [] });

const errors = Object.freeze({
  2: Object.freeze({ n: 4, ok: 1, last: '2026-12-27' }),
  3: Object.freeze({ n: 4, ok: 0, last: '2026-12-27' }),
  4: Object.freeze({ n: 4, ok: 0, last: '2026-12-27' }),
  5: Object.freeze({ n: 4, ok: 0, last: '2026-12-28' }),
  6: Object.freeze({ n: 5, ok: 1, last: today }),
  7: Object.freeze({ n: 4 }),
  8: Object.freeze({ n: 4, ok: 2, last: '2026-12-28' }),
  9: Object.freeze({ n: 7, ok: 1, last: '2026-12-28', lastOk: today }),
  12: Object.freeze({ n: 1, ok: 0, last: null }),
});

const ranked = rank(errors, today);
assert.deepEqual(ids(ranked), [9, 6, 5, 3, 4, 2, 7, 12]);
assert.deepEqual(ranked.find(choice => choice.g === 7), {
  g: 7, n: 4, ok: null, last: null, lastOk: null, reason: 'عدد الأخطاء: 4',
});
assert.ok(ranked.find(choice => choice.g === 6).reason.includes('اليوم'));
assert.deepEqual(rank(errors, today), ranked);
assert.deepEqual(rank({ 4: errors[4], 3: errors[3] }, today).map(choice => choice.g), [3, 4]);

assert.deepEqual(session(errors, today, 0), { choices: [], groups: [] });
const one = session(errors, today, 1);
assert.deepEqual(ids(one.choices), [6]);
assert.deepEqual(one.groups, [{ from: 6, to: 6 }]);

const short = session(errors, today, 4);
assert.deepEqual(ids(short.choices), [6, 5, 3, 4]);
assert.deepEqual(short.groups, [{ from: 3, to: 6 }]);
assert.deepEqual(session(errors, today, 20).groups, [{ from: 2, to: 7 }, { from: 12, to: 12 }]);
assert.deepEqual(ids(session(errors, '2026-12-30', 1).choices), [9]);
assert.deepEqual(session(errors, today, 4), short);

console.log('Séance courte OK');
