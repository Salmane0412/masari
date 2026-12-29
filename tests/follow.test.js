// Suivi de récitation : mot perdu entre deux phrases reconnues. Lance les vraies fonctions de app.js, sans navigateur.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('app.js'), context = vm.createContext({ window: {} });
const part = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return app.slice(i, j); };
vm.runInContext(read('data.js'), context);
vm.runInContext([
  app.slice(0, app.indexOf('/* ---------- dates ---------- */')),
  app.match(/^const normAr = .*$/m)[0], app.match(/^const wordsOf = .*$/m)[0],
  part('const normW =', 'function applyTheme()').replace(/^function expectedOf.*$/m, ''),
  part('function followEval(', 'const fol ='),
  part('const cleanHeard =', 'const near ='),
].join('\n'), context);
const { Q, expectedRange, followEval, followEvalTwoPass, cleanHeard } =
  vm.runInContext('({ Q, expectedRange, followEval, followEvalTwoPass, cleanHeard })', context);

// Même calcul des bords de phrase que heardWords() dans app.js
const hear = chunks => { const edges = new Set(); let n = 0; const words = chunks.flatMap(c => { const w = Array.isArray(c) ? c : cleanHeard(c); if (w.length) { edges.add(n); edges.add(n + w.length - 1); } n += w.length; return w; }); return { words, edges }; };
const gMulk = Q.ayas.findIndex(a => a[0] === 67 && a[1] === 1), mulk = expectedRange(gMulk, gMulk + 2);
const marks = (chunks, e = mulk) => { const h = hear(chunks), r = followEval(e.exp, h.words, 0, e.owner, h.edges); const of = s => Array.from(e.exp).filter((_, k) => r.st[k] === s); return { bad: of('bad'), chk: of('chk'), r }; };
let n = 0; const T = (name, f) => { f(); n++; console.log('✓', name); };

const A = 'تبارك الذي بيده الملك وهو على كل شيء قدير';
T('mot perdu entre deux phrases : à vérifier, pas faux', () => { const m = marks([A, 'الذي خلق الموت والحياة', 'أيكم أحسن عملا وهو العزيز الغفور']); assert.deepEqual([m.bad.length, m.chk], [0, ['ليبلوكم']]); });
T('même mot oublié au milieu d’une phrase : toujours faux', () => { const m = marks([A, 'الذي خلق الموت والحياة أيكم أحسن عملا وهو العزيز الغفور']); assert.deepEqual([m.bad, m.chk.length], [['ليبلوكم'], 0]); });
T('coupure ailleurs dans l’aya : l’oubli reste faux', () => { const m = marks([A, 'الذي خلق الموت والحياة أيكم أحسن', 'عملا وهو العزيز الغفور']); assert.deepEqual([m.bad, m.chk.length], [['ليبلوكم'], 0]); });
T('jonction sans mot perdu : rien à signaler', () => { const m = marks([A, 'الذي خلق الموت والحياة', 'ليبلوكم أيكم أحسن عملا وهو العزيز الغفور']); assert.deepEqual([m.bad.length, m.chk.length], [0, 0]); });
T('phrase suivante encore provisoire : aucune erreur', () => { const h = hear([A, 'الذي خلق الموت والحياة']); const r = followEvalTwoPass(mulk.exp, h.words, cleanHeard('أيكم أحسن عملا'), 0, mulk.owner, h.edges); assert.equal(r.st.filter(s => s === 'bad').length, 0); });

// Tout le Coran : dans chaque aya d'au moins 7 mots, on retire un mot du milieu, avec puis sans coupure à cet endroit.
let cut = { tot: 0, bad: 0, chk: 0 }, mid = { tot: 0, bad: 0, chk: 0 };
for (let g = 0; g < Q.ayas.length; g++) {
  const e = expectedRange(g, g), L = e.exp.length; if (L < 7) continue; const k = L >> 1;
  for (const [o, chunks] of [[cut, [e.exp.slice(0, k), e.exp.slice(k + 1)]], [mid, [[...e.exp.slice(0, k), ...e.exp.slice(k + 1)]]]]) {
    const h = hear(chunks), st = followEval(e.exp, h.words, 0, e.owner, h.edges).st; o.tot++; if (st.includes('bad')) o.bad++; if (st.includes('chk')) o.chk++;
  }
}
console.log('  jonction', JSON.stringify(cut), '· milieu', JSON.stringify(mid));
T('Coran entier : une jonction ne crée aucune erreur, un oubli en pleine phrase reste détecté', () => { assert.ok(cut.tot > 4000); assert.equal(cut.bad, 0); assert.ok(mid.bad / mid.tot > 0.9, String(mid.bad / mid.tot)); });

// Trois cas relevés par la relecture de Codex (docs/rapports/2026-12-codex-V1.md), avec le résultat attendu après correction
const ref = (s, v) => Q.ayas.findIndex(a => a[0] === s && a[1] === v), arr = x => Array.from(x);
const BASM = cleanHeard('بسم الله الرحمن الرحيم'), one = (e, w) => followEval(e.exp, w, 0, e.owner, new Set([0, w.length - 1]));
const badOf = (e, r) => arr(e.exp).filter((_, k) => r.st[k] === 'bad');
T('V1-1, 2:221 : le mot oublié lui-même est signalé, sans fausse reprise', () => { const e = expectedRange(ref(2, 221), ref(2, 221)), k = e.exp.length >> 1; assert.equal(e.exp[k], 'خير'); const r = one(e, arr(e.exp).filter((_, i) => i !== k)); assert.equal(r.st[k], 'bad'); assert.equal(badOf(e, r).length, 1); assert.equal(r.reps, 0); });
T('V1-2, basmala dans la phrase entre deux sourates : aucune erreur, aux 113 passages', () => {
  for (let s = 1; s < 114; s++) { const g = ref(s + 1, 1), last = expectedRange(g - 1, g - 1).exp.length, e = expectedRange(g - 1, g + 2), w = arr(e.exp);
    const r = one(e, [...w.slice(0, last), ...(s + 1 === 9 ? [] : BASM), ...w.slice(last)]); assert.deepEqual([badOf(e, r).length, r.reps, arr(r.st).filter(x => x === 'ok').length], [0, 0, w.length], `${s} vers ${s + 1}`); } });
T('basmala qui fait partie du texte (1:1 et 27:30) : toujours suivie, même répétée', () => {
  const f = expectedRange(ref(1, 1), ref(1, 7)), w = arr(f.exp); let r = one(f, [...w.slice(0, 4), ...w]); assert.deepEqual([badOf(f, r).length, r.reps, r.p], [0, 1, w.length]);
  const e = expectedRange(ref(27, 29), ref(27, 31)); r = one(e, arr(e.exp)); assert.equal(arr(r.st).filter(x => x === 'ok').length, e.exp.length); });
T('V1-3, reprise provisoire mal reconnue : aucune erreur affichée, tout le Coran', () => {
  let seen = 0; for (let g = 0; g < Q.ayas.length; g++) { const e = expectedRange(g, g), w = arr(e.exp); if (w.length < 7) continue;
    const done = w.slice(0, -1), again = w.slice(); again[5] = 'رياضيات'; const r = followEvalTwoPass(e.exp, done, again, 0, e.owner, new Set([0, done.length - 1])); if (r.reps) seen++; assert.equal(badOf(e, r).length, 0, `${Q.ayas[g][0]}:${Q.ayas[g][1]}`); }
  assert.ok(seen > 3900, String(seen)); });
T('une vraie erreur du texte final reste affichée pendant du provisoire', () => { const h = hear([A + ' الذي خلق الموت والحياة أيكم أحسن عملا وهو العزيز الغفور']); const r = followEvalTwoPass(mulk.exp, h.words, cleanHeard('الذي خلق سبع'), 0, mulk.owner, h.edges); assert.ok(badOf(mulk, r).includes('ليبلوكم')); });
T('Coran entier : chaque mot intérieur oublié est signalé à sa place (au moins 99,9 %)', () => {
  let tot = 0, hit = 0; for (let g = 0; g < Q.ayas.length; g++) { const e = expectedRange(g, g), w = arr(e.exp); for (let k = 2; k < w.length - 2; k++) { const h = w.slice(); h.splice(k, 1); tot++; if (one(e, h).st[k] === 'bad') hit++; } }
  console.log(`  ${hit} oublis signalés sur ${tot}`); assert.ok(hit / tot >= 0.999); });
T('Coran entier récité sans faute : aucune erreur', () => { let words = 0; for (let s = 1; s <= 114; s++) { const g = ref(s, 1), z = s < 114 ? ref(s + 1, 1) - 1 : Q.ayas.length - 1, e = expectedRange(g, z), w = arr(e.exp); words += w.length;
    for (const h of [w, Q.ayas.slice(g, z + 1).flatMap((a, i) => { let t = cleanHeard(a[2].replace(/\u0670/g, '')); return i === 0 && s !== 1 && s !== 9 ? t.slice(4) : t; })]) assert.equal(badOf(e, one(e, h)).length, 0, String(s)); } assert.equal(words, 77433); });
console.log(`\n${n} tests OK`);
