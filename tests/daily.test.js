const assert = require('node:assert/strict');
const D = require('../daily.js');

assert.deepEqual(D.ensure(null), { v: 1, days: {} });
assert.equal(D.sleepMinutes('23:30', '07:00'), 450);
assert.equal(D.sleepMinutes('00:30', '07:00'), 390);
assert.equal(D.sleepMinutes('23:30', null), null);
assert.equal(D.sleepMinutes('25:00', '07:00'), null);
assert.equal(D.sleepMinutes('23:30', '07:30', 60), 420);
assert.equal(D.sleepMinutes('23:30', '07:30', -60), 540);

const start = '2026-03-26';
const empty = D.week(undefined, start);
assert.deepEqual([empty.filled, empty.avgSleep, empty.avgEnergy, empty.bedSpread], [0, null, null, null]);
assert.equal(empty.days[3].date, '2026-03-29');
assert.equal(empty.days[6].date, '2026-04-01');
assert.equal(D.summary(null, start).length, 2);

const night = '2026-03-29';
const one = D.set(null, night, { bed: '23:30', wake: '07:00', energy: 4, note: 'تجربة' });
const oneWeek = D.week(one, start);
assert.deepEqual([oneWeek.filled, oneWeek.avgSleep, oneWeek.avgEnergy, oneWeek.bedSpread], [1, 450, 4, null]);
assert.equal(oneWeek.days[2].sleep, null);
assert.equal(oneWeek.days[3].sleep, 450);
assert.equal(D.sleepMinutes(null, null), null);
Object.freeze(one.days[night]);
Object.freeze(one.days);
Object.freeze(one);
const two = D.set(one, '2026-03-30', { bed: '00:30' });
assert.deepEqual([D.week(two, start).filled, D.week(two, start).avgSleep, D.week(two, start).bedSpread], [2, 450, 60]);
assert.equal(one.days['2026-03-30'], undefined);
assert.equal(D.set(one, night, { bed: null }).days[night].wake, '07:00');
assert.deepEqual(D.set(one, night, { bed: null, wake: null, note: ' ', energy: null }).days, {});
assert.throws(() => D.set(one, night, { wake: '24:00' }), RangeError);
assert.throws(() => D.set(one, '2025-02-29', { energy: 3 }), RangeError);
assert.throws(() => D.set(one, night, { energy: 6 }), RangeError);

console.log('Saisie quotidienne OK');
