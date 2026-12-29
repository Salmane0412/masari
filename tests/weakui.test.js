const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const WEAK = require('../weak.js');

const source = fs.readFileSync(path.join(__dirname, '../weakui.js'), 'utf8');
const today = '2026-12-29';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function install(errors, refOf = g => `سورة تجريبية ${g}`) {
  const S = { errors }, views = {}, opened = [];
  let saves = 0, routes = 0, handler;
  const document = {
    addEventListener(type, fn) { assert.equal(type, 'click'); assert.equal(handler, undefined); handler = fn; },
  };
  vm.runInNewContext(source, {
    window: { WEAK }, views, S, Q: { ayas: { 3: true, 4: true, 7: true } }, refOf, esc, document,
    todayStr: () => today,
    pageOfG: g => g + 10,
    mpGo: (page, g) => opened.push([page, g]),
    noteOk: g => errors[g].ok++,
    noteError: g => { errors[g].n++; errors[g].last = today; },
    save: () => { saves++; },
    route: () => { routes++; },
  });
  const click = (weak, g) => handler({ target: { closest: () => ({ dataset: { weak, g: String(g) } }) } });
  return { render: views.weak, click, opened, saves: () => saves, routes: () => routes };
}

const empty = install({});
const blank = empty.render();
assert.match(blank, /لا توجد آيات/);
assert.doesNotMatch(blank, /data-weak="ok"/);
assert.equal(empty.saves(), 0);

const record = () => ({ n: 5, ok: 0, last: '2026-12-27' });
const errors = { 3: record(), 4: record(), 7: { ...record(), lastOk: today }, 99: record() };
const ui = install(errors, g => g === 3 ? '<script>alert(1)</script>' : `سورة تجريبية ${g}`);
const filled = ui.render();
assert.match(filled, /dir="rtl"/);
assert.match(filled, /الآية 1 من 2/);
assert.match(filled, /&lt;script&gt;/);
assert.doesNotMatch(filled, /<script>/);
assert.match(filled, /<details class="more">/);
assert.equal(ui.saves(), 0);
ui.click('open', 3);
assert.deepEqual(ui.opened, [[13, 3]]);
assert.equal(ui.saves(), 0);
ui.click('ok', 3);
ui.click('ok', 3);
assert.equal(errors[3].ok, 1);
assert.equal(errors[3].lastOk, today);
assert.equal(errors[3].last, '2026-12-27');
assert.equal(ui.saves(), 1);
assert.match(ui.render(), /الآية 2 من 2/);
ui.click('fail', 4);
assert.equal(errors[4].n, 6);
assert.equal(errors[4].last, today);
assert.equal(ui.saves(), 2);
assert.equal(ui.routes(), 2);
assert.match(ui.render(), /أتممتَ الجلسة/);
ui.click('again');
assert.match(ui.render(), /الآية 1 من 1/);
assert.equal(ui.saves(), 2);

console.log('Page de séance courte OK');
