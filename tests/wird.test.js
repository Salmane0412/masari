const assert = require('node:assert/strict');
const W = require('../wird.js'), G = require('../prog.js');
global.window = {}; require('../data.js'); const A = window.QDATA.ayas;
let n = 0; const T = (name, f) => { f(); n++; console.log('✓', name); };
const S = '2026-11-08', ref = g => A[g].slice(0, 2).join(':'), rg = r => ref(r[0]) + '-' + ref(r[1]);

T('المساران يغطّيان القرآن كله بلا فجوة ولا تكرار', () => {
  for (const t of [1, 2]) { const L = W.days(t).filter(d => d.n); assert.equal(L[0].n[0], 0); assert.equal(L.at(-1).n[1], A.length - 1); for (let i = 1; i < L.length; i++) assert.equal(L[i].n[0], L[i - 1].n[1] + 1); }
});
T('المسار 2: الأسابيع 1–5 تطابق الربعين يوميًا، والأسبوع 6 يبدأ بالمائدة 109', () => {
  assert.equal(rg(W.days(2)[0].n), '1:1-2:43'); assert.equal(rg(W.days(2)[25].n), '5:109-5:120'); assert.equal(W.indexOn(S, '2026-12-13', 2), 25);
});
T('29/12/2026 (الثلاثاء، الأسبوع 8): الأنفال 1–40', () => {
  const s = W.status({ track: 2, pos: null }, S, '2026-12-29'); assert.equal(rg(s.day.n), '8:1-8:40'); assert.equal(rg(s.day.f), '4:148-5:81'); assert.equal(s.late, 0);
});
T('المسار 1 يوم 13/12: آل عمران 93', () => { const s = W.status({ track: 1, pos: null }, S, '2026-12-13'); assert.equal(rg(s.day.n), '3:93-3:112'); });
T('التأخر يُحسب بأيام الحفظ من الموضع، ومقرر اليوم لا يُعدّ تأخرًا', () => {
  const s = W.status({ track: 2, pos: 25 }, S, '2026-12-29'); assert.equal(s.due, 37); assert.equal(s.late, 12); assert.equal(rg(s.day.n), '5:109-5:120');
  assert.equal(W.status({ track: 2, pos: 37 }, S, '2026-12-29').late, 0); assert.equal(W.status({ track: 2, pos: 38 }, S, '2026-12-29').ahead, true);
  assert.equal(W.status({ track: 2, pos: 39 }, S, '2027-01-01').late, 1); // الجمعة: يوم الخميس الفائت متأخر
});
T('الجمعة والسبت وقبل البداية وبعد النهاية', () => {
  assert.equal(W.status({ track: 2, pos: null }, S, '2027-01-02').sat, 'اختبار: الأعراف'); assert.equal(W.indexOn(S, '2026-11-07', 2), -1);
  assert.equal(W.status({ track: 2, pos: null }, S, '2028-01-02').due, 154); assert.equal(W.status({ track: 2, pos: 155 }, S, '2028-01-02').end, true);
});
T('تغيير المسار يحافظ على الموضع', () => { for (let i = 0; i < 155; i++) { const d = W.days(2)[i].n; if (!d) continue; const k = W.days(1)[W.find(1, d[0])].n; assert.ok(k[0] <= d[0] && k[1] >= d[0]); } });
console.log(n + ' tests OK');
