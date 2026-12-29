// Service worker : ouverture sans réseau, arrivée des mises à jour (V changé ou oublié), jamais deux versions mélangées.
// NODE_PATH=<playwright> node tests/update.pw.js   (sert une copie temporaire du site)
const { chromium } = require('playwright'); const assert = require('node:assert/strict'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const root = path.join(__dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'masari-')); fs.cpSync(root, dir, { recursive: true, filter: s => !/[\\/](\.git|android|docs|node_modules)$/.test(s) });
const MT = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/json' };
let delay = 0, hits = []; const srv = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'); hits.push(p); setTimeout(() => fs.readFile(path.join(dir, p), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MT[p.split('.').pop()] || 'text/plain', 'cache-control': 'max-age=600' }); r.end(b); }), delay); });
const edit = (f, fn) => fs.writeFileSync(path.join(dir, f), fn(fs.readFileSync(path.join(dir, f), 'utf8')));
const setV = n => edit('sw.js', s => s.replace(/masari-v\d+/, 'masari-v' + n)), mark = t => { edit('app.js', s => s.replace(/\n?window\.MK=.*/g, '') + `\nwindow.MK='${t}';`); edit('wallui.js', s => s.replace(/\n?window\.MK2=.*/g, '') + `\nwindow.MK2='${t}';`); };
let n = 0; const T = async (m, f) => { await f(); n++; console.log('✓', m); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const U = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), c = await b.newContext(), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await c.route(/everyayah|fonts\.g|api\.github/, r => r.abort());
  const marks = () => p.evaluate(() => [window.MK, window.MK2]).catch(() => []), until = async t => { for (let i = 0; i < 60; i++) { const m = await marks(); if (m[0] && m[1]) assert.equal(m[0], m[1]); if (m[0] === t && m[1] === t) return; await p.waitForTimeout(150); } assert.fail('version ' + t + ' jamais arrivée'); };
  // ancienne version du service worker (réseau d'abord), comme sur le téléphone aujourd'hui
  const now = fs.readFileSync(path.join(dir, 'sw.js')); fs.writeFileSync(path.join(dir, 'sw.js'), "const V='masari-v66';self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(['./','index.html','app.js'])).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(fetch(e.request,{cache:'no-cache'}).catch(()=>caches.match(e.request)))});");
  const V0 = String(now).match(/masari-v\d+/)[0], v0 = +V0.slice(8); mark('A'); await p.goto(U); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500);
  await T('passage de l’ancien service worker au nouveau', async () => { fs.writeFileSync(path.join(dir, 'sw.js'), now); mark('B'); await p.goto(U + '?x'); await until('B'); let k; for (let i = 0; i < 60 && k !== V0; i++) { await p.waitForTimeout(150); k = await p.evaluate(async () => (await caches.keys()).join()).catch(() => ''); } assert.equal(k, V0); await p.waitForTimeout(600); });
  await T('ouverture depuis le cache, même si le serveur est lent', async () => { await p.waitForTimeout(500); delay = 1500; hits = []; const t = Date.now(); await p.goto(U, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.hero-title'); assert.ok(Date.now() - t < 1200, 'lent : ' + (Date.now() - t) + ' ' + hits.slice(0, 60)); delay = 0; });
  await T('V changé : la nouvelle version arrive seule', async () => { await p.waitForTimeout(1800); await p.evaluate(() => sessionStorage.clear()); mark('C'); setV(v0 + 1); await p.goto(U); await until('C'); });
  await T('saisie en cours : pas de rechargement, puis mise à jour en quittant l’écran', async () => {
    await p.waitForTimeout(500); await p.goto(U + '#/settings'); await p.waitForTimeout(300); await p.evaluate(() => sessionStorage.clear()); await p.click('#st-rep'); mark('D'); setV(v0 + 2); await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await p.waitForTimeout(1500); assert.equal((await marks())[0], 'C');
    await p.evaluate(() => { document.activeElement.blur(); Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await until('D');
  });
  await T('V oublié : la vérification rattrape', async () => { await p.waitForTimeout(500); await p.evaluate(() => { sessionStorage.clear(); localStorage.removeItem('masari.chk'); }); mark('E'); await p.goto(U + '?y'); await until('E'); });
  await T('hors ligne dès la première visite : leçons, bibliothèque, polices, couleurs', async () => {
    await new Promise(r => srv.closeAllConnections ? (srv.closeAllConnections(), srv.close(r)) : srv.close(r));
    await p.goto(U + '#/mushaf/3'); await p.reload(); await p.waitForSelector('#mp-page-box i[class^=tj-]', { timeout: 6000 });
    assert.deepEqual(await p.evaluate(async () => [(await fetch('library/index.json')).ok, (await fetch('lessons/btl1.html')).ok, (await document.fonts.load('20px "Amiri Quran"', 'ب')).length > 0, (await document.fonts.load('700 20px Cairo', 'ب')).length > 0]), [true, true, true, true]);
  });
  assert.deepEqual(errs, []); console.log(`\n${n} tests OK`); await b.close(); fs.rmSync(dir, { recursive: true }); process.exit();
})().catch(e => { console.error(e); process.exit(1); });
