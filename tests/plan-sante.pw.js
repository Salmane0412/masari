/* Une seule date de fin, une seule source de sport, pas d'alerte de retard.
 * Usage : serveur sur http://localhost:8765, puis
 *   NODE_PATH=<dossier de playwright-core> CHROME=<chemin de chrome> node tests/plan-sante.pw.js */
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright-core');
const URL0 = process.env.URL0 || 'http://localhost:8765/';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block', timezoneId: 'Europe/Paris' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => r.request().url().startsWith(URL0) ? r.continue() : r.abort());
  await p.clock.setFixedTime(new Date('2026-12-29T10:00:00+01:00'));
  const go = h => p.evaluate(x => { location.hash = '#/' + x; route(); return document.querySelector('#view').innerText; }, h);
  const boot = async edit => { // recharge avec un état modifié, comme un appareil qui se met à jour
    await p.goto(URL0 + '#/today'); await p.waitForFunction(() => typeof S === 'object' && S && S.prog);
    await p.evaluate(f => { new Function(f)(); localStorage.setItem('masari.v1', JSON.stringify(S)); }, edit);
    await p.reload(); await p.waitForFunction(() => typeof S === 'object' && S && S.prog);
  };
  const dates = () => p.evaluate(() => [S.prog.end, S.settings.end, plan().daysLeft]);

  await boot('0'); assert.deepEqual(await dates(), ['2027-02-08', '2027-02-07', 41]);
  await boot("S.settings.end='2027-03-31'"); assert.deepEqual((await dates()).slice(0, 2), ['2027-04-01', '2027-03-31']);           // ancien réglage gardé
  await boot("S.prog.end='2027-06-13';S.settings.end='2027-02-07'"); assert.deepEqual((await dates()).slice(0, 2), ['2027-06-13', '2027-06-12']); // la date de « الخطة » l'emporte
  await go('plan'); await p.fill('#pg-end', '2027-05-01'); await p.dispatchEvent('#pg-end', 'change');
  assert.deepEqual((await dates()).slice(0, 2), ['2027-05-01', '2027-04-30']);
  await go('settings'); assert.equal(await p.locator('#st-end,#st-start').count(), 0);

  await boot("S.prog.end='2027-02-08';S.settings.end='2027-02-07';S.health.done={'2026-12-01':true}");
  const before = await p.evaluate(() => dayState().left);
  const health = await go('health'); assert.ok(!health.includes('برنامج الأسبوع')); assert.equal(await p.locator('#view a[href="#/gym"]').count(), 1);
  assert.equal(await p.evaluate(() => S.health.done['2026-12-01']), true);
  for (const v of ['plan', 'today', 'stats']) { const t = await go(v); for (const w of ['فاتك', 'فائت', 'لا تنتهي', 'تراكمت مراجعات مؤجَّلة', 'بعد الموعد']) assert.ok(!t.includes(w), v + ' : ' + w); }
  assert.equal(await p.locator('#view .warnb').count(), 0);
  for (const v of ['today', 'plan', 'map', 'library', 'more', 'health', 'gym', 'settings', 'stats', 'mushaf', 'code', 'sync']) await go(v);
  await p.evaluate(() => pgFreeSheet());
  // adresses inconnues : message, sans erreur ; adresses connues : jamais ce message
  const NO = 'الصفحة غير موجودة';
  for (const v of ['nimporte', 'constructor', 'session', 's/q/999', 's/q', 's/b/x:0', 's']) assert.ok((await go(v)).includes(NO), v);
  const all = await p.evaluate(() => Object.keys(views).filter(k => !['session', 'wall'].includes(k)));
  for (const v of [...all, '', 's/q/0/new', 's/q/239/rev']) assert.ok(!(await go(v)).includes(NO), v);
  // journal d'erreurs : date du dernier passage réussi
  assert.deepEqual(await p.evaluate(() => { noteOk(5); const a = S.errors[5]; noteError(5); const b = S.errors[5].lastOk; noteOk(5); const c = S.errors[5].lastOk; noteError(5); return [a === undefined, b, c, S.errors[5].lastOk, S.errors[5].n]; }), [true, null, '2026-12-29', null, 2]);
  console.log('condition du jour (dayState.left) :', before, '; erreurs :', errs);
  assert.deepEqual(errs, []); await b.close(); console.log('plan-sante OK');
})().catch(e => { console.error(e); process.exit(1); });
