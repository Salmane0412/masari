const assert = require('node:assert/strict'); const M = require('../merge.js'); let n = 0; const T = (m, f) => { f(); n++; console.log('✓', m); };
const U = o => ({ s: 'none', idx: 0, due: null, reps: 0, last: null, weak: false, pri: 0, ...o });
const base = () => ({ v: 1, updatedAt: 100, settings: { rep: 20, times: ['06:00', '20:30'] }, units: [U(), U(), U({ s: 'mem', idx: 1, due: '2026-12-29' })], log: { '2026-12-29': { new: [1], rev: [], reps: 5 } }, errors: { 7: { n: 3, ok: 1, last: '2026-12-20' } }, focus: {}, faidas: [{ id: 'f1', text: 'a', page: '1' }, { id: 'f2', text: 'b' }], fcats: ['x'], tests: [], prog: { seq: 2, extra: [{ id: 'x1', d: '2026-12-28', n: 1 }], done: {} }, fin: { tx: [{ id: 't1', d: '2026-12-01', amt: 3 }] }, lock: { mode: 'self', secret: 'S' }, tasks: { items: [{ id: 'k1', t: 'T', done: null, sub: [{ t: 'A', d: false }, { t: 'B', d: false }] }] }, health: { w: '80', weights: [{ d: '2026-12-01', w: 80 }], walk: {} }, mread: { 1: 1, 2: 1 } });
const two = (fa, fb) => { const o = base(), a = base(), b = base(); a.updatedAt = 200; b.updatedAt = 300; fa(a); fb(b); return M.merge(o, a, b); };
T('إضافات من الجهازين تبقى كلها', () => { const { state: s, conflicts } = two(a => { a.faidas.push({ id: 'fa', text: 'A' }); a.log['2026-12-29'].new.push(2); a.fin.tx.unshift({ id: 'ta', d: '2026-12-10', amt: 1 }); a.tests.push({ d: 'x', n: 1, ok: 1 }); }, b => { b.faidas.push({ id: 'fb', text: 'B' }); b.log['2026-12-29'].new.push(3); b.fin.tx.unshift({ id: 'tb', d: '2026-12-20', amt: 2 }); b.tests.push({ d: 'y', n: 1, ok: 1 }); });
  assert.deepEqual(s.faidas.map(x => x.id).sort(), ['f1', 'f2', 'fa', 'fb']); assert.deepEqual(s.log['2026-12-29'].new, [1, 2, 3]); assert.deepEqual(s.fin.tx.map(x => x.id), ['tb', 'ta', 't1']); assert.equal(s.tests.length, 2); assert.equal(conflicts.length, 0); });
T('تعديل حقلين مختلفين من العنصر نفسه', () => { const { state: s } = two(a => { a.faidas[0].page = '9'; }, b => { b.faidas[0].text = 'جديد'; }); assert.deepEqual(s.faidas[0], { id: 'f1', text: 'جديد', page: '9' }); });
T('الحذف ينتقل ولا يعود المحذوف', () => { const { state: s } = two(a => { a.faidas = a.faidas.filter(x => x.id !== 'f2'); delete a.mread[1]; }, b => { b.settings.rep = 30; }); assert.deepEqual(s.faidas.map(x => x.id), ['f1']); assert.deepEqual(s.mread, { 2: 1 }); assert.equal(s.settings.rep, 30); });
T('حُذف هنا وعُدّل هناك: يبقى المعدَّل', () => { const { state: s } = two(a => { a.faidas.shift(); }, b => { b.faidas[0].text = 'مهم'; }); assert.equal(s.faidas.find(x => x.id === 'f1').text, 'مهم'); });
T('العدّادات تُجمع', () => { const { state: s } = two(a => { a.log['2026-12-29'].reps = 8; a.errors[7].n = 4; a.focus.d = 25; }, b => { b.log['2026-12-29'].reps = 10; b.errors[7].n = 4; b.focus.d = 30; }); assert.equal(s.log['2026-12-29'].reps, 13); assert.equal(s.errors[7].n, 5); assert.equal(s.focus.d, 55); });
T('ربع راجعه جهازان: المراجعة الأحدث كاملة، والملاحظة لا تضيع', () => { const { state: s } = two(a => { Object.assign(a.units[2], { idx: 2, due: '2027-01-05', last: '2026-12-29' }); a.units[0].s = 'prog'; }, b => { Object.assign(b.units[2], { idx: 0, due: '2026-12-31', last: '2026-12-30', weak: true }); b.units[2].note = 'ن'; b.units[1].pri = 1; }); assert.deepEqual(s.units[2], U({ s: 'mem', idx: 0, due: '2026-12-31', last: '2026-12-30', weak: true, note: 'ن' })); assert.equal(s.units[0].s, 'prog'); assert.equal(s.units[1].pri, 1); assert.equal(s.units.length, 3); });
T('معرّف متسلسل واحد لسجلّين مختلفين: يبقيان معًا', () => { const { state: s } = two(a => { a.prog.extra.push({ id: 'x2', d: '2026-12-29', n: 1 }); a.prog.seq = 3; }, b => { b.prog.extra.push({ id: 'x2', d: '2026-12-29', n: 4 }); b.prog.seq = 3; }); assert.deepEqual(s.prog.extra.map(x => [x.id, x.n]), [['x1', 1], ['x2', 4], ['x2_2', 1]]); });
T('مهام فرعية أُنجزت على جهازين', () => { const { state: s } = two(a => { a.tasks.items[0].sub[0].d = true; }, b => { b.tasks.items[0].sub[1].d = true; }); assert.equal(s.tasks.items[0].sub.length, 2); assert.ok(s.tasks.items[0].sub.every(x => x.d)); });
T('تعارض حقيقي: الأحدث يبقى والقيمة الأخرى محفوظة في السجل', () => { const { state: s, conflicts } = two(a => { a.settings.rep = 25; }, b => { b.settings.rep = 40; }); assert.equal(s.settings.rep, 40); assert.deepEqual(conflicts, [{ p: 'settings.rep', kept: 40, lost: 25 }]); });
T('أوقات التذكير لا تختلط', () => { const { state: s } = two(a => { a.settings.times[0] = '07:00'; }, b => { b.settings.times[1] = '21:00'; }); assert.deepEqual(s.settings.times, ['07:00', '21:00']); });
T('عند التعارض يبقى قفل الشريك', () => { const o = base(); o.lock.mode = 'x'; const a = base(), b = base(); a.updatedAt = 900; b.lock.mode = 'partner'; assert.equal(M.merge(o, a, b).state.lock.mode, 'partner'); assert.equal(M.merge(null, a, b).state.lock.mode, 'partner'); });
T('جهاز جديد بلا نسخة مشتركة: البعيد لا يُمسح', () => { const a = { v: 1, updatedAt: 9999, settings: { rep: 20, times: ['06:00', '20:30'] }, units: [U({ s: 'mem', idx: 2, due: '2027-01-01' }), U(), U()], log: {}, faidas: [], lock: { mode: 'self', secret: 'NEW' } }; const b = base(); b.settings.rep = 33; const { state: s, conflicts } = M.merge(null, a, b, 'b'); assert.ok(M.sameState(s, b)); assert.equal(conflicts.length, 0); });
T('عمل سُجّل قبل الربط لا يضيع', () => { const a = base(), b = base(); a.faidas = [{ id: 'q', text: 'q' }]; Object.assign(a.units[1], { s: 'mem', idx: 0, due: '2026-12-30', last: '2026-12-29' }); const { state: s } = M.merge(null, a, b, 'b'); assert.equal(s.faidas.length, 3); assert.equal(s.units[1].s, 'mem'); });
T('الدمج ثابت: إعادته لا تغيّر شيئًا، والجهازان يصلان إلى النسخة نفسها', () => {
  const o = base(), a = base(), b = base(); a.faidas.push({ id: 'fa' }); b.focus.d = 10; b.faidas.shift(); const m = M.merge(o, a, b).state;
  assert.ok(M.sameState(M.merge(b, m, b).state, m)); assert.ok(M.sameState(M.merge(b, b, m).state, m)); });
T('عشوائي: 3 أجهزة، 400 جولة، لا إضافة تضيع ولا تتكرر', () => {
  let seed = 7; const R = k => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % k;
  for (let run = 0; run < 400; run++) {
    let rem = base(); const D = [0, 1, 2].map(() => ({ s: base(), b: base() })); const live = new Set(['f1', 'f2']); let reps = 5, id = 0;
    const sync = d => { d.s = M.merge(d.b, d.s, rem).state; rem = M.clone(d.s); d.b = M.clone(d.s); };
    for (let k = 0; k < 25; k++) { const d = D[R(3)]; const w = R(4);
      if (w === 0) { const i = 'n' + (id++); d.s.faidas.push({ id: i }); live.add(i); }
      else if (w === 1) { d.s.log['2026-12-29'].reps++; reps++; }
      else if (w === 2 && d.s.faidas.length) { const [x] = d.s.faidas.splice(R(d.s.faidas.length), 1); live.delete(x.id); }
      else sync(d); d.s.updatedAt++; }
    D.forEach(sync); D.forEach(sync);
    D.forEach(d => { assert.deepEqual(d.s.faidas.map(x => x.id).sort(), [...live].sort()); assert.equal(d.s.log['2026-12-29'].reps, reps); });
  } });
console.log(`\n${n} tests OK`);
