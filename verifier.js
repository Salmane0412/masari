#!/usr/bin/env node
// Contrôle d'un lot Codex : fichiers autorisés, compte rendu, tests. Usage : node verifier.js C2 [référence de base]
const { execFileSync: run, spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const lot = process.argv[2], base = process.argv[3] || 'origin/essai-fusion-2026-12';
const mod = n => [`${n}.js`, `tests/${n}.test.js`];
const FILES = {
  C1: mod('pace'), C2: mod('weak'), C3: mod('mutash'), C4: mod('exporter'), C5: mod('daily'), C6: mod('ics'), C7: mod('fasts'), C8: mod('finstats'),
  C9: [...mod('nutri'), 'scripts/ciqual.py', 'library/foods.json'],
  C10: ['scripts/veille.py', 'veille/feeds.json', 'tests/test_veille.py'],
  C11: mod('courses'), C12: ['scripts/dnslists.py', 'tests/test_dnslists.py'],
  C13: ['library/btl1-siem.json', 'library/btl1-forensique.json', 'library/btl1-incident.json', 'library/courses.json', 'tests/library.test.js'],
  C14: mod('bilan'), C15: mod('reader'), C16: [...mod('skills'), 'library/skills.json'], C17: [...mod('meals'), 'library/meals.json'], C18: mod('mirath'),
  C19: ['library/francais-1.json', 'library/courses.json', 'tests/library.test.js'],
  V1: [], V2: [], V3: [], V5: [], V6: [], V7: [],
  Q1: ['tasks.js', 'tests/tasks.test.js'], Q2: ['finui.js', 'tests/finui.test.js'], Q3: ['tests/charge.pw.js'], Q4: ['tests/acces.pw.js'],
};
// Page d'un lot : la branche part de celle du lot C, ses fichiers sont donc admis aussi.
const PAGE = { P2: 'weak', P5: 'daily', P6: 'ics', P8: 'finstats', P9: 'nutri', P11: 'courses' };
const FROM = { C17: 'C9', C19: 'C13' };
for (const [p, n] of Object.entries(PAGE)) { FILES[p] = [`${n}ui.js`, `tests/${n}ui.test.js`]; FROM[p] = 'C' + p.slice(1); }
if (!FILES[lot]) { console.error('Lot inconnu. Exemple : node verifier.js C2'); process.exit(2); }
const git = (...a) => run('git', a, { encoding: 'utf8' }).trim();
process.chdir(git('rev-parse', '--show-toplevel'));
let bad = 0; const ko = m => { bad++; console.log('KO  ' + m); }, ok = m => console.log('OK  ' + m);

const report = `docs/rapports/2026-12-codex-${lot}.md`, from = FROM[lot],
  allowed = new Set([...FILES[lot], report, ...(from ? [...FILES[from], `docs/rapports/2026-12-codex-${from}.md`] : [])]);
const changed = git('-c', 'core.quotepath=off', 'diff', '--name-only', '--no-renames', `${base}...HEAD`).split('\n').filter(Boolean);
if (git('status', '--porcelain')) ko('des changements ne sont pas dans un commit : ils ne sont pas contrôlés');
const out = changed.filter(f => !allowed.has(f));
out.length ? ko('fichiers hors du lot : ' + out.join(', ')) : ok(`${changed.length} fichier(s) modifié(s), tous dans le lot`);

let state = '';
if (!fs.existsSync(report)) ko('compte rendu absent : ' + report);
else {
  state = fs.readFileSync(report, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)[0].trim();
  /^État : (prêt à relire|question|bloqué)$/.test(state) ? ok(state) : ko('première ligne du compte rendu : « État : prêt à relire », « État : question » ou « État : bloqué »');
}
if (state === 'État : prêt à relire') { const miss = FILES[lot].filter(f => !fs.existsSync(f)); miss.length ? ko('fichiers attendus absents : ' + miss.join(', ')) : ok('fichiers attendus présents'); }

const test = (cmd, args, name) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 300000 });
  if (r.status === 0) return ok(name);
  ko(name + '\n' + ((r.error ? r.error.message : '') + (r.stdout || '') + (r.stderr || '')).split('\n').slice(-15).join('\n'));
};
for (const f of fs.readdirSync('tests').sort()) if (f.endsWith('.test.js')) test(process.execPath, [path.join('tests', f)], f);
const py = process.platform === 'win32' ? 'python' : 'python3';
for (const f of fs.readdirSync('tests').sort()) if (/^test_.*\.py$/.test(f)) test(py, [path.join('tests', f)], f);
console.log(bad ? `\n${bad} point(s) à corriger` : '\nTout est bon'); process.exit(bad ? 1 : 0);
