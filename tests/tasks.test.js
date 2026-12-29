const assert = require('node:assert/strict'); const K = require('../tasks.js'); let n = 0; const T = (m, f) => { f(); n++; console.log('✓', m); };
const t0 = '2026-11-10'; // ثلاثاء
T('إدخال سريع: غدًا، وقت، مشروع، أولوية، تكرار', () => { const q = K.parseQuick('اتصل بالقنصلية غدًا 10:00 #البيت !1', t0, K.PROJECTS); assert.equal(q.t, 'اتصل بالقنصلية'); assert.equal(q.due, '2026-11-11'); assert.equal(q.time, '10:00'); assert.equal(q.p, 'البيت والإدارة'); assert.equal(q.pr, 1); });
T('إدخال سريع: تاريخ يوم/شهر ويوم الأسبوع', () => { assert.equal(K.parseQuick('زيارة طبية 16/11', t0).due, '2026-11-16'); assert.equal(K.parseQuick('تجديد 05/01', t0).due, '2027-01-05'); assert.equal(K.parseQuick('متأخرة 01/11', t0).due, '2026-11-01'); assert.equal(K.parseQuick('درس الجمعة', t0).due, '2026-11-13'); assert.equal(K.parseQuick('مراجعة يوم الثلاثاء', t0).due, '2026-11-17'); });
T('إدخال سريع: التاريخ والوقت غير الصالحين يبقيان في العنوان', () => {
  for (const token of ['25:99', '24:00', '23:60', '45/13', '31/04', '29/02/2025', '00/11']) {
    const q = K.parseQuick(`تجربة ${token}`, t0);
    assert.deepEqual([q.t, q.due, q.time], [`تجربة ${token}`, '', '']);
  }
  const q = K.parseQuick('تجربة 31/04 29/02/2024 24:00 23:59', t0);
  assert.deepEqual([q.t, q.due, q.time], ['تجربة 31/04 24:00', '2024-02-29', '23:59']);
  assert.equal(K.parseQuick('تجربة 29/02', '2024-01-10').due, '2024-02-29');
  assert.equal(K.parseQuick('تجربة 29/02', '2025-01-10').due, '');
});
T('إدخال سريع: التكرار بلا تاريخ يبدأ اليوم، ومشروع جديد', () => { const q = K.parseQuick('ورد الأذكار كل يوم #التزكية', t0, K.PROJECTS); assert.equal(q.rep, 'd'); assert.equal(q.due, t0); assert.equal(q.p, 'التزكية'); assert.equal(q.t, 'ورد الأذكار'); });
T('المهام المتكررة تنتقل ولا تتراكم', () => { assert.equal(K.nextDue('2026-11-13', 'wd', t0), '2026-11-16'); assert.equal(K.nextDue('2026-01-31', 'm'), '2026-02-28'); assert.equal(K.nextDue('2026-11-01', 'd', t0), '2026-11-11'); const S = K.blank(); const it = K.add(S, { t: 'رياضة', due: '2026-11-08', rep: 'w' }, t0); K.toggle(S, it.id, t0); assert.equal(it.done, null); assert.equal(it.due, '2026-11-15'); assert.equal(it.cnt, 1); });
T('التصنيف: متأخرة، اليوم، قريبًا، لاحقًا، بلا تاريخ، منجزة', () => { const S = K.blank(); K.add(S, { t: 'أ', due: '2026-11-01' }, t0); K.add(S, { t: 'ب', due: t0, pr: 1 }, t0); K.add(S, { t: 'ج', due: t0, pr: 3 }, t0); K.add(S, { t: 'د', due: '2026-11-15' }, t0); K.add(S, { t: 'هـ', due: '2026-12-15' }, t0); const z = K.add(S, { t: 'و' }, t0); K.toggle(S, z.id, t0); const b = K.buckets(S, t0); assert.equal(b.late.length, 1); assert.deepEqual(b.today.map(x => x.t), ['ب', 'ج']); assert.equal(b.soon.length, 1); assert.equal(b.later.length, 1); assert.equal(b.nodate.length, 0); assert.equal(b.done.length, 1); assert.equal(K.todayCount(S, t0), 3); K.toggle(S, z.id, t0); assert.equal(K.buckets(S, t0).nodate.length, 1); });
T('عنوان فارغ مرفوض، والمشروع الجديد يُضاف', () => { const S = K.blank(); assert.throws(() => K.add(S, { t: '  ' }, t0)); K.add(S, { t: 'س', p: 'الماهر' }, t0); assert.ok(S.projects.includes('الماهر')); });
console.log(`\n${n} tests OK`);
