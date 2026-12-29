const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const FIN = require('../fin.js');

const views = {}, location = { hash: '#/fin' }, data = FIN.blank();
data.accounts.push({ id: 'a', name: 'حساب تجريبي', type: 'cash', bal0: 0 });
const today = '2026-12-29';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const source = fs.readFileSync(path.join(__dirname, '../finui.js'), 'utf8');
vm.runInNewContext(source, {
  window: { FIN }, views, location, S: { fin: data }, esc, todayStr: () => today,
  document: { addEventListener() {} }, ic: name => `<svg data-icon="${name}"></svg>`,
});

for (const name of ['tx', 'budget', 'recur', 'goals', 'debts', 'acc', 'zakat', 'import']) {
  location.hash = '#/fin/' + name;
  const page = views.fin();
  assert.match(page, /href="#\/fin">ملخص المال<\/a>/, name);
  assert.doesNotMatch(page, /data-icon="back"|aria-label="رجوع"/, name);
}
location.hash = '#/fin';
assert.match(views.fin(), /href="#\/fin\/tx"/);
console.log('Navigation des finances OK');
