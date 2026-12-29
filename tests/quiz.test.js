const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const context = vm.createContext({ window: {} });
const app = read('app.js');
vm.runInContext(read('data.js'), context);
// Charger l’index et le générateur de la PWA sans initialiser le DOM.
vm.runInContext([
  app.slice(0, app.indexOf('/* ---------- dates ---------- */')),
  app.match(/^const refOf = .*$/m)[0],
  app.slice(app.indexOf('/* ---------- tests et QCM ---------- */'), app.indexOf('let quiz = null;')),
  'let seed = 2277;',
  'Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;',
].join('\n'), context);
const { Q, normAr, refOf, qNext, qPrev, qMut, qSurah, buildQuiz } =
  vm.runInContext('({ Q, normAr, refOf, qNext, qPrev, qMut, qSurah, buildQuiz })', context);

const normalize = text => normAr(text).replace(/\s+/g, ' ').trim();
const checkOptions = q => {
  const key = `${q.type} ${refOf(q.g)}`;
  assert.equal(q.opts.length, 4, key);
  assert.equal(q.opts.filter(o => o.ok).length, 1, key);
  assert.equal(new Set(q.opts.map(o => normalize(o.t))).size, 4, key);
};
const total = {};
for (const [type, make, offset] of [['next', qNext, 1], ['prev', qPrev, -1], ['mut', qMut, 0]]) {
  total[type] = 0;
  for (let g = 0; g < Q.ayas.length; g++) {
    const q = make(g);
    if (!q) continue;
    checkOptions(q);
    assert.ok(q.ask.includes(refOf(g)), `référence du verset donné (${type}, ${g})`);
    assert.equal(q.full, Q.ayas[g + offset][2]);
    total[type]++;
  }
  assert.ok(total[type] > 0, type);
}

const verses = Q.ayas.map(([chapter, verse, text]) => {
  const words = text.split(/\s+/);
  const body = verse === 1 && chapter !== 1 && chapter !== 9 ? words.slice(4) : words;
  return {
    chapter,
    text: normalize(body.join(' ')),
    prompt: normalize(words.slice(0, 16).join(' ') + (words.length > 16 ? ' …' : '')),
  };
});
const chaptersFor = field => {
  const index = new Map();
  for (const verse of verses) {
    const key = verse[field];
    if (!index.has(key)) index.set(key, new Set());
    index.get(key).add(verse.chapter);
  }
  return index;
};
const byText = chaptersFor('text'), byPrompt = chaptersFor('prompt');
let excluded = 0, surah = 0;
verses.forEach(({ text, prompt }, g) => {
  const q = qSurah(g);
  if (byText.get(text).size > 1 || byPrompt.get(prompt).size > 1) {
    assert.equal(q, null, `sourate ambiguë (${refOf(g)})`);
    excluded++;
  } else if (q) {
    checkOptions(q);
    surah++;
  }
});
assert.ok(excluded > 0 && surah > 0);

const mixed = buildQuiz('units', [0, 1, 2, 3], 40);
assert.equal(mixed.length, 40);
mixed.forEach(checkOptions);
console.log(`Quiz OK · suivant ${total.next}, précédent ${total.prev}, similaires ${total.mut}, sourate ${surah}, versets ambigus écartés ${excluded}, mixtes ${mixed.length}`);
