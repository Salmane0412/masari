const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const vm = require('node:vm');
const DAILY = require('../daily.js');

const source = fs.readFileSync(path.join(__dirname, '../dailyui.js'), 'utf8');
const today = '2026-03-29';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function attach(S) {
  let saves = 0, routes = 0, onSubmit;
  const messages = [], views = {};
  vm.runInNewContext(source, {
    window: { DAILY }, S, views, esc, todayStr: () => today,
    parseD: date => new Date(date + 'T12:00:00'),
    addDays: (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86_400_000).toISOString().slice(0, 10),
    document: { addEventListener(type, fn) { assert.equal(type, 'submit'); assert.equal(onSubmit, undefined); onSubmit = fn; } },
    save: () => { saves++; }, route: () => { routes++; }, toast: text => messages.push(text),
  });
  const submit = (values = {}, key = 'entry') => {
    let prevented = false;
    const elements = Object.fromEntries(['bed','wake','energy','note'].map(n => [n, { value: values[n] ?? '' }]));
    onSubmit({ target: { dataset: { daily: key }, elements }, preventDefault: () => { prevented = true; } });
    return prevented;
  };
  return { render: views.daily, submit, saves: () => saves, routes: () => routes, messages };
}

const emptyState = {}, empty = attach(emptyState);
assert.match(empty.render(), /لا توجد مدة نوم/);
assert.match(empty.render(), /<details class="more">/);
assert.equal(emptyState.daily, undefined);
assert.equal(empty.saves(), 0);
assert.equal(empty.submit({}, 'other'), false);
assert.equal(empty.submit(), true);
assert.equal(empty.saves(), 0);

const S = {
  daily: DAILY.set(null, today, { bed: '23:30', wake: '07:00', energy: 3, note: '<script>test</script>' }),
  salat: { log: { [today]: { fajr: true, isha: true } } },
  gym: { logs: [{ d: today }] },
  prog: { done: { 0: { d: today, k: 'o' } }, extra: [{ d: today, n: 2 }] },
};
const page = attach(S), html = page.render();
assert.match(html, /dir="rtl"/);
assert.match(html, /&lt;script&gt;test&lt;\/script&gt;/);
assert.doesNotMatch(html, /<script>/);
assert.match(html, /2\/5/);
assert.match(html, /سُجِّل/);
assert.match(html, /3 ربع/);
assert.match(html, /450 دقيقة/);
assert.match(html, /value="3" selected/);
assert.equal(page.saves(), 0);
assert.equal(page.submit({ bed: '24:00' }), true);
assert.equal(page.saves(), 0);
assert.equal(page.messages.length, 1);
const inputs = { bed: '00:30', wake: '07:00', energy: '4', note: 'تجربة' };
assert.equal(page.submit(inputs), true);
assert.equal(S.daily.days[today].note, 'تجربة');
assert.match(page.render(), /390 دقيقة/);
assert.equal(page.saves(), 1);
assert.equal(page.routes(), 1);
page.submit(inputs);
assert.equal(page.saves(), 1);
console.log('Page quotidienne OK');
