/* Le site avec l'application Android publiée : un faux pont ne connaît que les méthodes de android/…/NativeBridge.kt,
 * et tout appel inconnu échoue. Avec REF=<adresse de l'ancienne version>, vérifie aussi que le téléphone reçoit exactement les mêmes
 * messages (règles, réveil, rappels, fin de journée) et que la condition d'ouverture du jour ne change pas.
 * Serveur sur http://localhost:8765, puis NODE_PATH=<playwright> [REF=http://localhost:8766/] node tests/apk-actuel.pw.js */
const { chromium, devices } = require('playwright'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const NEW = process.env.URL0 || 'http://localhost:8765/', REF = process.env.REF;
const kt = fs.readFileSync(path.join(__dirname, '../android/app/src/main/java/app/masari/lock/NativeBridge.kt'), 'utf8');
const api = [...kt.matchAll(/@JavascriptInterface fun (\w+)\(([^)]*)\)/g)].map(m => [m[1], m[2].trim() ? m[2].split(',').length : 0]);
function bridge(api) {
  const cfg = { blockAll: false, banned: ['a.b'], bannedNames: ['x'], until: ['c.d'], always: [], budgets: { 'e.f': 20 }, domains: ['ex.com'], waFilter: false, webBlock: true, waAllow: [] };
  const ret = { version: '2.3', status: JSON.stringify({ dayDone: false, unlocked: false, usage: {}, setupWindow: false, partner: true }), config: JSON.stringify(cfg), apps: JSON.stringify([{ p: 'a.b', l: 'A' }]), waSeen: '[]', saveFile: 'ok', setConfig: 'applied', open: 'ok', partnerPair: '{"error":"already"}', setSelfSecret: true, dayDone: true };
  window.CALLS = []; window.UNKNOWN = []; const o = {};
  api.forEach(([n, c]) => { o[n] = (...a) => { if (a.length !== c) UNKNOWN.push(n + '/' + a.length); CALLS.push([n, ...a]); return ret[n]; }; });
  window.MasariNative = new Proxy(o, { get: (t, k) => { if (!(k in t) && typeof k === 'string') UNKNOWN.push(k); return t[k]; } });
}
const states = `
  let seed = +N; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, day = n => addDays(todayStr(), n);
  for (let k = 0; k < 40; k++) R();
  S.lock.secret = 'JBSWY3DPEHPK3PXP';
  if (R() < .5) S.settings.end = day(20 + Math.floor(R() * 200));
  if (R() < .5) S.prog.end = day(20 + Math.floor(R() * 200));
  if (R() < .5) S.prog.start = day(-Math.floor(R() * 80));
  S.settings.reviewCap = 1 + Math.floor(R() * 12);
  const fin = R() < .4;
  S.units.forEach((u, i) => { if (fin || R() < .5) { u.s = 'mem'; u.due = day(fin ? 5 : Math.floor(R() * 20) - 8); u.weak = 0; } });
  if (fin) for (let i = 0; i < 240; i++) S.prog.done[i] = { d: day(-1), k: 'o' }; else for (let i = 0; i < R() * 60; i++) S.prog.done[i] = { d: day(-2), k: R() < .8 ? 'o' : 'x' };
  if (fin) for (let i = -3; i < 3; i++) S.prog.rv[day(i)] = true;
  { const rv = G.reviewOf(S.prog, todayStr()); S.log[todayStr()] = { new: [], rev: fin ? rv.u.slice() : [], bnew: [], brev: [], quiz: R() < .7 ? 1 : 0 }; }
  S.tasks = TASKS.ensure(S.tasks); TASKS.add(S.tasks, { t: 'مهمة', due: day(1), time: '09:00' }, todayStr());
  localStorage.setItem('masari.wake', JSON.stringify({ on: R() < .5, t: '05:30', phrases: ['x'] }));
  localStorage.setItem('masari.v1', JSON.stringify(S));`;
(async () => {
  assert.ok(api.length > 15); const b = await chromium.launch();
  const open = async (U, bloc) => {
    const p = await (await b.newContext({ ...devices['Pixel 7'], timezoneId: 'Europe/Paris', serviceWorkers: bloc ? 'block' : 'allow' })).newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept('1')); await p.route('**/*', r => r.request().url().startsWith(U) ? r.continue() : r.abort());
    await p.addInitScript(bridge, api); if (bloc) await p.clock.setFixedTime(new Date('2026-12-29T10:00:00+01:00')); p.U = U; return p;
  };
  const ready = p => p.waitForFunction(() => typeof S === 'object' && S && S.prog && typeof IDEAS === 'object' && document.querySelector('#view').children.length);
  const run = async (p, n) => {
    await p.goto(p.U + '#/today'); await ready(p); await p.evaluate(s => new Function(s)(), states.replace('+N', n)); await p.reload(); await ready(p);
    await p.evaluate(() => { CALLS.length = 0; location.hash = '#/phone'; }); await p.waitForTimeout(500); await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); route(); }); // route : sans elle, la page « الهاتف » perd son brouillon au retour (défaut déjà en ligne)
    await p.waitForSelector('[data-ph=save]', { state: 'attached' }); await p.evaluate(() => document.querySelector('[data-ph=save]').click()); await p.waitForTimeout(500);
    return p.evaluate(() => ({ left: dayState().left, quizzes: dayState().quizzes, calls: [...new Set(CALLS.filter(c => /^(set|dayDone|cancel|partner|open)/.test(c[0])).map(c => JSON.stringify(c)))].sort() }));
  };
  const p = await open(NEW, true), q = REF ? await open(REF, true) : null; let done = 0, lefts = new Set();
  for (let n = 1; n <= (REF ? 24 : 6); n++) {
    const a = await run(p, n * 7919); lefts.add(a.left); if (a.calls.some(c => c.startsWith('["dayDone"'))) done++;
    for (const k of ['setConfig', 'setWake', 'setReminders', 'setSelfSecret']) assert.ok(a.calls.some(c => c.startsWith(`["${k}"`)), k + ' absent ' + p.errs + JSON.stringify(a));
    if (q) assert.deepEqual(a, await run(q, n * 7919), 'état ' + n);
  }
  console.log(`✓ messages au téléphone${q ? ' identiques à l’ancienne version' : ''} ; journées finies : ${done} ; restes différents : ${lefts.size}`); assert.ok(done > 0 && lefts.size > 3);
  for (const v of await p.evaluate(() => Object.keys(views).filter(k => k !== 'session'))) { await p.evaluate(v => { location.hash = '#/' + v; }, v); await p.waitForTimeout(60); }
  await p.evaluate(() => { location.hash = '#/settings'; }); await p.waitForTimeout(150); await p.evaluate(() => { CALLS.length = 0; }); await p.click('[data-act=export]'); await p.click('[data-act=export-csv]'); await p.locator('[data-act=csv-file]').first().click();
  const f = await p.evaluate(() => CALLS.filter(c => c[0] === 'saveFile').map(c => [c[1], c[3].length > 20])); assert.equal(f.length, 2); assert.ok(f.every(x => /^[\w.-]+$/.test(x[0]) && x[1]), JSON.stringify(f));
  console.log('✓ toutes les pages, exports JSON et CSV par le pont');
  assert.deepEqual(await p.evaluate(() => UNKNOWN), []); assert.deepEqual(p.errs, []); console.log('✓ aucun appel inconnu de l’application publiée');
  await b.close(); console.log('apk-actuel OK');
})().catch(e => { console.error(e); process.exit(1); });
