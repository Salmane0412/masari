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
console.log(`\n${n} tests OK`);
