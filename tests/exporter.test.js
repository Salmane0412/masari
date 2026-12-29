const assert = require('node:assert/strict');
const X = require('../exporter.js');
const FIN = require('../fin.js');
const TASKS = require('../tasks.js');
const PROG = require('../prog.js');

const csv = X.toCSV([{ label: 'خَبَز؛ "كلمة";\nسطر آخر', amt: -12.5 }], [
  { key: 'label', label: 'البيان' }, { key: 'amt', label: 'المبلغ' },
]);
assert.equal(csv, '\uFEFF"البيان";"المبلغ"\r\n"خَبَز؛ ""كلمة"";\nسطر آخر";-12,5\r\n');
assert.equal(X.toCSV([['x,y', -0.5]], ['x', 'price'], ','), '\uFEFF"x","price"\r\n"x,y",-0.5\r\n');
assert.equal(X.toCSV([[null, 0]], ['x', 'price'], '\t'), '\uFEFF"x"\t"price"\r\n\t0\r\n');
assert.throws(() => X.toCSV([], ['x'], '\n'), RangeError);

for (const value of ['=1', '+1', '-1', '@x', '\tbon', '\rretour', '\nligne', ' \u200b=1', '＝1', '";=1']) {
  const line = X.toCSV([[value]], ['x']).slice('\uFEFF"x"\r\n'.length);
  const escaped = value.replace(/"/g, '""');
  assert.equal(line, (value === '";=1' ? '"' : '"’') + escaped + '"\r\n');
}

const today = '2026-12-29';
const F = FIN.blank();
F.accounts.push({ id: 'a', name: 'حساب تجريبي' }, { id: 'b', name: 'ادخار تجريبي' });
FIN.addTx(F, { d: today, kind: 'out', amt: 12.5, note: 'خبز; "تجربة"', acc: 'a' });
FIN.addTx(F, { d: today, kind: 'in', amt: 50, note: 'دخل', acc: 'a' });
FIN.addTx(F, { d: today, kind: 'move', amt: 10, note: 'تحويل تجريبي', acc: 'a', to: 'b' });
const P = PROG.blank('2026-12-20', '2027-01-15');
PROG.credit(P, 0, today);
PROG.addExtra(P, today, 3, 'تثبيت');
P.rv[today] = true;
const T = TASKS.blank();
TASKS.add(T, { t: 'تجربة', due: today, sub: [{ t: 'أولًا', d: true }] }, today);
const data = {
  fin: F, tasks: T, prog: P,
  gym: { logs: [{ d: today, n: 'جلسة', dur: 20, sets: [{ ex: 'squat', w: 12, r: 8 }] }] },
  health: { weights: [{ d: today, w: 73.5 }], unwanted: 'INVENTED-NONEXPORT-4' },
  lock: { secret: 'INVENTED-NONEXPORT-1' },
  settings: { partnerCode: 'INVENTED-NONEXPORT-2' },
  sync: { key: 'INVENTED-NONEXPORT-3' },
};
T.items[0].hidden = 'INVENTED-NONEXPORT-5';
const before = structuredClone(data);
assert.deepEqual(FIN.parseCSV(X.finances(F)), [
  { d: today, amt: -12.5, label: 'خبز; "تجربة"' },
  { d: today, amt: 50, label: 'دخل' },
]);
const files = X.bundle(data);
assert.equal(files.length, 6);
assert.equal(new Set(files.map(f => f.name)).size, 6);
assert.deepEqual(files.map(f => f.name), [
  'masari-sport.csv', 'masari-poids.csv', 'masari-finances.csv',
  'masari-virements.csv', 'masari-taches.csv', 'masari-programme.csv',
]);
assert.ok(files.every(f => /^[A-Za-z0-9._-]+$/.test(f.name)));
assert.ok(files.every(f => f.text.startsWith('\uFEFF') && f.type === 'text/csv;charset=utf-8'));
assert.ok(files.some(f => f.text.includes('تحويل تجريبي')));
assert.ok(files.some(f => f.text.includes('حفظ إضافي بالعدد')));
assert.ok(files.some(f => f.text.includes('✓ أولًا')));
assert.ok(files.some(f => f.text.includes('73,5')));
assert.ok(files.some(f => f.text.includes('squat')));
assert.doesNotMatch(JSON.stringify(files), /INVENTED-NONEXPORT/);
assert.deepEqual(data, before);
assert.deepEqual(X.bundle({ fin: FIN.blank(), tasks: TASKS.blank() }), []);
assert.equal(X.gym({ logs: [] }), null);

console.log('Export CSV OK');
