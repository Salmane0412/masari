// Page du blocage : quitter l'application puis revenir ne doit pas rendre « حفظ » muet ni perdre la saisie. python3 -m http.server 8765, puis node tests/phone.pw.js
const { chromium } = require('playwright'), assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.addInitScript(() => {
    window.saved = []; const f = { status: () => '{}', config: () => '{"banned":[],"budgets":{}}', setConfig: j => { window.saved.push(JSON.parse(j)); return 'applied'; } };
    window.MasariNative = new Proxy(f, { get: (t, k) => t[k] || (() => '[]') });
  });
  await p.goto('http://localhost:8765/#/phone'); await p.waitForSelector('#ph-bnames', { state: 'attached', timeout: 5000 }).catch(async () => { throw new Error('page non affichée : ' + errs.join(' ; ') + ' / ' + (await p.locator('#view').innerText()).slice(0, 200)); });
  await p.evaluate(() => { document.querySelector('#ph-bnames').value = 'exemple'; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('[data-ph=save]').click());
  assert.deepEqual(errs, []); assert.deepEqual(await p.evaluate(() => saved.map(s => s.bannedNames)), [['exemple']]);
  console.log('✓ enregistrer après un retour dans l’application'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
