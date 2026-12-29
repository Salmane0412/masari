// Synchronisation de bout en bout : plusieurs appareils, GitHub simulé (aucun réseau, données inventées).
// Lancer : python3 -m http.server 8765 & NODE_PATH=<playwright> node tests/sync.pw.js
const { chromium } = require('playwright'); const assert = require('node:assert/strict');
const URL0 = 'http://localhost:8765/index.html';
const hub = { file: null, sha: 0, puts: 0, race: null, lose: false, big: false, status: 0 };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const enc = o => Buffer.from(JSON.stringify(o)).toString('base64'), dec = b => JSON.parse(Buffer.from(b, 'base64').toString());
async function api(route) {
  const q = route.request(), json = (status, o) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(o) });
  if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  if (hub.status) return json(hub.status, {});
  if (q.url().includes('/git/blobs/')) return json(200, { content: hub.raw || enc(hub.file) });
  if (q.method() === 'GET') return hub.file || hub.raw ? json(200, { sha: 's' + hub.sha, content: hub.big ? '' : hub.raw || enc(hub.file) }) : json(404, {});
  const b = q.postDataJSON(); if (hub.race) { const f = hub.race; hub.race = null; f(); }
  if ((b.sha || null) !== (hub.file ? 's' + hub.sha : null)) return json(409, {});
  hub.file = dec(b.content); hub.sha++; hub.puts++; if (hub.lose) { hub.lose = false; return route.abort(); } return json(200, {});
}
let n = 0; const T = async (m, f) => { await f(); n++; console.log('✓', m); };
(async () => {
  const br = await chromium.launch(), errs = [];
  const dev = async o => { const c = await br.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', ...o }); await c.route('https://api.github.com/**', api); await c.route(/fonts\.g/, r => r.abort()); const p = await open(c); return p; };
  const open = async c => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL0); await p.waitForFunction(() => window.views !== null && typeof S !== 'undefined' && !!S.units); return p; };
  const link = p => p.evaluate(async () => { gh.repo = 'demo/data'; gh.token = 'faux-jeton-de-test'; ghSave(); await ghSync(true); return gh.msg; });
  const sync = p => p.evaluate(async () => { await ghSync(true); return gh.msg; });
  const add = (p, id) => p.evaluate(id => { S.faidas.push({ id, text: id, cat: 'x' }); save(); }, id);
  const ids = p => p.evaluate(() => S.faidas.map(x => x.id).sort());

  const A = await dev(), B = await dev();
  await T('premier envoi, puis un appareil neuf reçoit tout sans rien écraser', async () => {
    await A.evaluate(() => { S.settings.rep = 77; markLearned(S.units[100], todayStr()); IDEAS.save([{ id: 'i1', t: 'idée', c: 'x', d: '1' }]); save(); }); await add(A, 'a1'); await link(A); assert.equal(hub.puts, 1);
    await add(B, 'b0'); await link(B);
    assert.deepEqual(await ids(B), ['a1', 'b0']); assert.deepEqual(await B.evaluate(() => [S.settings.rep, S.units[100].s, IDEAS.list().length]), [77, 'mem', 1]); assert.equal(hub.file.settings.rep, 77);
  });
  await T('modifications des deux côtés', async () => {
    await add(A, 'a2'); await A.evaluate(() => { S.faidas = S.faidas.filter(x => x.id !== 'a1'); logOf('2026-12-29').reps = 3; save(); }); await add(B, 'b1'); await B.evaluate(() => { logOf('2026-12-29').reps = 4; save(); });
    await sync(A); await sync(B); await sync(A); assert.deepEqual(await ids(A), ['a2', 'b0', 'b1']); assert.deepEqual(await ids(B), await ids(A)); assert.equal(await A.evaluate(() => S.log['2026-12-29'].reps), 7);
  });
  await T('un autre appareil écrit pendant l’envoi (409)', async () => {
    await add(A, 'a3'); hub.race = () => { hub.file = JSON.parse(JSON.stringify(hub.file)); hub.file.faidas.push({ id: 'c1', text: 'c' }); hub.sha++; };
    await sync(A); assert.ok((await ids(A)).includes('c1')); assert.ok(hub.file.faidas.some(x => x.id === 'a3') && hub.file.faidas.some(x => x.id === 'c1'));
  });
  await T('réponse perdue après écriture : pas de double compte', async () => {
    await A.evaluate(() => { S.log['2026-12-29'].reps += 10; save(); }); hub.lose = true; assert.match(await sync(A), /فشل/);
    await sync(B); await B.evaluate(() => { S.log['2026-12-29'].reps += 1; save(); }); await sync(B); await A.evaluate(() => { S.log['2026-12-29'].reps += 2; save(); }); await sync(A); await sync(B);
    assert.equal(await A.evaluate(() => S.log['2026-12-29'].reps), 20); assert.equal(await B.evaluate(() => S.log['2026-12-29'].reps), 20);
  });
  await T('fichier de plus de 1 Mo', async () => { hub.big = true; await add(B, 'b2'); assert.doesNotMatch(await sync(B), /فشل/); assert.ok(hub.file.faidas.some(x => x.id === 'b2')); hub.big = false; await sync(A); });
  await T('copie distante illisible ou étrangère : rien n’est écrit', async () => {
    const p0 = hub.puts; hub.raw = Buffer.from('{oups').toString('base64'); await add(A, 'a4'); assert.match(await sync(A), /فشل/); hub.raw = enc({ autre: 1 }); assert.match(await sync(A), /فشل/); assert.equal(hub.puts, p0); hub.raw = null; await sync(A);
  });
  await T('hors ligne ou jeton refusé : les données locales restent', async () => { hub.status = 401; await add(A, 'a5'); assert.match(await sync(A), /فشل/); assert.ok((await ids(A)).includes('a5')); hub.status = 0; await sync(A); assert.ok(hub.file.faidas.some(x => x.id === 'a5')); });
  await T('stockage local perdu sur un appareil lié : ce vide n’efface pas les autres', async () => {
    const before = hub.file.faidas.length; await B.evaluate(() => { localStorage.setItem('masari.v1', '{abîmé'); }); await B.reload(); await B.waitForFunction(() => typeof S !== 'undefined' && !!S.units); await sync(B); assert.equal(hub.file.faidas.length, before); assert.equal((await ids(B)).length, before); assert.equal(await B.evaluate(() => S.settings.rep), 77);
  });
  await T('« tout effacer » sur un appareil n’efface pas GitHub', async () => { const before = hub.file.faidas.length; B.once('dialog', d => d.accept()); await B.evaluate(() => { location.hash = '#/settings'; }); await B.click('[data-act=reset]'); await B.waitForTimeout(200); await sync(B); assert.equal(hub.file.faidas.length, before); assert.equal((await ids(B)).length, before); });
  await T('saisie en cours : la fusion automatique attend', async () => {
    await sync(A); await add(A, 'a6'); await sync(A); await B.evaluate(() => { location.hash = '#/faidas'; }); await B.waitForTimeout(100); await B.evaluate(() => openSheet('<input id="zz">')); await B.evaluate(() => ghSync()); assert.ok(!(await ids(B)).includes('a6')); assert.ok(!(await B.evaluate(() => document.querySelector('#sheet').hidden)));
    await B.evaluate(() => closeSheet()); await sync(B); assert.ok((await ids(B)).includes('a6'));
  });
  await T('deux fenêtres sur le même PC', async () => {
    const A2 = await open(A.context()); await add(A2, 'w1'); await A.waitForTimeout(150); assert.ok((await ids(A)).includes('w1'));
    await A.evaluate(() => openSheet('x')); await add(A2, 'w2'); await A.waitForTimeout(150); await add(A, 'w3'); await A2.waitForTimeout(150); assert.ok((await ids(A2)).includes('w3') && (await ids(A2)).includes('w2')); await A.evaluate(() => closeSheet()); await A2.close();
  });
  await T('retour à une copie précédente, sur tous les appareils', async () => {
    await sync(A); await sync(B); const ref = await ids(B); await add(A, 'faux'); await sync(A); await sync(B); assert.ok((await ids(B)).includes('faux'));
    await B.evaluate(() => { location.hash = '#/sync'; }); await B.waitForSelector('[data-sy=open]'); await B.click('[data-sy=open]'); B.once('dialog', d => d.accept()); await B.click('[data-sy=back]'); await B.waitForTimeout(400); assert.deepEqual(await ids(B), ref); await sync(B); await sync(A); assert.deepEqual(await ids(A), ref);
  });
  await T('écran d’affichage : lit, n’écrit jamais', async () => {
    const W = await dev({ viewport: { width: 1280, height: 800 } }); await W.evaluate(() => { gh.ro = true; ghSave(); }); const p0 = hub.puts; await link(W); await W.evaluate(() => { S.settings.rep = 1; save(); }); await sync(W); assert.equal(hub.puts, p0); assert.equal(await W.evaluate(() => S.settings.rep), 77);
    await W.evaluate(() => { location.hash = '#/wall'; }); await W.waitForSelector('.wl-clock'); await W.context().close();
  });
  await T('aucune barre horizontale, toutes tailles', async () => {
    for (const [w, h] of [[360, 740], [412, 915], [800, 1280], [1280, 800], [1920, 1080]]) { await A.setViewportSize({ width: w, height: h }); for (const v of ['today', 'plan', 'map', 'library', 'more', 'settings', 'sync', 'tasks', 'fin', 'health', 'mushaf', 'wall']) { await A.evaluate(v => { location.hash = '#/' + v; }, v); await A.waitForTimeout(60); const o = await A.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(o <= 0, `${v} ${w}px : +${o}`); } }
  });
  assert.deepEqual(errs, []); console.log(`\n${n} tests OK`); await br.close();
})().catch(e => { console.error(e); process.exit(1); });
