/* Séance courte dans l'application complète : lien, Mushaf, réponses, retour, rechargement, hors ligne.
 * Serveur sur http://localhost:8765, puis NODE_PATH=<playwright> node tests/weak.pw.js */
const { chromium, devices } = require('playwright'); const assert = require('node:assert/strict');
const URL0 = process.env.URL0 || 'http://localhost:8765/';
(async () => {
  const b = await chromium.launch(), errs = [];
  const ctx = await b.newContext({ ...devices['Pixel 7'], timezoneId: 'Europe/Paris' }), p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => r.request().url().startsWith(URL0) ? r.continue() : r.abort());
  const ready = () => p.waitForFunction(() => typeof S === 'object' && S && S.prog && typeof views.weak === 'function');
  const text = () => p.locator('#view').innerText(), err = g => p.evaluate(g => JSON.parse(localStorage.getItem('masari.v1')).errors[g], g);
  await p.goto(URL0 + '#/weak'); await ready();
  assert.match(await text(), /لا توجد آيات/);                                   // rien à revoir
  await p.evaluate(() => { location.hash = '#/today'; }); await p.waitForTimeout(100);
  assert.equal(await p.locator('a[href="#/weak"]').count(), 0);                   // pas de lien inutile
  const today = await p.evaluate(() => { const o = addDays(todayStr(), -2); S.errors = { 10: { n: 3, ok: 0, last: o }, 11: { n: 2, ok: 0, last: o }, 300: { n: 4, ok: 0, last: o }, 400: { n: 2, ok: 1, last: o } }; save(); route(); return todayStr(); });
  const left = await p.evaluate(() => dayState().left);
  await p.evaluate(() => document.querySelectorAll('#view details').forEach(d => d.open = true));
  await p.click('a[href="#/weak"]'); await p.waitForSelector('[data-weak=open]');
  assert.match(await text(), /الآية 1 من 3/);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  await p.click('[data-weak=open]'); await p.waitForFunction(() => location.hash.startsWith('#/mushaf/'));
  await p.waitForSelector('.verse.hl[data-v="10"]'); assert.equal(await p.evaluate(() => +location.hash.split('/')[2]), await p.evaluate(() => pageOfG(10)));
  await p.click('[data-act=back]'); await p.waitForSelector('[data-weak=ok]'); assert.match(await text(), /الآية 1 من 3/); // on retrouve sa place
  await p.click('[data-weak=ok]'); assert.match(await text(), /الآية 2 من 3/);
  assert.deepEqual([(await err(10)).ok, (await err(10)).lastOk, (await err(10)).n], [1, today, 3]);
  await p.click('[data-weak=fail]'); assert.deepEqual([(await err(11)).n, (await err(11)).last, (await err(11)).lastOk], [3, today, null]);
  await p.click('[data-weak=ok]'); assert.match(await text(), /أتممتَ الجلسة/);
  await p.click('[data-weak=again]'); assert.match(await text(), /الآية 1 من 1/);         // seul le verset raté revient
  assert.equal(await p.evaluate(() => dayState().left), left);                  // la condition du jour ne bouge pas
  await p.reload(); await ready(); assert.match(await text(), /الآية 1 من 1/);
  await p.evaluate(() => navigator.serviceWorker.ready); await p.unroute('**/*'); await p.waitForTimeout(500);
  await ctx.setOffline(true); await p.reload(); await ready(); assert.match(await text(), /الآية 1 من 1/); // hors ligne
  assert.deepEqual(await p.evaluate(async () => { const c = await caches.open((await caches.keys()).find(k => k.startsWith('masari-v'))); return [!!await c.match('weak.js'), !!await c.match('weakui.js')]; }), [true, true]);
  assert.deepEqual(errs, []); await b.close(); console.log('séance courte dans l’application OK');
})().catch(e => { console.error(e); process.exit(1); });
