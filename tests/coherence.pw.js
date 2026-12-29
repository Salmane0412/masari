// Parcours réels dans le navigateur : python3 -m http.server 8765, puis node tests/coherence.pw.js
const { chromium, devices } = require('playwright'), assert = require('node:assert/strict');
const base = process.argv[2] || 'http://localhost:8765/';
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 }), p = await ctx.newPage(), errs = [];
  p.setDefaultTimeout(4000);
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept(d.type() === 'prompt' ? 'فئة تجربة' : undefined));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  let bad = 0, n = 0; const T = async (name, f) => { n++; try { await f(); console.log('✓', name); } catch (e) { bad++; console.log('✗', name, '·', String(e.message).slice(0, 300)); } };
  const go = async h => { await p.evaluate(h => { location.hash === h ? route() : location.hash = h; }, h); await p.waitForTimeout(120); };
  const txt = s => p.locator(s).first().innerText();
  await p.addInitScript(() => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('masari.ideas', JSON.stringify([{ id: 'old1', t: 'فكرة قديمة', c: 'علم', d: '2026-11-01' }])); } });
  await p.goto(base); await p.waitForFunction(() => document.querySelector('#view').children.length > 0);
  await T('idées : les anciennes sont reprises et entrent dans la sauvegarde', async () => {
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('masari.v1')).ideas[0].t), 'فكرة قديمة');
    assert.equal(await p.evaluate(() => localStorage.getItem('masari.ideas')), null);
    await go('#/ideas'); await p.fill('#idea-t', 'فكرة جديدة'); await p.click('[data-act=idea-add]'); await p.reload(); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => S.ideas.length), 2);
  });
  await T('tâches : ajout rapide, tri par priorité dans les projets, fin', async () => {
    await go('#/tasks'); for (const t of ['عادية #العمل', 'عاجلة #العمل !1', 'مهمة #العمل !2']) { await p.fill('#tk-quick', t); await p.press('#tk-quick', 'Enter'); await p.waitForTimeout(60); }
    await p.click('[data-tk=tab][data-k=all]'); assert.deepEqual(await p.locator('.trow .tt').allInnerTexts(), ['عاجلة', 'مهمة', 'عادية']);
    await p.locator('.tchk').first().click(); await p.waitForTimeout(400); assert.equal(await p.locator('.trow').count(), 2);
  });
  await T('finances : le montant saisi reste après changement de type ou nouvelle catégorie', async () => {
    await go('#/fin'); await p.click('[data-fn=starter]'); await p.waitForTimeout(150); await go('#/fin'); await p.click('[data-fn=tx-new][data-k=out]');
    await p.fill('#fn-amt', '12,50'); await p.fill('#fn-note', 'خبز'); await p.click('[data-fn=cat-add]'); assert.equal(await p.inputValue('#fn-amt'), '12,50'); assert.equal(await p.inputValue('#fn-cat'), 'فئة تجربة');
    await p.click('[data-fn=tx-kind][data-k=in]'); assert.equal(await p.inputValue('#fn-amt'), '12,50'); await p.click('[data-fn=tx-kind][data-k=out]'); await p.click('[data-fn=tx-save]');
    assert.equal(await p.evaluate(() => S.fin.tx[0].amt), 12.5);
  });
  await T('cours : un paquet déjà ajouté s’ouvre au lieu d’être doublé', async () => {
    for (let k = 0; k < 2; k++) { await go('#/study'); await p.locator('#st-lib [data-st=lib]').first().click(); await p.waitForTimeout(300); }
    assert.equal(await p.evaluate(() => S.study.courses.length), 1); assert.match(await p.evaluate(() => location.hash), /course/);
    await p.click('[data-st=start][data-m=all]'); await p.locator('[data-st=pick]').first().click(); await p.click('[data-st=next]');
  });
  await T('sport : programme, séance, série, fin', async () => {
    await go('#/gym'); await p.locator('[data-gy=plan]').first().click(); await p.locator('[data-gy=start]').first().click(); await p.waitForTimeout(150);
    await p.locator('[data-gyf=w]').first().fill('40'); await p.locator('[data-gyf=r]').first().fill('10'); await p.locator('[data-gy=done]').first().click(); await p.click('[data-gy=finish]'); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => S.gym.logs.length), 1);
  });
  await T('santé, prière, fawa’id, livre', async () => {
    await go('#/health'); await p.fill('#hl-newW', '80'); await p.click('[data-act=hl-weight]'); assert.equal(await p.evaluate(() => S.health.weights.length), 1);
    await go('#/salat'); await p.locator('[data-sl=fard]').first().click(); await p.locator('[data-sl=dk-tap]').first().click();
    await go('#/faidas'); await p.click('[data-act=fa-new]'); await p.fill('#fa-text', 'فائدة'); await p.click('[data-act=fa-save]'); assert.equal(await p.evaluate(() => S.faidas.length), 1);
    await go('#/books'); await p.click('[data-act=book-new]'); await p.fill('#bk-title', 'متن'); await p.fill('#bk-text', 'أ\nب\nج\nد\nه'); await p.click('[data-act=book-save]'); await p.waitForTimeout(150); assert.match(await p.evaluate(() => location.hash), /book\/k/);
  });
  await T('quiz : de la première question au résultat', async () => {
    await go('#/tests'); await p.click('[data-act=quiz-start]'); for (let i = 0; i < 10; i++) { await p.locator('[data-act=quiz-pick]').first().click(); await p.click('[data-act=quiz-next]'); }
    assert.equal(await p.evaluate(() => S.tests.length), 1);
  });
  await T('minuteur d’aide : jamais à zéro quand on ouvre la page directement', async () => { await go('#/urge'); assert.match(await txt('#urge-time'), /^1[45]:/); });
  await T('sauvegarde puis import : même contenu', async () => {
    const s = await p.evaluate(() => JSON.stringify(S)); await go('#/settings'); await p.setInputFiles('#imp', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(s) }); await p.waitForTimeout(300);
    assert.deepEqual(await p.evaluate(() => [S.ideas.length, S.tasks.items.length, S.fin.tx.length]), [2, 3, 1]);
  });
  await T('hors ligne : démarrage et pages déjà vues', async () => {
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500); await p.reload(); await p.waitForTimeout(400); await go('#/study'); await p.waitForTimeout(300);
    await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(600); assert.ok(await p.locator('#view > *').count()); await go('#/study'); await p.waitForTimeout(300); assert.ok(await p.locator('#st-lib [data-st=lib]').count(), 'liste des cours vide hors ligne');
    await go('#/library'); await p.waitForTimeout(400); console.log('  bibliothèque hors ligne :', (await txt('#packs')).slice(0, 60)); await ctx.setOffline(false);
  });
  await T('aucune erreur JavaScript', async () => assert.deepEqual(errs, []));
  await b.close(); console.log(`${n - bad}/${n}`); process.exit(bad ? 1 : 0);
})();
