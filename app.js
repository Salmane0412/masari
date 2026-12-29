'use strict';
/* Masari — suivi personnel de mémorisation et d'étude. Données stockées localement (localStorage). */
// Passage à cette version : une ancienne index.html encore en cache ne charge pas les nouveaux fichiers. On la redemande une fois, à une adresse neuve.
if (typeof WEAK === 'undefined' && typeof location !== 'undefined' && location.protocol.startsWith('http')) {
  let vu = true; try { vu = !!sessionStorage.getItem('masari.idx'); sessionStorage.setItem('masari.idx', '1'); } catch (e) { }
  if (!vu) { location.replace(location.pathname + '?maj=' + Date.now() + location.hash); throw new Error('index.html ancienne : rechargement'); }
}
const Q = window.QDATA;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const AR = '٠١٢٣٤٥٦٧٨٩';
const toAr = n => String(n); // chiffres latins (0-9) partout
const BISM_TOKENS = 4; // « بسم الله الرحمن الرحيم » = 4 mots, retirée à l'affichage du 1er verset (texte source inchangé)

/* ---------- index du Coran ---------- */
const first = {}; let tot = 0;
Q.chapters.forEach(c => { first[c[0]] = tot; tot += c[3]; });
const CH = Object.fromEntries(Q.chapters.map(c => [c[0], { id: c[0], ar: c[1], tr: c[2], n: c[3] }]));
const gi = (s, a) => first[s] + a - 1;
const qStart = Q.quarters.map(([s, a]) => gi(s, a)); qStart.push(tot);
const pStart = Q.pages.map(([s, a]) => gi(s, a)); pStart.push(tot);
const NQ = 240;
const G = window.PROG;
function bs(arr, g) { let lo = 0, hi = arr.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= g) lo = m; else hi = m - 1; } return lo; }
const pageF = g => { const p = bs(pStart, g); return p + (g - pStart[p]) / (pStart[p + 1] - pStart[p]); };
function unitInfo(i) {
  const a = qStart[i], b = qStart[i + 1] - 1, A = Q.ayas[a], B = Q.ayas[b];
  const label = `${CH[A[0]].ar} ${A[1]} – ${B[0] !== A[0] ? CH[B[0]].ar + ' ' : ''}${B[1]}`;
  return { i, a, b, A, B, label, hizb: (i >> 2) + 1, rub: (i % 4) + 1, pages: pageF(b + 1) - pageF(a) };
}
const UI = Array.from({ length: NQ }, (_, i) => unitInfo(i));
const chRange = c => [first[c], first[c] + CH[c].n - 1];
function unitsInRange(g1, g2) { // rub' dont au moins la moitié des versets est dans [g1,g2]
  const out = [];
  for (let i = 0; i < NQ; i++) { const a = qStart[i], b = qStart[i + 1] - 1; const ov = Math.min(b, g2) - Math.max(a, g1) + 1; if (ov > 0 && ov * 2 >= (b - a + 1)) out.push(i); }
  return out;
}

/* ---------- dates ---------- */
function ringHtml(frac, label, sub, size) {
  const r = 54, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, frac)));
  return `<div class="ringbox"><svg viewBox="0 0 128 128" width="${size || 150}" height="${size || 150}" role="img" aria-label="${label}"><circle cx="64" cy="64" r="${r}" fill="none" stroke="var(--line)" stroke-width="10"/><circle cx="64" cy="64" r="${r}" fill="none" stroke="var(--accent)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 64 64)"/></svg><div class="ringtxt"><b>${label}</b><span>${sub}</span></div></div>`;
}
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => ymd(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const addMonths = (s, n) => { const d = parseD(s); d.setMonth(d.getMonth() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const fmtD = (s, o = { day: 'numeric', month: 'short' }) => parseD(s).toLocaleDateString('ar-u-nu-latn-ca-gregory', o);

/* ---------- état ---------- */
const KEY = 'masari.v1';
let S;
const blank = () => ({ s: 'none', idx: 0, due: null, reps: 0, last: null, weak: false });
function seedUnits(t) {
  const U = Array.from({ length: NQ }, blank);
  const mem = (list, idx, spread, base, weak) => list.forEach((u, k) => { U[u] = { ...blank(), s: 'mem', idx, due: addDays(t, base + (k % spread)), weak: !!weak }; });
  mem(unitsInRange(gi(2, 1), gi(3, 200)), 2, 14, 1);                            // Al-Baqara + Âl ʿImrân → révision
  mem(unitsInRange(...chRange(3)), 1, 1, 0, true);                              // Âl ʿImrân : à réviser en priorité (dû aujourd'hui, fragile)
  mem(unitsInRange(gi(4, 1), gi(4, 57)), 2, 14, 1);                             // An-Nisâ' : acquis jusqu'au verset 57 (fin du 2e rub' du hizb 9)
  [38, 21].forEach(c => mem(unitsInRange(...chRange(c)), 1, 3, 0, true));       // Sâd, Al-Anbiyâ' : mémorisation moyenne → révision rapprochée
  mem(unitsInRange(gi(87, 1), tot - 1), 2, 7, 2);                               // dernier hizb (de Sabbih…)
  [26, 27, 34, 45].forEach(c => unitsInRange(...chRange(c)).forEach(u => { U[u].s = 'rel'; })); // Shuʿarâ', Naml, Saba, Jâthiya → à réapprendre vite
  [30, 31, 37].forEach(c => unitsInRange(...chRange(c)).forEach(u => { if (U[u].s === 'none') U[u].pri = 1; })); // Rûm, Luqmân, Sâffât : à mémoriser en priorité
  return U;
}
function ensure() { S.errors = S.errors || {}; S.mread = S.mread || {}; S.mmem = S.mmem || {}; S.mushaf = S.mushaf || { last: 1 }; S.tests = S.tests || []; S.units.forEach(u => { if (u.pri === undefined) u.pri = 0; }); const s = S.settings; if (s.reciter === undefined) s.reciter = 'Alafasy_128kbps'; if (s.arep === undefined) s.arep = 1; if (s.tjOn === undefined) s.tjOn = true; s.tjCol = s.tjCol || {}; s.tjOff = s.tjOff || {};
  S.health = S.health || { sex: 'm', age: '', h: '', w: '', gw: '', act: 1.375, pace: 0.5, weights: [], done: {} }; S.focus = S.focus || {}; S.faidas = S.faidas || []; S.fcats = S.fcats || ['عقيدة وتوحيد', 'تفسير وعلوم القرآن', 'حديث وعلومه', 'فقه وأصوله', 'سيرة وتاريخ', 'لغة وأدب', 'تزكية وسلوك', 'فوائد منوعة']; if (S.health.seeded === 1 && S.health.gw === '100') { S.health.gw = ''; S.health.seeded = 2; } if (!S.prog || S.prog.v !== 2) { S.prog = window.PROG.blank('2026-11-08', '2027-02-08'); S.settings.start = '2026-11-08'; S.settings.end = '2027-02-07'; } if (!S.health.seeded) S.health.seeded = 1; S.lock = S.lock || { mode: 'self', secret: randB32() }; if (!S.settings.quizSec) S.settings.quizSec = 20;
  // تاريخ واحد للنهاية: S.prog.end (أول يوم بعد الموعد). settings.end نسخة تابعة له، للأجهزة ذات الإصدار القديم.
  if (S.prog.end === '2027-02-08' && /^\d{4}-\d\d-\d\d$/.test(s.end || '') && s.end !== '2027-02-07') S.prog.end = addDays(s.end, 1); // موعد غيّرتَه قديمًا من الإعدادات
  s.end = addDays(S.prog.end, -1);
  if (s.base === undefined) s.base = S.units.filter(u => u.s !== 'mem').length;
  if (!S.pv) { S.pv = 1; NEW_ORDER.forEach(c => { for (let i = 0; i < NQ; i++) if (S.units[i].s === 'none' && overlapsCh(i, c)) S.units[i].pri = 1; }); } }
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  if (!S || !S.units || S.units.length !== NQ) {
    const t = todayStr();
    S = { v: 1, settings: { start: t, end: addMonths(t, 3), reviewCap: 8, rep: 20, font: 30, times: ['06:00', '20:30'], bookCap: 4 }, units: seedUnits(t), books: [], log: {}, fired: {} };
    save(true);
  }
  ensure();
}
function save(skipSync) {
  S.updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('التخزين ممتلئ أو محجوب: صدّر نسخة احتياطية.'); }
  if (!skipSync) ghSchedule();
}

/* ---------- synchronisation GitHub (dépôt privé de l'utilisateur) ---------- */
const GKEY = 'masari.gh';
const gh = (() => { try { return Object.assign({ repo: '', token: '', auto: true, last: 0, msg: '' }, JSON.parse(localStorage.getItem(GKEY))); } catch (e) { return { repo: '', token: '', auto: true, last: 0, msg: '' }; } })();
const ghSave = () => { try { localStorage.setItem(GKEY, JSON.stringify(gh)); } catch (e) { } };
const ghReady = () => gh.repo.includes('/') && gh.token.length > 10;
const b64e = str => { let r = ''; new TextEncoder().encode(str).forEach(x => { r += String.fromCharCode(x); }); return btoa(r); };
const b64d = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, '')), c => c.charCodeAt(0)));
const ghUrl = () => `https://api.github.com/repos/${gh.repo}/contents/masari.json`;
const ghHead = () => ({ Authorization: 'Bearer ' + gh.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });
function ghStatus(msg) { gh.msg = msg; ghSave(); const el = $('#gh-status'); if (el) el.textContent = msg; }
async function ghRemote() {
  const r = await fetch(ghUrl(), { headers: ghHead(), cache: 'no-store' });
  if (r.status === 404) return { sha: null, data: null };
  if (r.status === 401 || r.status === 403) throw new Error('الرمز مرفوض أو صلاحياته غير كافية (Contents: قراءة وكتابة).');
  if (!r.ok) throw new Error('ردّ GitHub بالرمز ' + r.status);
  const j = await r.json(); return { sha: j.sha, data: JSON.parse(b64d(j.content)) };
}
async function ghPush(manual) {
  if (!ghReady()) return;
  try {
    ghStatus('جارٍ الإرسال…');
    const rem = await ghRemote();
    if (rem.data && rem.data.updatedAt > (S.updatedAt || 0) + 1000 && !manual) { return ghPull(true); }
    const body = { message: 'نسخة مساري ' + new Date().toISOString(), content: b64e(JSON.stringify(S)) };
    if (rem.sha) body.sha = rem.sha;
    const r = await fetch(ghUrl(), { method: 'PUT', headers: { ...ghHead(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('رُفضت الكتابة (' + r.status + ')');
    gh.last = Date.now(); ghStatus('تمّت المزامنة ' + new Date().toLocaleTimeString('ar-u-nu-latn', { hour: '2-digit', minute: '2-digit' }));
  } catch (e) { ghStatus('فشل: ' + e.message); }
}
async function ghPull(quiet) {
  if (!ghReady()) return;
  try {
    const rem = await ghRemote();
    if (!rem.data) { if (!quiet) ghStatus('لا توجد نسخة على GitHub بعد.'); return; }
    if (rem.data.units && rem.data.units.length === NQ && (!quiet || rem.data.updatedAt > (S.updatedAt || 0))) {
      S = rem.data; ensure(); save(true); gh.last = Date.now(); ghStatus('تم استرجاع البيانات من GitHub.'); route(); toast('تمت المزامنة من GitHub');
    } else if (!quiet) ghStatus('محدَّث بالفعل.');
  } catch (e) { ghStatus('فشل: ' + e.message); }
}
let ghTimer; function ghSchedule() { if (!ghReady() || !gh.auto) return; clearTimeout(ghTimer); ghTimer = setTimeout(() => ghPush(false), 5000); }
// لا نعيد التحميل ولا نعيد ترتيب الصفحة تحت يد المستخدم: تلاوة، اختبار، ورقة مفتوحة، كتابة (update.js و wide.js)
let csvFiles = [];
function syncBusy() {
  const a = document.activeElement, h = location.hash;
  return !$('#sheet').hidden || fol.on || foc.on || (quiz && !quiz.done) || /^#\/(s|gymsess|quiz|focus)(\/|$)/.test(h) || !!(a && a.closest && a.closest('#view') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}

/* ---------- révision espacée ---------- */
const LADDER = [1, 3, 7, 14, 30, 60, 120];
function gradeItem(st, g, t) {
  if (g === 'hard') { st.idx = Math.max(0, st.idx - 2); st.weak = true; st.due = addDays(t, 1); }
  else { if (g === 'easy') st.idx = Math.min(LADDER.length - 1, st.idx + 1); st.weak = false; st.due = addDays(t, LADDER[st.idx]); }
  st.reps = (st.reps || 0) + 1; st.last = t;
}
function markLearned(st, t) { Object.assign(st, { s: 'mem', idx: 0, due: addDays(t, 1), reps: 0, last: t, weak: false }); }
function setStatus(st, s, k = 0) {
  if (s === 'mem' && st.s !== 'mem') Object.assign(st, { idx: 2, due: addDays(todayStr(), 1 + (k % 10)), reps: 0, weak: false });
  if (s !== 'mem') st.due = null;
  st.s = s;
}
const LBL = { mem: 'محفوظ', rel: 'يُعاد حفظه', prog: 'قيد الحفظ', none: 'لم يبدأ' };

/* ---------- journal ---------- */
const logOf = t => (S.log[t] = S.log[t] || { new: [], rev: [], bnew: [], brev: [], reps: 0 });
const logCount = L => L ? L.new.length + L.rev.length + L.bnew.length + L.brev.length + (L.quiz || 0) : 0;

/* ---------- journal d'erreurs (par verset) ---------- */
const errScore = g => { const e = S.errors[g]; return e ? e.n - 2 * (e.ok || 0) : 0; };
function noteError(g, k = 1) { const e = S.errors[g] = S.errors[g] || { n: 0, ok: 0, last: null }; e.n += k; e.last = todayStr(); e.lastOk = null; }
function noteOk(g) { const e = S.errors[g]; if (e) { e.ok = (e.ok || 0) + 1; e.lastOk = todayStr(); } }
const weakAyas = () => Object.keys(S.errors).map(Number).filter(g => errScore(g) > 0).sort((a, b) => errScore(b) - errScore(a) || (S.errors[b].last > S.errors[a].last ? 1 : -1));
const refOf = g => `${CH[Q.ayas[g][0]].ar} ${toAr(Q.ayas[g][1])}`;
function commitErrors(i) { // appelé à la fin d'une séance Coran
  const u = UI[i];
  for (let g = u.a; g <= u.b; g++) {
    if (sessState.rev[g]) noteError(g, sessState.rev[g]);
    else if (sessState.level >= 60 && S.errors[g]) noteOk(g);
  }
  sessState.rev = {};
}

/* ---------- ordre de priorité (réglé par l'utilisateur) ---------- */
const REV_ORDER = [3, 2, 4];   // révision : Âl ʿImrân, puis Al-Baqara, puis la partie apprise d'An-Nisâ', puis le reste
const NEW_ORDER = [37, 30, 31]; // mémorisation : Aṣ-Ṣâffât, puis Ar-Rûm, puis Luqmân
const overlapsCh = (i, c) => qStart[i] <= chRange(c)[1] && qStart[i + 1] - 1 >= chRange(c)[0];
const revRank = i => { const k = REV_ORDER.findIndex(c => overlapsCh(i, c)); return k < 0 ? REV_ORDER.length : k; };
const newRank = i => { const k = NEW_ORDER.findIndex(c => overlapsCh(i, c)); return k < 0 ? NEW_ORDER.length : k; };

/* ---------- plan du jour ---------- */
function plan() {
  const t = todayStr(), L = S.log[t] || { new: [], rev: [], bnew: [], brev: [] };
  const daysLeft = Math.max(1, diffDays(t, S.prog.end));
  const keys = [...Array(NQ).keys()];
  const isPri = i => S.units[i].pri && S.units[i].s !== 'mem';
  keys.sort((a, b) => a - b);
  const queue = keys.filter(isPri).sort((a, b) => (newRank(a) - newRank(b)) || a - b).concat(keys.filter(i => !isPri(i) && (S.units[i].s === 'rel' || S.units[i].s === 'prog')), keys.filter(i => !isPri(i) && S.units[i].s === 'none'));
  const pr = S.prog, pend = G.pending(pr, t), cp = G.calc(pr, t), rv = G.reviewOf(pr, t);
  const pgQ = pend.catchup.concat(pend.today);                 // الرسمي: ما فات ثم اليوم
  const extraToday = G.extraInRange(pr, t, t);
  const extraQ = queue.filter(i => !pr.done[i] && !pgQ.includes(i) && G.dateOfUnit(pr, i) >= pr.end);
  const extraLeft = Math.max(0, cp.perDayExtra - extraToday), extraList = extraQ.slice(0, extraLeft);
  const offDone = L.new.filter(i => !(pr.done[i] && pr.done[i].k === 'x')).length;
  const quota = pgQ.length + offDone, normalQuota = quota, newList = pgQ;
  const dueAll = keys.filter(i => S.units[i].s === 'mem' && S.units[i].due && S.units[i].due <= t && !rv.u.includes(i))
    .sort((a, b) => (revRank(a) - revRank(b)) || (S.units[a].due < S.units[b].due ? -1 : S.units[a].due > S.units[b].due ? 1 : (S.units[b].weak - S.units[a].weak) || a - b));
  const revList = dueAll.slice(0, Math.max(0, S.settings.reviewCap - L.rev.length));
  // livres
  const bnew = [], brev = [];
  S.books.forEach(b => {
    const left = b.portions.map((p, j) => [p, j]).filter(([p]) => p.s === 'none');
    const dl = Math.max(1, diffDays(t, b.end) + 1);
    const done = L.bnew.filter(x => x.startsWith(b.id + ':')).length;
    const q = (left.length + done) === 0 ? 0 : Math.ceil((left.length + done) / dl);
    left.slice(0, Math.max(0, q - done)).forEach(([, j]) => bnew.push([b.id, j]));
    b.portions.forEach((p, j) => { if (p.s === 'mem' && p.due && p.due <= t) brev.push([b.id, j, p.due]); });
  });
  brev.sort((a, b) => (a[2] < b[2] ? -1 : 1));
  const pgRev = rv.test ? [] : rv.u.filter(i => !L.rev.includes(i));
  return { t, L, daysLeft, queue, quota, normalQuota, newList, pend, cp, rv, pgRev, pgCatch: pend.catchup, extraQ, extraList, extraLeft, dueAll, revList, bnew, brev: brev.slice(0, Math.max(0, S.settings.bookCap - L.brev.length)), remaining: queue.length };
}

/* ---------- rendu utilitaires ---------- */
const statusOf = i => S.units[i].s;
const counts = () => { const c = { mem: 0, rel: 0, prog: 0, none: 0 }; S.units.forEach(u => c[u.s]++); return c; };
const pagesOf = s => UI.reduce((n, u, i) => n + (S.units[i].s === s ? u.pages : 0), 0);
function weave() { return `<div class="weave" role="img" aria-label="التقدّم على الأحزاب الستين">${S.units.map(u => `<i class="${u.s}"></i>`).join('')}</div>`; }
function legend() { return `<div class="legend"><span class="mem">محفوظ</span><span class="rel">يُعاد حفظه</span><span class="prog">قيد الحفظ</span><span>لم يبدأ</span></div>`; }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2400); }
function openSheet(html) { const s = $('#sheet'); s.innerHTML = `<div class="panel" role="dialog" aria-modal="true">${html}</div>`; s.hidden = false; }
function closeSheet() { $('#sheet').hidden = true; }
const fmt1 = n => String(Math.round(n * 10) / 10);

/* ---------- éléments de séance (Coran / livres) ---------- */
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); }
const sessState = { level: 0, rev: {} };
/* ---------- couleurs du tajwid ---------- */
const TJ = { rules: ['ghunnah', 'idghaam_ghunnah', 'idghaam_no_ghunnah', 'idghaam_mutajanisayn', 'idghaam_mutaqaribayn', 'idghaam_shafawi', 'ikhfa', 'ikhfa_shafawi', 'iqlab', 'madd_2', 'madd_246', 'madd_muttasil', 'madd_munfasil', 'madd_6', 'qalqalah', 'hamzat_wasl', 'lam_shamsiyyah', 'silent', 'tafkhim'], v: null };
// tajweed.js (0,56 Mo) : chargé au premier texte coloré, ou au repos après l'affichage
let _tjl = null;
const tjLoad = () => _tjl || (_tjl = loadScript('tajweed.js').then(() => { TJ.v = window.TJ.v; tjShow(); }, () => { _tjl = null; }));
function tjShow() { if (!document.querySelector('#view .mushaf, #view .verse')) return; if (!tjShow.want) return; if (fol.on || aud.on || !$('#sheet').hidden || (quiz && !quiz.done)) { setTimeout(tjShow, 1500); return; } tjShow.want = false; route(); }
const TJ_AR = ['غنّة', 'إدغام بغنّة', 'إدغام بلا غنّة', 'إدغام متجانسين', 'إدغام متقاربين', 'إدغام شفوي', 'إخفاء', 'إخفاء شفوي', 'إقلاب', 'مدّ حركتان (الألف والواو والياء الصغيرة)', 'مدّ جائز ٢ أو ٤ أو ٦ (عارض / لين)', 'مدّ واجب متصل (٤–٥)', 'مدّ واجب منفصل (٤–٥)', 'مدّ لازم ٦ حركات', 'قلقلة', 'همزة وصل', 'لام شمسية', 'حرف لا يُنطق', 'تفخيم (حروف الاستعلاء)'];
const TJ_SAMPLE = ['نّ', 'نْ', 'نْ', 'تْ', 'لْ', 'مْ', 'نْ', 'مْ', 'نْ', 'ا', 'ي', 'ء', 'ء', 'آ', 'دْ', 'ٱ', 'ل', 'ا', 'ط'];
/* الألوان على طريقة مصحف التجويد (دار المعرفة): أخضر = غنّة (إدغام بغنّة، إخفاء، إقلاب)؛ رمادي = ما لا يُلفظ (إدغام بلا غنّة، لام شمسية…)؛ أحمر غامق = مدّ لازم ٦؛ أحمر وردي = مدّ واجب ٤–٥؛ أحمر برتقالي = مدّ جائز ٢/٤/٦؛ كمّوني = مدّ حركتان؛ أزرق غامق = تفخيم؛ أزرق فاتح = قلقلة */
const TJ_DEF = ['#2f9e44', '#2f9e44', '#868e96', '#868e96', '#868e96', '#2f9e44', '#2f9e44', '#2f9e44', '#2f9e44', '#d98a3d', '#e8590c', '#d6336c', '#d6336c', '#8b1538', '#2fa4e7', '#adb5bd', '#adb5bd', '#adb5bd', '#1c4e80'];
const tjColor = i => (S.settings.tjCol && S.settings.tjCol[i]) || TJ_DEF[i];
const tjOn = i => !(S.settings.tjOff && S.settings.tjOff[i]);
function applyTj() {
  let st = document.getElementById('tjcss'); if (!st) { st = document.createElement('style'); st.id = 'tjcss'; document.head.appendChild(st); }
  st.textContent = TJ.rules.map((r, i) => `.tj-${i}{color:${(S.settings.tjOn !== false && tjOn(i)) ? tjColor(i) : 'inherit'}}`).join('');
}
const _tjc = {};
function tjCls(g) {
  if (_tjc[g]) return _tjc[g];
  if (!TJ.v) { tjShow.want = true; tjLoad(); return []; }
  const len = Q.ayas[g][2].length, a = new Int8Array(len).fill(-1), v = TJ.v[g];
  for (let k = 0; k < v.length; k += 3) for (let x = v[k + 1]; x < v[k + 2] && x < len; x++) a[x] = v[k];
  // تفخيم: حروف الاستعلاء (خ ص ض غ ط ق ظ) وحركاتها حيث لا حكم آخر عليها
  const tx = Q.ayas[g][2]; for (let x = 0; x < len; x++) if (a[x] === -1 && 'خصضغطقظ'.includes(tx[x])) { a[x] = 18; for (let y = x + 1; y < len && /[\u064B-\u065F\u0670\u06D6-\u06ED]/.test(tx[y]) && a[y] === -1; y++) a[y] = 18; }
  return (_tjc[g] = a);
}
function tjWord(w, g, off) {
  if (S.settings.tjOn === false) return esc(w);
  const cls = tjCls(g); let out = '', cur = -2, buf = '';
  const flush = () => { if (buf) out += cur >= 0 ? `<i class="tj-${cur}">${esc(buf)}</i>` : esc(buf); buf = ''; };
  for (let k = 0; k < w.length; k++) { const c = cls[off + k] === undefined ? -1 : cls[off + k]; if (c !== cur) { flush(); cur = c; } buf += w[k]; }
  flush(); return out;
}
function wordsHtml(text, key, g, off, wc, wo) {
  let pos = off || 0, k = 0; const out = [];
  const wqm = (g !== undefined && S.settings.wqOn !== false && typeof WQ !== 'undefined') ? (WQ[Q.ayas[g][0] + ':' + Q.ayas[g][1]] || null) : null;
  text.split(' ').forEach(w => {
    const p = pos; pos += w.length + 1; if (!w) return;
    const kk = k++, hid = (hash(key + ':' + kk) % 100) < sessState.level;
    const err = g !== undefined && errScore(g) > 0;
    const wi = (wc && normW(w)) ? ` data-wi="${wc.n++}"` : '';
    out.push(`<span class="w${hid ? ' hid' : ''}${err ? ' err' : ''}"${g !== undefined ? ` data-g="${g}"` : ''}${wi} data-act="reveal">${g !== undefined ? tjWord(w, g, p) : esc(w)}</span>${wqm ? wqm.filter(x => x[0] === kk + (wo || 0)).map(x => `<span class="wq" aria-hidden="true">${x[1]}</span>`).join('') : ''}`);
  });
  return out.join(' ');
}
function qHtml(ga, gb, wc) {
  let html = '', lastC = 0;
  for (let g = ga; g <= gb; g++) {
    const [c, v, tx] = Q.ayas[g];
    let text = tx, off = 0;
    if (c !== lastC && (v === 1 || g === ga)) {
      html += `<span class="surah">سورة ${CH[c].ar}${v > 1 ? `<small>من الآية ${v}</small>` : ''}</span>`;
      lastC = c;
    }
    if (v === 1 && c !== 1 && c !== 9) {
      const toks = tx.split(' ');
      html += `<span class="bism">${wordsHtml(toks.slice(0, BISM_TOKENS).join(' '), 'b' + c)}</span>`;
      off = toks.slice(0, BISM_TOKENS).join(' ').length + 1;
      text = toks.slice(BISM_TOKENS).join(' ');
    }
    html += `<span class="verse" data-v="${g}">${wordsHtml(text, g, g, off, wc, off ? BISM_TOKENS : 0)}<span class="n">﴿${v}﴾</span></span> `;
  }
  return html;
}
function getItem(kind, id) {
  if (kind === 'q') {
    const i = +id, u = UI[i], st = S.units[i], wc = { n: 0 };
    const html = qHtml(u.a, u.b, wc);
    return { title: u.label, sub: `الحزب ${u.hizb} · الربع ${u.rub} · ≈ ${fmt1(u.pages)} ص`, html, st, kind: 'q', id };
  }
  const [bid, j] = id.split(':'); const b = S.books.find(x => x.id === bid), p = b.portions[+j];
  const html = p.lines.map((l, k) => `<span class="line" dir="auto">${wordsHtml(l, bid + j + k)}</span>`).join('');
  return { title: b.title, sub: `الجزء ${+j + 1} / ${b.portions.length}`, html, st: p, kind: 'b', id, book: b, note: true };
}

/* ---------- vues ---------- */
const views = {};
views.today = () => {
  const P = plan(), L = P.L, t = P.t, pr = S.prog, c = P.cp;
  const row = (id, kind, mode, title, meta, done, lat) => `<button class="row${done ? ' done' : ''}" data-act="open" data-kind="${kind}" data-id="${id}" data-mode="${mode}"><span class="main"><span class="t${lat ? ' lat' : ' ar'}">${title}</span><span class="m">${meta}</span></span><span class="go">${done ? 'تمّ ✓' : 'ابدأ'}</span></button>`;
  const loc = u => `الحزب ${UI[u].hizb} · الربع ${UI[u].rub}`;
  const srsRows = P.revList.map(i => { const late = diffDays(S.units[i].due, t); return row(i, 'q', 'rev', UI[i].label, `${S.units[i].weak ? 'ضعيف · ' : ''}${late > 0 ? 'متأخر ' + late + ' يوم' : 'موعده اليوم'} · ${loc(i)}`, false); });
  const bRows = P.bnew.map(([b, j]) => { const bk = S.books.find(x => x.id === b); return row(b + ':' + j, 'b', 'new', esc(bk.title) + ' — الجزء ' + (j + 1), bk.kind === 'matn' ? 'للحفظ' : 'للقراءة', false, true); }).join('') +
    P.brev.map(([b, j]) => { const bk = S.books.find(x => x.id === b); return row(b + ':' + j, 'b', 'rev', esc(bk.title) + ' — الجزء ' + (j + 1), 'للمراجعة', false, true); }).join('') +
    L.bnew.concat(L.brev).map(x => { const [b, j] = x.split(':'); const bk = S.books.find(y => y.id === b); return bk ? row(x, 'b', 'rev', esc(bk.title) + ' — الجزء ' + (+j + 1), 'تمّ', true, true) : ''; }).join('');
  // الجسم والعادات
  const gm = S.gym || { routines: [], week: {}, logs: [] }, rid = gm.week[parseD(t).getDay()], rt = rid && gm.routines.find(r => r.id === rid), gDone = gm.logs.some(l => l.d === t);
  S.health.walk = S.health.walk || {}; const wDone = !!S.health.walk[t], rec = S.rec && S.rec.start ? S.rec : null, recDone = rec && window.RECO.checkedToday(rec, t);
  const body = [
    rt ? `<a class="row${gDone ? ' done' : ''}" href="#/gym" style="text-decoration:none;color:inherit"><span class="main"><span class="t">التمرين: ${esc(rt.name)}</span><span class="m">${rt.ex.length} تمارين</span></span><span class="go">${gDone ? 'تمّ ✓' : 'ابدأ'}</span></a>` : '',
    `<button class="row${wDone ? ' done' : ''}" data-act="walk"><span class="main"><span class="t">مشي 30 دقيقة</span><span class="m">8–10 آلاف خطوة</span></span><span class="go">${wDone ? 'تمّ ✓' : 'تأشير'}</span></button>`,
    rec ? `<button class="row${recDone ? ' done' : ''}" data-rc="check"><span class="main"><span class="t">التعافي: ${window.RECO.days(rec, t)} يومًا</span><span class="m">${recDone ? 'سُجّل يومك' : 'سجّل يومك بلمسة'}</span></span><span class="go">${recDone ? 'تمّ ✓' : 'سجّل'}</span></button>` : `<a class="row" href="#/reco" style="text-decoration:none;color:inherit"><span class="main"><span class="t">التعافي</span><span class="m">ابدأ مساحتك الخاصة</span></span><span class="go">‹</span></a>`,
  ].join('');
  // الحصيلة اليومية
  const tHif = P.quota, dHif = tHif - P.newList.length, tRev = P.pgRev.length + L.rev.length + P.revList.length + (P.rv.test ? 1 : 0), dRev = L.rev.length + (P.rv.test && S.prog.rv[t] ? 1 : 0);
  const tAll = tHif + tRev + (rt ? 1 : 0) + 1 + (rec ? 1 : 0), dAll = dHif + dRev + (rt && gDone ? 1 : 0) + (wDone ? 1 : 0) + (recDone ? 1 : 0);
  const kd = G.kind(t), kline = t < pr.start ? `يبدأ البرنامج الرسمي الأحد ${fmtD(pr.start, { day: 'numeric', month: 'long' })}` : kd === 'mem' ? 'يوم حفظ' : kd === 'rev' ? 'يوم استدراك وتثبيت' : 'يوم تثبيت أو اختبار';
  const weak = weakAyas();
  // «اليوم» البسيط: ورد اليوم أولًا (من آية إلى آية)، والباقي مطويّ. الحساب وشرط القفل (dayState) لا يتغيّران.
  const hk = f => { try { return f(); } catch (e) { return ''; } };
  const lateU = P.newList.filter(i => P.pgCatch.includes(i)), todayU = P.newList.filter(i => !P.pgCatch.includes(i));
  const newRow = (i, tag) => row(i, 'q', 'new', UI[i].label, `${tag}${loc(i)} · ≈ ${fmt1(UI[i].pages)} ص`, false);
  const doneNew = L.new.map(i => row(i, 'q', 'new', UI[i].label, loc(i), true)).join('');
  const revAll = (P.rv.test ? [] : P.pgRev.map(i => row(i, 'q', 'rev', UI[i].label, 'مراجعة البرنامج · ' + loc(i), false))).concat(srsRows);
  const testBtn = P.rv.test ? pgRevHtml(P, row, loc) : '';
  const revDone = L.rev.map(i => row(i, 'q', 'rev', UI[i].label, 'تمّت المراجعة', true)).join('');
  const pin = (window.PIN && !PIN.get() && !localStorage.getItem('masari.pinskip')) ? `<div class="card" style="border-color:var(--accent)"><b>🔐 فعّل رمز الدخول</b><p class="muted">بياناتك شخصية (مالية، عبادات، ملاحظات). اجعل لها قفلًا برمز سري.</p><div class="btns"><a class="btn pri" href="#/pin">تفعيل الآن</a><button class="btn" data-act="pin-skip">لاحقًا</button></div></div>` : '';
  return `
  <div class="hero-title">وردك اليوم</div>
  <div class="sub">${kline}</div>
  ${window.wirdHtml ? wirdHtml() : ''}
  <h2>الصلاة</h2>
  ${(window.TODAY_TOP || []).map(hk).join('')}
  ${(window.TODAY_HOOKS || []).map(hk).join('')}
  <details class="more" style="margin-top:18px"><summary>المزيد: التقدّم، العادات، الكتب، التنبيهات</summary>
  <div class="card sum">
    ${ringHtml(tAll ? dAll / tAll : 1, `${dAll}/${tAll}`, 'مهام اليوم', 120)}
    <div class="sumr"><a href="#/plan" class="sumlink"><b>${c.total}</b>/240 <span class="m">محفوظ في البرنامج</span></a>
      <div class="pbar sm"><i class="po" style="width:${c.official / 2.4}%"></i><i class="pe" style="width:${c.extra / 2.4}%"></i></div>
      <span class="m">${c.remaining === 0 ? 'اكتمل الحفظ' : `المتبقي ${c.remaining}`}</span></div>
  </div>
  ${c.remaining ? `<details class="more"><summary>الإضافي · ${P.extraList.length ? P.extraList.length + ' مقترح' : 'لا مقترح اليوم'}</summary>${extraHtml(P, row, loc)}</details>` : ''}
  <h2>الجسم والعادات</h2><div class="rows">${body}</div>
  ${bRows ? `<h2>الكتب والمتون</h2><div class="rows">${bRows}</div>` : ''}
  ${weak.length ? `<div class="rows"><a class="row" href="#/weak" style="text-decoration:none;color:inherit"><span class="main"><span class="t">جلسة تثبيت الآيات</span><span class="m">حتى خمس آيات من مواضع التثبيت</span></span><span class="go">‹</span></a></div><details class="more"><summary>مواضع التثبيت · ${weak.length} آية</summary><div class="rows">${weak.slice(0, 5).map(g => `<div class="row"><span class="main"><span class="t ar">${refOf(g)}</span><span class="m">أخطاء: ${S.errors[g].n}${S.errors[g].last ? ' · آخرها ' + fmtD(S.errors[g].last) : ''}</span></span></div>`).join('')}</div></details>` : ''}
  <details class="more"><summary>الحفظ بالأرباع · ${P.newList.length}</summary><div class="sub">على هذه القائمة والمراجعات أدناه يُحتسب فتح الهاتف.</div><div class="rows">${doneNew + todayU.map(i => newRow(i, '')).join('') + lateU.map(i => newRow(i, 'استدراك · ')).join('') || `<div class="empty">${dayKindMsg(P)}</div>`}</div></details>
  <details class="more"><summary>المراجعات المستحقة · ${revAll.length}</summary>${testBtn}<div class="rows">${revDone + revAll.join('') || (testBtn ? '' : '<div class="empty">لا مراجعة مستحقة.</div>')}</div></details>
  ${pin}</details>`;
};

views.map = () => {
  let h = `<div class="hero-title">خريطة القرآن</div><div class="sub">٦٠ حزبًا، لكل حزب أربعة أرباع. المس ربعًا لفتحه أو تغيير حالته.</div><div class="mp-entry"><a class="btn pri" href="#/mushaf">📖 المصحف: قراءة حرّة بالصفحات</a></div>${legend()}
  <details><summary>تعديل نطاق</summary>
    <label class="field"><span>الحالة المطلوبة</span><select id="rg-status"><option value="mem">محفوظ (قيد المراجعة)</option><option value="rel">يُعاد حفظه</option><option value="prog">قيد الحفظ</option><option value="none">لم يبدأ</option></select></label>
    <div class="two"><label class="field"><span>من الحزب</span><input id="rg-from" type="number" min="1" max="60" value="1"></label><label class="field"><span>إلى الحزب</span><input id="rg-to" type="number" min="1" max="60" value="1"></label></div>
    <button class="btn block" data-act="range-hizb">تطبيق على الأحزاب</button>
    <label class="field"><span>أو على سورة كاملة</span><select id="rg-surah">${Q.chapters.map(c => `<option value="${c[0]}">${c[0]} · ${c[1]}</option>`).join('')}</select></label>
    <button class="btn block" data-act="range-surah">تطبيق على السورة</button>
  </details><div style="height:12px"></div>`;
  const t = todayStr();
  for (let h4 = 0; h4 < 60; h4++) {
    h += `<div class="hizb"><span class="n">${h4 + 1}</span>`;
    for (let r = 0; r < 4; r++) {
      const i = h4 * 4 + r, u = UI[i], st = S.units[i];
      h += `<button class="cell ${st.s}${st.s === 'mem' && st.due && st.due <= t ? ' due' : ''}" data-act="cell" data-id="${i}" aria-label="الحزب ${h4 + 1} الربع ${r + 1}، ${LBL[st.s]}"><span class="s">${CH[u.A[0]].ar}</span><span class="g">${u.A[1]}</span></button>`;
    }
    h += '</div>';
  }
  return h;
};

views.books = () => {
  const t = todayStr();
  const cards = S.books.map(b => {
    const done = b.portions.filter(p => p.s === 'mem').length, n = b.portions.length;
    return `<a class="row" href="#/book/${b.id}" style="text-decoration:none;color:inherit"><span class="main"><span class="t lat">${esc(b.title)}</span><span class="m">${b.kind === 'matn' ? 'متن للحفظ' : 'كتاب للقراءة'} · ${done}/${n} جزء · ينتهي في ${fmtD(b.end)}</span><span class="bar"><i style="width:${n ? 100 * done / n : 0}%"></i></span></span><span class="go">فتح</span></a>`;
  }).join('');
  return `<h2>الكتب والمتون</h2><div class="sub">الصق نصًّا وسيقسّمه مساري إلى أجزاء للقراءة أو الحفظ بوتيرة تنتهي في التاريخ الذي تريده.</div>
  <div class="rows" style="margin-top:14px">${cards || '<div class="empty">لا كتب بعد.</div>'}</div>
  <div style="height:14px"></div><button class="btn pri block" data-act="book-new">إضافة كتاب أو متن</button>`;
};

views.book = id => {
  const b = S.books.find(x => x.id === id); if (!b) return '<p>الكتاب غير موجود.</p>';
  const done = b.portions.filter(p => p.s === 'mem').length, word = b.kind === 'matn' ? 'محفوظة' : 'مقروءة';
  return `<div class="sess-h"><a class="btn sm" href="#/books">→</a><div class="tt"><b>${esc(b.title)}</b><span class="sub">${done}/${b.portions.length} أجزاء ${word} · ينتهي في ${fmtD(b.end)}</span></div></div>
  <div class="bar"><i style="width:${100 * done / b.portions.length}%"></i></div>
  <div class="rows">${b.portions.map((p, j) => `<button class="row" data-act="open" data-kind="b" data-id="${b.id}:${j}" data-mode="${p.s === 'mem' ? 'rev' : 'new'}"><span class="main"><span class="t lat" dir="auto" style="font-weight:400;font-size:16px">${esc((p.lines[0] || '').slice(0, 70))}</span><span class="m">الجزء ${j + 1} · ${LBL[p.s] || p.s}${p.due ? ' · المراجعة القادمة ' + fmtD(p.due) : ''}${p.note ? ' · ملاحظة' : ''}</span></span><span class="pill ${p.s}">${p.s === 'mem' ? '✓' : '·'}</span></button>`).join('')}</div>
  <div style="height:16px"></div><button class="btn warn block" data-act="book-del" data-id="${b.id}">حذف هذا الكتاب</button>`;
};

views.stats = () => {
  const t = todayStr(), c = counts();
  const act = d => logCount(S.log[d]);
  let streak = 0, d = act(t) ? t : addDays(t, -1);
  while (act(d)) { streak++; d = addDays(d, -1); }
  const dow = (parseD(t).getDay() + 1) % 7; // السبت = 0
  const startHeat = addDays(t, -(dow + 13 * 7)); const cells = [];
  for (let k = 0; k < 14 * 7; k++) { const dd = addDays(startHeat, k); const n = dd > t ? -1 : act(dd); cells.push(n < 0 ? '<i style="visibility:hidden"></i>' : `<i class="l${n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4}" title="${dd} : ${n}"></i>`); }
  let newDone = 0; for (let k = 0; k < 14; k++) newDone += (S.log[addDays(t, -k)] || { new: [] }).new.length;
  const firstDay = Object.keys(S.log).sort()[0]; const span = Math.min(14, Math.max(1, firstDay ? diffDays(firstDay, t) + 1 : 1));
  const rate = newDone / span, remaining = c.none + c.rel + c.prog;
  const proj = rate > 0 ? addDays(t, Math.ceil(remaining / rate)) : null;
  const need = remaining / Math.max(1, diffDays(t, S.prog.end));
  const total = Object.values(S.log).reduce((n, L) => n + logCount(L), 0);
  return `<div class="hero-title">التقدّم</div>
  <div class="kpis"><div class="kpi"><b>${streak}</b><span>أيام متتالية</span></div><div class="kpi"><b>${total}</b><span>جلسات منجزة</span></div><div class="kpi"><b>${Math.round(100 * pagesOf('mem') / 604)}%</b><span>من القرآن محفوظ</span></div></div>
  <h2>آخر 14 أسبوعًا</h2><div class="heat">${cells.join('')}</div>
  <h2>الوتيرة</h2>
  <p style="margin:6px 0">بقي <b>${remaining} ربعًا</b> (≈ ${Math.round(remaining * 604 / 240)} ص) للحفظ. للانتهاء قبل ${fmtD(S.prog.end)} تحتاج <b>${fmt1(need)} ربع يوميًا</b> (≈ ${fmt1(need * 604 / 240)} ص).</p>
  <p style="margin:6px 0" class="sub">${proj ? `بوتيرتك في آخر ${span} يومًا (${fmt1(rate)} ربع يوميًا) ستنتهي حوالي ${fmtD(proj, { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'أنجز بعض الجلسات لتظهر لك التوقعات.'}</p>
  <div class="note">كلما تقدّمتَ زاد عدد المراجعات المستحقة. إن كان الحد اليومي للمراجعة منخفضًا تراكمت المراجعات، وإن كان مرتفعًا ضاق وقت الحفظ الجديد. عدّله من الإعدادات.</div>`;
};

views.settings = () => {
  const s = S.settings;
  const tjRows = TJ.rules.map((r, i) => `<div class="tjrow"><input type="checkbox" data-tjon="${i}" ${tjOn(i) ? 'checked' : ''} aria-label="تفعيل"><span class="tjn"><i class="tj-${i}">${TJ_SAMPLE[i]}</i> ${TJ_AR[i]}</span><input type="color" data-tj="${i}" value="${tjColor(i)}"></div>`).join('');
  const th = (() => { try { return localStorage.getItem('masari.theme') || 'auto'; } catch (e) { return 'auto'; } })();
  return `<div class="hero-title">الإعدادات</div>
  <div class="field"><span>المظهر</span><div class="themeseg" role="group" aria-label="المظهر">${[['auto', 'تلقائي (حسب الهاتف)'], ['dark', '🌙 داكن'], ['light', '☀️ فاتح']].map(([v, l]) => `<button class="btn${th === v ? ' pri' : ''}" data-act="theme" data-v="${v}" aria-pressed="${th === v}">${l}</button>`).join('')}</div></div>
  <a class="row" href="#/plan" style="text-decoration:none;color:inherit"><span class="main"><span class="t">بداية البرنامج وموعده</span><span class="m">${fmtD(S.prog.start)} – ${fmtD(S.prog.end)} · يُعدَّلان من «الخطة»</span></span><span class="go">‹</span></a>
  <div class="two"><label class="field"><span>أقصى مراجعات يوميًا</span><input type="number" id="st-cap" min="1" max="60" value="${s.reviewCap}"></label><label class="field"><span>عدد التكرار في الجلسة</span><input type="number" id="st-rep" min="1" max="100" value="${s.rep}"></label></div>
  <div class="two"><label class="field"><span>أجزاء الكتب للمراجعة يوميًا</span><input type="number" id="st-bcap" min="0" max="30" value="${s.bookCap}"></label><label class="field"><span>حجم خط المصحف</span><input type="number" id="st-font" min="20" max="56" value="${s.font}"></label></div>
  <div class="two"><label class="field"><span>مهلة كل سؤال في الاختبار (ثوانٍ)</span><input type="number" id="st-qsec" min="5" max="120" value="${s.quizSec || 20}"></label></div>
  <h2>المصحف وألوان التجويد</h2>
  <label class="check"><input type="checkbox" id="st-wq" ${s.wqOn !== false ? 'checked' : ''}> إظهار علامات الوقف (ج، صلى، قلى، م، ∴، لا) في المصحف</label>
  <label class="check"><input type="checkbox" id="st-tj" ${s.tjOn !== false ? 'checked' : ''}> تلوين أحكام التجويد في المصحف</label>
  <p class="sub">فعّل أو عطّل كل حكم، وغيّر لونه كما تشاء. التغيير فوري.</p>
  <div class="tjlist">${tjRows}</div>
  <div class="btns" style="margin-top:8px"><button class="btn sm" data-act="tj-reset">استرجاع الألوان الافتراضية</button></div>
  <h2>الاستماع</h2>
  <div class="two"><label class="field"><span>القارئ</span><select id="st-reciter">${RECITERS.map(([k, n]) => `<option value="${k}" ${s.reciter === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="field"><span>تكرار كل آية</span><select id="st-arep">${[1, 2, 3, 5, 10].map(n => `<option ${s.arep === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
  <label class="field"><span>إيقاف الاستماع تلقائيًا بعد</span><select id="st-acap">${[5, 10, 15, 30, 60].map(n => `<option value="${n}" ${(s.acap || 15) === n ? 'selected' : ''}>${n} دقيقة</option>`).join('')}</select></label>
  <h2>التذكيرات</h2>
  <div class="two"><label class="field"><span>الحفظ</span><input type="time" id="st-t0" value="${s.times[0]}"></label><label class="field"><span>المراجعة</span><input type="time" id="st-t1" value="${s.times[1]}"></label></div>
  <div class="btns"><button class="btn" data-act="notif">تفعيل الإشعارات</button><button class="btn" data-act="ics">تذكيرات يومية (.ics)</button></div>
  <p class="sub">إشعارات المتصفح لا تصل إلا إذا كان مساري مفتوحًا أو مثبّتًا ونشطًا. للتذكير الموثوق استورد ملف .ics في تقويم هاتفك: ينشئ حدثًا يوميًا بتنبيه حتى تاريخ النهاية.</p>
  <h2>المزامنة مع GitHub</h2>
  <p class="sub">نسخ احتياطي تلقائي لبياناتك في مستودع GitHub خاص بك لتجدها على كل أجهزتك. يبقى الرمز على هذا الجهاز ولا يدخل في التصدير.</p>
  <label class="field"><span>المستودع الخاص (المالك/الاسم)</span><input type="text" id="gh-repo" dir="ltr" value="${esc(gh.repo)}" placeholder="Salmane0412/masari-data" autocapitalize="off" autocomplete="off"></label>
  <label class="field"><span>رمز الوصول (fine-grained، صلاحية Contents: قراءة وكتابة)</span><input type="password" id="gh-token" dir="ltr" value="${esc(gh.token)}" autocomplete="off"></label>
  <label class="field"><span>رمز الربط (انسخه من جهاز مضبوط والصقه هنا: يملأ الحقلين دفعة واحدة)</span><input type="text" id="gh-code" dir="ltr" placeholder="masari-link:…" autocomplete="off"></label>
  <div class="btns"><button class="btn" data-act="gh-copycode">نسخ رمز الربط</button><button class="btn" data-act="gh-qr">📷 رمز QR لربط جهاز آخر</button><button class="btn" data-act="gh-usecode">استعمال الرمز الملصوق</button></div>
  <div class="btns"><button class="btn pri" data-act="gh-conn">حفظ واختبار</button><button class="btn" data-act="gh-push">إرسال الآن</button><button class="btn" data-act="gh-pull">استرجاع</button></div>
  <div id="gh-qr" style="display:flex;justify-content:center;margin:10px 0"></div>
  <p class="sub" id="gh-status" role="status">${esc(gh.msg || (ghReady() ? 'جاهز.' : 'غير مضبوط.'))}</p>
  <h2>البيانات</h2>
  <p class="sub">كل شيء محفوظ على هذا الجهاز. صدّر نسخة احتياطية بانتظام، خصوصًا قبل تغيير الهاتف أو مسح المتصفح.</p>
  <div class="btns"><button class="btn" data-act="export">تصدير</button><button class="btn" data-act="export-csv">جداول Excel (CSV)</button><label class="btn" style="display:inline-flex;align-items:center">استيراد<input type="file" id="imp" accept="application/json" hidden></label><button class="btn warn" data-act="reset">مسح كل شيء</button></div>
  <h2>المصادر</h2>
  <p class="sub">نص القرآن وعلامات الوقف: مشروع تنزيل (tanzil.net) برخصة Creative Commons Attribution 3.0، منقول دون تعديل. فهرس الأحزاب والأرباع والصفحات من بيانات تنزيل عبر مستودع quran-json. علامات التجويد: مشروع cpfair/quran-tajweed (مبنية على نص تنزيل).</p>`;
};

views.session = (kind, id, mode) => {
  const it = getItem(kind, id), st = it.st, t = todayStr();
  const key = `${kind}:${id}`;
  const reps = (sessState.reps && sessState.key === key) ? sessState.reps : 0;
  const isMatn = kind === 'b' && it.book.kind === 'livre';
  const done = isMatn ? 'قرأته' : 'حفظته';
  const acts = mode === 'rev'
    ? `<div class="actions"><button class="btn" data-act="grade" data-g="hard">صعب</button><button class="btn" data-act="grade" data-g="ok">متوسط</button><button class="btn pri" data-act="grade" data-g="easy">متقن</button></div>`
    : `<div class="actions"><button class="btn" data-act="grade" data-g="later">ليس بعد</button><button class="btn" data-act="grade" data-g="prog">قيد الحفظ</button><button class="btn pri" data-act="grade" data-g="learned">${done} ✓</button></div>`;
  const qtools = kind === 'q' ? `
  <div id="fol-ctl" class="btns" style="margin:0 0 10px"><button class="btn" id="aud-btn" data-act="listen">▶ استماع</button><button class="btn" data-act="exam">🎓 اختبار حفظ بصوت القارئ</button><button class="btn pri" id="fol-btn" data-act="follow">🎙 تلاوة بمتابعة مباشرة</button><button class="btn" data-hz="start">🧭 حفظ متدرّج</button><button class="btn sm" data-act="tj-legend">مفتاح الألوان</button><button class="btn sm" data-act="fol-diag">📋 سجل التشخيص</button></div>
  <div id="fol-status" class="sub" role="status"></div><div id="rec-out"></div><div id="hz-panel"></div>` : '';
  return `<div class="sess-h"><button class="btn sm" data-act="back" aria-label="رجوع">→</button><div class="tt"><b class="${kind === 'q' ? 'ar' : ''}" style="font-size:${kind === 'q' ? 20 : 17}px">${esc(it.title)}</b><span class="sub">${it.sub}${st.weak ? ' · ضعيف' : ''}</span></div></div>
  <div class="tools"><span class="seg" role="group" aria-label="إخفاء الكلمات">${[0, 30, 60, 100].map(l => `<button data-act="level" data-l="${l}" aria-pressed="${sessState.level === l}">${l === 0 ? 'النص' : l + '%'}</button>`).join('')}</span><button class="btn sm" data-act="showall">إظهار الكل</button><span class="lbl">إخفاء الكلمات: المس الكلمة لإظهارها</span></div>
  ${qtools}
  ${(() => { if (kind !== 'q') return ''; const u = UI[+id]; let n = 0; for (let g = u.a; g <= u.b; g++) if (errScore(g) > 0) n++; return n ? `<div class="note">في هذا المقطع ${n} آية تتعثّر فيها، وهي مسطّرة بخط متعرّج. أخفِ النص بنسبة ٦٠% فأكثر لتختبر نفسك فيها.</div>` : ''; })()}
  <article class="mushaf ar" dir="rtl" style="font-size:${S.settings.font}px">${it.html}</article>
  <div class="counter"><button class="btn" data-act="rep-minus" aria-label="أنقص واحدًا">−</button><div class="big"><span id="rep-n">${reps}</span> <small>/ ${S.settings.rep}</small></div><button class="btn pri" data-act="rep-plus">+1</button></div>
  ${it.note ? `<label class="field"><span>ملاحظة على هذا الجزء</span><textarea id="note">${esc(st.note || '')}</textarea></label>` : ''}
  ${acts}`;
};


/* ---------- صفحة المصحف: قراءة حرّة بصفحات المصحف، بحث، وعدّاد قراءة ---------- */
const MP = { hl: -1, startG: -1, finder: null, idx: null };
function mpOn() { return /^#\/mushaf/.test(location.hash); }
function mpPage() { return Math.min(604, Math.max(1, +(location.hash.split('/')[2]) || (S.mushaf && S.mushaf.last) || 1)); }
function mpRange() { const p = mpPage(), p1 = Math.min(604, p + (S.mushaf.vert ? 2 : 0)); return { p, p1, g0: pStart[p - 1], g1: pStart[p1] - 1 }; }
const pageOfG = g => bs(pStart, g) + 1;
function mpStats() {
  const n = Object.keys(S.mread).length; let pg = 0;
  for (let p = 0; p < 604; p++) { let all = true; for (let g = pStart[p]; g < pStart[p + 1]; g++) if (!S.mread[g]) { all = false; break; } if (all) pg++; }
  return { n, pg, mem: Object.keys(S.mmem).length };
}
views.mushaf = a => {
  const p = mpPage(); S.mushaf.last = p; const { g0, g1, p1 } = mpRange(), st = mpStats(), vert = !!S.mushaf.vert;
  const c0 = Q.ayas[g0][0], hz = (bs(qStart, g0) >> 2) + 1;
  const wc = { n: 0 };
  const done = (() => { let all = true; for (let g = g0; g <= g1; g++) if (!S.mread[g]) { all = false; break; } return all; })();
  return `<div class="mp-row mp-top"><button class="btn mp-ar" data-act="mp-go" data-p="${p - 1}" ${p <= 1 ? 'disabled' : ''} aria-label="الصفحة السابقة">▶</button><div class="mp-mid"><input id="mp-page" class="mp-in" type="number" min="1" max="604" value="${p}" aria-label="رقم الصفحة"><span class="sub">/ ٦٠٤ · الحزب ${toAr(hz)} · ${CH[c0].ar}${done ? ' · ✓' : ''}</span></div><button class="btn mp-ar" data-act="mp-go" data-p="${p1 + 1}" ${p1 >= 604 ? 'disabled' : ''} aria-label="الصفحة التالية">◀</button></div>
  ${window.wirdBar ? wirdBar(g0, g1) : ''}<div id="fol-status" class="sub" role="status"></div><div id="rec-out"></div>
  <article class="mushaf ar" id="mp-page-box" dir="rtl" style="font-size:${S.settings.font}px">${qHtml(g0, g1, wc)}</article>
  ${vert && p1 < 604 ? `<button class="btn block" data-act="mp-go" data-p="${p1 + 1}">متابعة: الصفحات التالية ↓</button>` : ''}
  <div id="fol-ctl" class="mp-row"><button class="btn" id="aud-btn" data-act="listen">▶ استماع</button><button class="btn pri" id="fol-btn" data-act="follow">🎙 تلاوة بمتابعة</button><button class="btn" data-act="mp-markpage">${done ? '↺ ألغِ' : '✓ مقروءة'}</button></div>
  <details class="mp-tools"><summary>بحث وأدوات</summary>
  <div class="note" id="mp-score">قرأتَ ${toAr(st.n)} آية من ${toAr(tot)} (${toAr(Math.round(st.n * 1000 / tot) / 10)}٪) · صفحات مكتملة ${toAr(st.pg)} من ٦٠٤ · آيات سُمّعت حفظًا ${toAr(st.mem)}</div>
  <div class="mp-row"><select id="mp-surah" aria-label="السورة">${Q.chapters.map(c => `<option value="${c[0]}" ${c[0] === c0 ? 'selected' : ''}>${c[0]}. ${c[1]}</option>`).join('')}</select></div>
  <div class="mp-row"><input id="mp-q" class="mp-in wide" type="search" placeholder="ابحث بكلمة أو عبارة" aria-label="بحث"><button class="btn" data-act="mp-search">بحث</button><button class="btn" data-act="mp-find">🎙 بصوتي</button></div>
  <div id="mp-res"></div>
  <div class="tools"><span class="seg" role="group" aria-label="إخفاء الكلمات">${[0, 30, 60, 100].map(l => `<button data-act="level" data-l="${l}" aria-pressed="${sessState.level === l}">${l === 0 ? 'النص' : l + '%'}</button>`).join('')}</span><button class="btn sm" data-act="showall">أظهر الكل</button></div>
  <div class="mp-row"><span class="seg" role="group" aria-label="طريقة العرض"><button data-act="mp-mode" data-m="page" aria-pressed="${!vert}">صفحة بصفحة (اسحب)</button><button data-act="mp-mode" data-m="vert" aria-pressed="${vert}">تمرير عمودي</button></span></div>
  </details>`;
};
function mpGo(p, hl) { p = Math.min(604, Math.max(1, +p || 1)); MP.hl = hl === undefined ? -1 : hl; go('#/mushaf/' + p); }
function mpAfterRender() {
  if (window.wirdMark) wirdMark();
  // الآية المطلوبة تبقى مظلَّلة حين تُعاد كتابة الصفحة نفسها (أول تحميل لألوان التجويد)
  const again = MP.hl < 0 && MP.kept && MP.kept.h === location.hash;
  if (MP.hl >= 0) { MP.kept = { h: location.hash, g: MP.hl, t: Date.now() }; MP.hl = -1; } else if (!again) MP.kept = null;
  if (MP.kept) { const el = document.querySelector(`.verse[data-v="${MP.kept.g}"]`); if (el) { el.classList.add('hl'); if (!again || Date.now() - MP.kept.t < 3000) setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80); } }
  if (MP.startG >= 0) { const g = MP.startG; MP.startG = -1; setTimeout(() => { followStart(); if (fol.on) { fol.from = Math.max(0, fol.owner.indexOf(g)); fol.keep = []; folStatus('🎙 اقرأ من ' + refOf(g)); } }, 400); }
}
function mpIndex() { if (!MP.idx) MP.idx = Q.ayas.map(a => normAr(a[2]).replace(/\s+/g, ' ')); return MP.idx; }
function mpSearch(q) {
  const n = normAr(q).replace(/[^ء-ي ]/g, '').replace(/\s+/g, ' ').trim(), o = $('#mp-res'); if (!o) return;
  if (n.length < 2) { o.innerHTML = '<div class="note">اكتب كلمتين على الأقل من الحروف.</div>'; return; }
  const ix = mpIndex(), hits = []; for (let g = 0; g < ix.length; g++) if ((' ' + ix[g] + ' ').includes(' ' + n) || ix[g].includes(n)) hits.push(g);
  o.innerHTML = hits.length ? `<div class="note"><b>${toAr(hits.length)} آية</b>${hits.length > 60 ? ' (أول ٦٠)' : ''}</div>` + hits.slice(0, 60).map(g => `<button class="row" data-act="mp-open" data-g="${g}"><span class="main"><span class="t ar" dir="rtl">${esc(Q.ayas[g][2])}</span><span class="m">${refOf(g)} · ص ${toAr(pageOfG(g))}</span></span></button>`).join('') : '<div class="note">لا نتائج.</div>';
}
function mpFindStop() { if (MP.finder) { try { MP.finder.onend = null; MP.finder.stop(); } catch (e) { } MP.finder = null; } const b = document.querySelector('[data-act="mp-find"]'); if (b) b.textContent = '🎙 ابحث بصوتي'; }
function mpFind() {
  if (MP.finder) { mpFindStop(); return; }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) { toast('استعمل متصفح Chrome'); return; }
  if (fol.on) followStop(); stopAudio();
  const o = $('#mp-res'), b = document.querySelector('[data-act="mp-find"]'); if (b) b.textContent = '⏹ إيقاف البحث';
  if (!window.QLOC) { toast('أداة البحث غير جاهزة'); return; } if (!MP.built) { QLOC.build(Q.ayas); MP.built = true; }
  let base = [];
  const start = () => {
    const r = MP.finder = new SR(); r.lang = 'ar-SA'; r.continuous = true; r.interimResults = true;
    r.onresult = e => {
      let fin = '', cur = ''; for (let i = 0; i < e.results.length; i++) (e.results[i].isFinal ? (fin += ' ' + e.results[i][0].transcript) : (cur += ' ' + e.results[i][0].transcript));
      const words = cleanHeard(fin + ' ' + cur); if (words.length < 4) { o.innerHTML = `<div class="note">🎙 أستمع… (${toAr(words.length)} كلمات)</div>`; return; }
      const f = QLOC.find(words); if (!f || f.pending) return;
      if (f.ambiguous || f.conf < 0.04) { o.innerHTML = '<div class="note">🎙 أحتاج كلمات أكثر لتحديد الموضع…</div>'; return; }
      const g = f.ayah0; o.innerHTML = `<div class="note"><b>أظنك تقرأ:</b> ${refOf(g)} (ص ${toAr(pageOfG(g))})<div class="btns" style="margin-top:8px"><button class="btn pri" data-act="mp-from" data-g="${g}">اقرأ من هنا بمتابعة</button><button class="btn" data-act="mp-open" data-g="${g}">افتح الصفحة فقط</button></div></div>`;
    };
    r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') { toast('خطأ في الميكروفون'); mpFindStop(); } };
    r.onend = () => { if (MP.finder) { try { start(); } catch (x) { } } };
    try { r.start(); } catch (x) { MP.finder = null; }
  };
  o.innerHTML = '<div class="note">🎙 اقرأ بضع كلمات من أي آية…</div>'; start();
}
/* تسجيل ما قُرئ: آيات كاملة بلا خطأ تُعدّ مقروءة؛ وإن كان النص مخفيًّا (١٠٠٪) تُعدّ مُسمَّعة حفظًا، فإذا اكتمل ربعٌ كله مُسمَّعًا عُدّ محفوظًا إن لم يكن */
function mpRecord(gs, bad, lastG, complete) {
  const t = todayStr(); let newMem = 0; const touched = new Set();
  gs.forEach(g => { if (bad[g]) return; if (g === lastG && !complete) return; S.mread[g] = 1; if (fol.hidden) { if (!S.mmem[g]) newMem++; S.mmem[g] = 1; touched.add(bs(qStart, g)); } });
  const learned = [];
  touched.forEach(i => { const u = UI[i], st = S.units[i]; if (!st || st.s === 'mem') return; for (let g = u.a; g <= u.b; g++) if (!S.mmem[g]) return; markLearned(st, t); try { G.credit(S.prog, i, t); } catch (e) { } learned.push(u.label); });
  fol.mpNote = learned.length ? `<br>✓ عُدَّ محفوظًا: ${learned.join(' · ')}` : '';
}

(function () { let x0 = null, y0 = 0;
  document.addEventListener('touchstart', e => { x0 = (mpOn() && e.touches.length === 1 && !fol.on && !(e.target.closest && e.target.closest('input,select,textarea,details>*:not(summary)'))) ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', e => { if (x0 === null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = Math.abs(t.clientY - y0); x0 = null; if (Math.abs(dx) < 80 || dy > 60 || S.mushaf.vert) return; const { p, p1 } = mpRange(); mpGo(dx > 0 ? p1 + 1 : p - 1); }, { passive: true });
})();
/* ---------- متابعة التلاوة مباشرة (على طريقة ترتيل) ---------- */
const normW = t => normAr(t.replace(/\u0670/g, 'ا')).replace(/[^ء-ي]/g, ''); // الألف الخنجرية تُكتب ألفًا كما يكتبها التعرّف الصوتي
function lev(a, b) { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; }
const foldW = w => w.replace(/[ؤئء]/g, 'ا').replace(/ذ/g, 'ز').replace(/ث/g, 'س').replace(/ظ/g, 'ض').replace(/ط/g, 'ت').replace(/ص/g, 'س').replace(/ق/g, 'ك').replace(/ح/g, 'ه').replace(/ع/g, 'ا');
// الرسم المطوي: همزات وألف مقصورة وتاء مربوطة، وكتابة الواو العثمانية (حيوة=حياة)، وحذف الألفات الداخلية (ذالك=ذلك، هاذا=هذا)
const gW = w => { w = w.replace(/يا$/, 'ي').replace(/وة$/, 'اة').replace(/[ؤئء]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه'); return w ? w[0] + w.slice(1).replace(/ا/g, '') : w; };
// L أطول من S بحرف واحد: هذا الحرف بادئة (و ف ل ب ك س) في أول الكلمة، أو (ه ا و ي) في داخلها، وهي أحرف يُسقطها التعرّف كثيرًا
const dropOK = (L, S) => { if (L.length - S.length !== 1 || S.length < 1) return false; for (let i = 0; i < L.length; i++) if (L.slice(0, i) + L.slice(i + 1) === S) return i === 0 ? 'وفلبكس'.includes(L[0]) : 'هاويى'.includes(L[i]); return false; };
function wcost(e, h) {
  if (e === h) return 0;
  const ge = gW(e), gh = gW(h); if (ge === gh) return 0.4;
  if (Math.max(ge.length, gh.length) >= 4 && foldW(ge) === foldW(gh)) return 0.4;       // التباس صوتي (ص/س، ق/ك…)
  if (dropOK(ge, gh) || dropOK(gh, ge)) return 0.4;                                      // حرف أسقطه التعرّف
  // كلمة طويلة (٦ حروف فأكثر) شوّهها التعرّف: أول حرف وآخره متطابقان، وجذراهما متقاربان بعد حذف «ال»
  if (ge.length >= 6 && gh.length >= 6 && ge[0] === gh[0] && ge[ge.length - 1] === gh[gh.length - 1] && lev(ge, gh) <= (ge.length >= 8 ? 2 : 1)) {
    if (ge.startsWith('ال') && gh.startsWith('ال') && lev(foldW(ge.slice(2)), foldW(gh.slice(2))) > (ge.length - 2 >= 5 ? 2 : 1)) return 1;
    return 0.4;
  }
  return 1;
}
function expectedOf(i) { return expectedRange(UI[i].a, UI[i].b); }
function expectedRange(ga, gb) {
  const exp = [], owner = [];
  for (let g = ga; g <= gb; g++) { let ws = wordsOf(g); if (Q.ayas[g][1] === 1 && Q.ayas[g][0] !== 1 && Q.ayas[g][0] !== 9) ws = ws.slice(BISM_TOKENS); ws.forEach(w => { const n = normW(w); if (n) { exp.push(n); owner.push(g); } }); }
  return { exp, owner };
}
function applyTheme() {
  let v = 'auto'; try { v = localStorage.getItem('masari.theme') || 'auto'; } catch (e) { }
  const r = document.documentElement; if (v === 'auto') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', v);
  const dark = v === 'dark' || (v === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', dark ? '#0e1a24' : '#eef2f3');
}
applyTheme();
function followEval(exp, heard, from, owner, edges) {
  const st = new Array(exp.length); let p = from || 0, miss = 0, started = false, reps = 0; const sims = [];
  const h0 = [], h1 = []; // موضع أول وآخر كلمة مسموعة طابقت كل كلمة متوقعة
  const run = (k, i) => { let r = 0; while (r < 5 && k + r < exp.length && i + r < heard.length && wcost(exp[k + r], heard[i + r]) <= 0.4) r++; return r; };
  const BISM = ['بسم', 'الله', 'الرحمن', 'الرحيم'];
  const ahead = i => Math.max(run(p, i), run(p + 1, i), run(p + 2, i)); // أطول تتابع إلى الأمام، ولو سقطت كلمة أو كلمتان
  // بسملة بين سورتين داخل جملة واحدة: لا تُحسب من الآيات، إلا إن كانت من النص نفسه (الفاتحة، النمل ٣٠) هنا أو في إعادة قريبة
  const basmala = i => {
    if (!BISM.every((w, j) => i + j < heard.length && wcost(w, heard[i + j]) <= 0.4)) return false;
    for (let k = Math.max(from || 0, p - 12, 0); k < Math.min(exp.length, p + 3); k++) if (run(k, i) >= 4) return false;
    return true;
  };
  for (let hi = 0; hi < heard.length; hi++) {
    if (p >= exp.length) break;
    if (started && basmala(hi)) { hi += BISM.length - 1; miss = 0; continue; }
    const h = heard[hi]; let f = -1, two = 0, join = 0;
    // تكرار الآية: إن عاد القارئ إلى أول آية سبق أن قرأها (أو التي قبلها) نرجع إليها ونمسح أخطاءها، لا نعدّها خطأً
    if (started && owner && hi + 1 < heard.length) {
      let rs = -1;
      for (let k = Math.min(p, exp.length) - 1; k >= Math.max(from || 0, 0) && k >= 0; k--) {
        if (k !== 0 && owner[k] === owner[k - 1]) continue;           // ليس أول آية
        if (owner[k] < owner[p - 1] - 1) break;                         // أبعد من الآية السابقة
        if (exp[k].length >= 3 && wcost(exp[k], h) <= 0.4 && k + 1 < exp.length && run(k, hi) > ahead(hi) && wcost(exp[k + 1], heard[hi + 1]) <= 0.4 && !(k === p)) { rs = k; break; }
      }
      // إعادة جزء من وسط الآية (تكرار أو تداخل في نتائج التعرّف): نرجع إلى بداية الجزء المعاد دون عدّه خطأً
      if (rs < 0) for (let k = p - 1; k >= Math.max(from || 0, p - 12, 0); k--) { const rk = run(k, hi); if (exp[k].length >= 2 && rk >= 3 && rk > ahead(hi)) { rs = k; break; } }
      if (rs >= 0 && rs < p) { if (owner && p < exp.length && owner[rs] !== owner[p] && exp.slice(rs, rs + 3).join(' ') === exp.slice(p, p + 3).join(' ')) sims.push({ at: p, back: rs }); for (let k = rs; k < exp.length; k++) st[k] = undefined; p = rs; miss = 0; reps++; }
    }
    // لم تبدأ المطابقة بعد: نختار أطول تتابع متطابق في المقطع كله (يبدأ القارئ من أي موضع) بدل أول كلمة مشابهة
    if (!started) {
      if (heard.length - hi >= 3) {
        let r0 = 0; for (let d = 0; d < 3 && p + d < exp.length; d++) r0 = Math.max(r0, run(p + d, hi));
        let bk = -1, br = 0; for (let k = p; k < exp.length; k++) { const r = run(k, hi); if (r > br) { br = r; bk = k; } }
        if (br >= 3 && br > r0) p = bk;
      } else if (hi + 1 < heard.length) {
        let ok3 = false; for (let d = 0; d < 3 && p + d < exp.length; d++) if (wcost(exp[p + d], h) <= 0.4) { ok3 = true; break; }
        if (!ok3) for (let k = p + 3; k + 1 < exp.length; k++) if (exp[k].length + exp[k + 1].length >= 6 && wcost(exp[k], h) <= 0.4 && wcost(exp[k + 1], heard[hi + 1]) <= 0.4) { p = k; break; }
      }
    }
    for (let d = 0; d < 3 && p + d < exp.length; d++) {
      const c = wcost(exp[p + d], h), n = d < 2 && p + d + 1 < exp.length ? wcost(exp[p + d + 1], h) : 1;
      if (c <= 0.4) { if (c > 0 && n === 0 && run(p + d + 1, hi) > run(p + d, hi)) continue; f = d; break; } // مطابقة تامّة للتالية أولى من شبه مطابقة لهذه
      if (n > 0 && p + d + 1 < exp.length && wcost(exp[p + d] + exp[p + d + 1], h) <= 0.4) { f = d; join = 1; break; } // كلمتان مدمجتان في كلمة مسموعة
      if (hi + 1 < heard.length && wcost(exp[p + d], h + heard[hi + 1]) <= 0.4 && !(p + d + 1 < exp.length && wcost(exp[p + d + 1], heard[hi + 1]) <= 0.4)) { f = d; two = 1; break; } // كلمة مقسومة إلى كلمتين
    }
    if (f >= 0) {
      started = true; // كلمة فاتت التعرّف: لا تُحسب خطأً (التعرّف يُسقط كلمات كثيرة)؛ الخطأ الحقيقي = كلمات مسموعة لا تطابق شيئًا
      st[p + f] = 'ok'; h0[p + f] = hi; h1[p + f] = hi + two; p += f + 1; if (join) { st[p] = 'ok'; h0[p] = h1[p] = hi; p++; } if (two) hi++; miss = 0;
    } else if (started && (() => { // قفزة: ما سمعناه يطابق موضعًا أبعد (آية سقطت من التعرّف): ننتقل إليه دون عدّ ما قبله خطأً
      let jk = -1, jr = 0; for (let k = p + 3; k < exp.length; k++) { const r = run(k, hi); if (r >= 3 && r > jr) { jr = r; jk = k; if (r >= 4) break; } }
      if (jk < 0) return false; p = jk; miss = 0; hi--; return true; })()) {
      /* تمّت القفزة؛ تُعاد معالجة الكلمة نفسها عند الموضع الجديد */
    } else if (started) {
      // استبدال: كلمة (أو كلمتان/ثلاث) مسموعة لا تطابق شيئًا، ثم تعود التلاوة إلى الكلمة المتوقعة بعدها → خطأ حقيقي لا ثغرة في التعرّف
      let sub = 0;
      for (let m = 1; m <= 3 && !sub && hi + m < heard.length && p + m < exp.length; m++) {
        if (wcost(exp[p + m], heard[hi + m]) > 0.4) continue;
        let clash = false;
        for (let j = 0; j < m && !clash; j++) { if (heard[hi + j].length < 3) clash = true; for (let d = 0; d < m + 3 && p + d < exp.length; d++) if (wcost(exp[p + d], heard[hi + j]) <= 0.4) { clash = true; break; } }
        if (!clash) sub = m;
      }
      // إقحام: كلمة زائدة واضحة (٣ حروف فأكثر) لا تشبه ما حولها، ثم تعود التلاوة مباشرةً إلى الكلمة المتوقعة بتتابعٍ من كلمتين فأكثر → خطأ (زيادة)، يُعلَّم آخر كلمة صحيحة قبلها
      let ins = false;
      const nearOk = () => { for (let j = 1; j <= 4 && hi + j < heard.length; j++) for (let d = 0; d < 2 && p + d < exp.length; d++) if (exp[p + d].length >= 4 && wcost(exp[p + d], heard[hi + j]) <= 0.4 && (d > 0 || j > 0)) return true; return false; };
      if (!sub && h.length >= 3 && p > from && (run(p, hi + 1) >= 2 || (run(p, hi + 1) >= 1 && nearOk()) || (wcost(exp[p + 1] || '', heard[hi + 3] || '') <= 0.4 && (exp[p + 1] || '').length >= 4))) {
        ins = true;
        for (let d = Math.max(from || 0, p - 4); d < Math.min(exp.length, p + 4) && ins; d++) if (wcost(exp[d], h) <= 0.5) ins = false;
      }
      // كلمة عند حافة جملة مسموعة (أول كلمة أو آخرها): التعرّف يشوّه الحواف كثيرًا، فنعلّمها «للتحقق» لا «خطأ»
      const edge = !!(edges && (edges.has(hi) || (sub && edges.has(hi + sub - 1))));
      if (ins) { st[p - 1] = edge ? 'chk' : 'bad'; miss = 0; }
      else if (sub) { for (let j = 0; j < sub; j++) st[p + j] = edge ? 'chk' : 'bad'; p += sub; hi += sub - 1; miss = 0; }
      else { miss++; if (miss >= 3) { st[p] = 'bad'; p++; miss = 0; } }
    } // قبل أول كلمة مطابقة (بسملة، استعاذة…) لا خطأ
  }
  // كلمة ساقطة: لم تُسمع وكلمتان قبلها وكلمتان بعدها صحيحة في الآية نفسها، وليست أول الآية → خطأ (سقط)
  // أما إن وقعت بين جملتين مسموعتين فالتعرّف كثيرًا ما يُسقطها هناك: «للتحقق» لا «خطأ»
  const junction = (a, b) => { if (edges) for (let i = a; i < b; i++) if (edges.has(i) && edges.has(i + 1)) return true; return false; };
  if (owner) for (let k = Math.max(from || 0, 2); k + 2 < exp.length; k++)
    if (st[k] !== 'ok' && st[k] !== 'bad' && owner[k - 1] === owner[k] && st[k - 2] === 'ok' && st[k - 1] === 'ok' && st[k + 1] === 'ok' && st[k + 2] === 'ok') {
      // «لا إله إلا»: إن كان المسموع أقرب إلى هذه الكلمة منه إلى التي قبلها، فالساقطة هي التي قبلها، والفجوة قبل المسموع
      const a = h1[k - 1], shift = wcost(exp[k], heard[a]) < wcost(exp[k - 1], heard[a]) ? 1 : 0;
      st[k] = junction(a - shift, h0[k + 1]) ? 'chk' : 'bad';
    }
  return { st, p, reps, sims };
}
/* المؤكَّد (نتائج نهائية) يحدّد الأخطاء؛ المؤقّت يُظهر التقدّم فقط ولا يُخطّئ أحدًا */
function followEvalTwoPass(exp, committed, interim, from, owner, edges) {
  const a = followEval(exp, committed, from, owner, edges);
  if (!interim.length) return a;
  const b = followEval(exp, committed.concat(interim), from, owner, edges), st = a.st.slice();
  // تكرار يجري الآن: نتبع موضعه، لكن علامات الخطأ تبقى للنص المؤكَّد وحده
  if (b.reps > a.reps) return { ...b, st: Array.from(b.st, (s, k) => s === 'bad' || s === 'chk' ? a.st[k] : s) };
  for (let k = a.p; k < exp.length; k++) if (b.st[k] === 'ok') st[k] = 'ok';
  return { st, p: Math.max(a.p, b.p), reps: a.reps, sims: a.sims };
}
const fol = { on: false, rec: null, base: '', cur: '', fin: 0, from: 0, keep: [], paused: false, stopOnErr: true, exp: [], owner: [], st: [], p: 0, unit: -1 };
const cleanHeard = t => normAr(t).split(/\s+/).map(w => w.replace(/[^ء-ي]/g, '')).filter(Boolean);
const near = (a, b) => a === b || (Math.min(a.length, b.length) >= 3 && lev(a, b) <= 1);
/* يحذف من أول المقطع المسموع البسملة والاستعاذة (لا تُحسب من الآيات) */
function stripIntro(ws) {
  if (!ws.length) return ws;
  if (fol.exp[0] === 'بسم' && fol.p === 0 && !fol.from) return ws;
  let i = 0, ch = true;
  while (ch && i < ws.length) {
    ch = false;
    if (ws[i] && /^(اعوذ|اعوز|عوذ)/.test(ws[i])) { i += ws.slice(i, i + 4).length >= 4 ? 4 : ws.length - i; ch = true; continue; }
    if (near(ws[i], 'بسم') && ws[i + 1] && near(ws[i + 1], 'الله') && (ws.length - i <= 3 || (ws[i + 2] && near(ws[i + 2], 'الرحمن')))) { i += 2; if (ws[i] && near(ws[i], 'الرحمن')) i++; if (ws[i] && near(ws[i], 'الرحيم')) i++; ch = true; }
  }
  return ws.slice(i);
}
const heardWords = () => {
  const edges = new Set(); let n = 0;
  const committed = fol.base.split('\n').flatMap(c => { const w = stripIntro(cleanHeard(c)); if (w.length) { edges.add(n); edges.add(n + w.length - 1); } n += w.length; return w; });
  return { committed, interim: stripIntro(cleanHeard(fol.cur)), edges };
};
function followPaint() {
  const hw = heardWords(), r = followEvalTwoPass(fol.exp, hw.committed, hw.interim, fol.from, fol.owner, hw.edges);
  fol.sims = r.sims || [];
  for (let k = 0; k < fol.from; k++) r.st[k] = fol.keep[k];
  fol.st = r.st; fol.p = r.p;
  followLocate(hw, r);
  if (fol.on && fol.endIdx != null && !fol.paused && r.p >= fol.endIdx) { fol.endIdx = null; beep(660, 250); say(fol.exam ? 'قِف، حَسْبُك' : 'قِف'); followStop(); return; }
  if (fol.on && fol.stopOnErr && !fol.paused) { const ca = followEval(fol.exp, hw.committed, fol.from, fol.owner, hw.edges); let kb = -1; for (let k = fol.from; k < fol.exp.length; k++) if (ca.st[k] === 'bad') { kb = k; break; } if (kb >= 0) { fol.excused = fol.excused || new Set(); // قاعدة: أول كلمة في جملة جديدة مشوَّهة وبعدها ٣ كلمات صحيحة → لا نوقف (تعرّف رديء لا خطأ قارئ)
      if (!fol.excused.has(kb)) { const chunks = (fol.base || '').split('\n').filter(Boolean); let first = false;
        if (chunks.length) { const before = chunks.slice(0, -1).flatMap(c => stripIntro(cleanHeard(c))); const pe = followEval(fol.exp, before, fol.from, fol.owner).p; first = kb <= pe; }
        if (first && [1, 2, 3].every(d => ca.st[kb + d] === 'ok')) fol.excused.add(kb); }
      if (!fol.excused.has(kb)) { followHalt(kb); return; } } }
  let ok = 0, bad = 0;
  document.querySelectorAll('.w[data-wi]').forEach(el => {
    const k = +el.dataset.wi, s = r.st[k];
    el.classList.toggle('f-ok', s === 'ok'); el.classList.toggle('f-bad', s === 'bad'); el.classList.toggle('f-chk', s === 'chk'); el.classList.toggle('f-cur', fol.on && k === r.p);
    if (s) el.classList.remove('hid'); if (s === 'ok') ok++; if (s === 'bad') bad++;
  });
  const c = document.querySelector('.w.f-cur'); if (c) { const b = c.getBoundingClientRect(); if (b.top < 120 || b.bottom > innerHeight - 140) c.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  folStatus(fol.on ? `🎙 يستمع إليك… صحيح ${ok} · أخطاء ${bad} · من ${fol.exp.length} كلمة` : '');
}
/* إن قرأ من موضع آخر غير هذا المقطع: نبحث عنه في المصحف كله ونعرض الانتقال إليه (البسملة وحدها لا تدلّ على موضع) */
function followLocate(hw, r) {
  if (!fol.on || fol.locDone || !window.QLOC) return;
  const words = hw.committed.concat(hw.interim); if (words.length < 8) return;
  let okc = 0; r.st.forEach(s => { if (s === 'ok') okc++; }); if (okc >= 4) { fol.locDone = true; return; }
  try {
    if (!fol.locBuilt) { QLOC.build(Q.ayas); fol.locBuilt = true; }
    const f = QLOC.find(words); if (!f || f.pending || f.ambiguous || f.conf < 0.04) return;
    fol.locDone = true;
    if (fol.mp) { if (pageOfG(f.ayah0) === mpPage()) return; const o2 = $('#rec-out'); if (o2) o2.innerHTML = `<div class="note"><b>يبدو أنك تقرأ في صفحة أخرى:</b> ${refOf(f.ayah0)} (ص ${toAr(pageOfG(f.ayah0))}).<div class="btns" style="margin-top:8px"><button class="btn pri" data-act="mp-from" data-g="${f.ayah0}">اقرأ من هناك بمتابعة</button></div></div>`; return; }
    const u = UI.findIndex(x => f.ayah0 >= x.a && f.ayah0 <= x.b); if (u < 0 || u === fol.unit) return;
    window.DIAG && DIAG.log('locate', 'unit=' + u + ' aya=' + f.ayah0);
    const o = $('#rec-out'); if (o) o.innerHTML = `<div class="note"><b>يبدو أنك تقرأ في موضع آخر:</b> ${refOf(f.ayah0)}.<div class="btns" style="margin-top:8px"><a class="btn pri" href="#/s/q/${u}/new" style="text-decoration:none">افتح هذا الموضع</a></div></div>`;
  } catch (x) { window.DIAG && DIAG.log('locate-error', String(x && x.message || x)); }
}
/* اختبار الحفظ: أسئلة عشوائية في حزب (أو مقطع): يتلو القارئ أول الآية ثم تُكمل أنت نفس الآية؛ لا تلميح ولا توقّف عند الخطأ */
const EX = { on: false, qs: [], i: 0, res: [] };
function examPanel() {
  const [, , kind, id] = location.hash.split('/'); if (kind !== 'q') return; const u = UI[+id], o = $('#rec-out'); if (!o) return;
  o.innerHTML = `<div class="note"><b>اختبار الحفظ</b><br>يتلو الشيخ الحصري ثلاث أو أربع كلمات من آية عشوائية، فتُكمل أنت الآية، وحين تنتهي يقول لك «قِف، حَسْبُك». عشرة أسئلة.<div class="btns" style="margin-top:8px"><button class="btn pri" data-act="exam-go" data-scope="hizb">كل الحزب ${toAr(u.hizb)}</button><button class="btn" data-act="exam-go" data-scope="unit">هذا المقطع فقط</button></div></div>`;
}
function examBuild(scope, id) {
  const u = UI[id], f = (u.hizb - 1) * 4, lo = scope === 'hizb' ? UI[f].a : u.a, hi = scope === 'hizb' ? UI[Math.min(NQ - 1, f + 3)].b : u.b, c = [];
  for (let g = lo; g <= hi; g++) { const n = wordsOf(g).length - ((Q.ayas[g][1] === 1 && Q.ayas[g][0] !== 1 && Q.ayas[g][0] !== 9) ? BISM_TOKENS : 0); if (n >= 6) c.push({ g, n }); }
  return c.sort(() => Math.random() - 0.5).slice(0, 10).map(x => ({ g: x.g, k: Math.min(x.n - 2, 3 + rnd(2)), n: x.n }));
}
function playCue(g, frac, done) {
  let fin = false; const a = aud.a = new Audio(`https://everyayah.com/data/Husary_128kbps/${String(Q.ayas[g][0]).padStart(3, '0')}${String(Q.ayas[g][1]).padStart(3, '0')}.mp3`);
  const end = () => { if (fin) return; fin = true; try { a.pause(); } catch (x) { } done(); };
  a.onloadedmetadata = () => { if (isFinite(a.duration)) setTimeout(end, Math.max(900, a.duration * 1000 * frac)); };
  a.onerror = end; a.onended = end; a.play().catch(end); setTimeout(end, 20000);
}
function examQuestion() {
  const q = EX.qs[EX.i]; if (!q) return examSummary();
  const unit = UI.findIndex(x => q.g >= x.a && q.g <= x.b), cur = +location.hash.split('/')[3];
  const run = () => {
    if (fol.on) followStop(); stopAudio();
    document.querySelectorAll('.w').forEach(el => el.classList.add('hid'));
    const o = $('#rec-out'); if (o) o.innerHTML = '';
    folStatus(`🔊 السؤال ${toAr(EX.i + 1)} من ${toAr(EX.qs.length)}: استمع ثم أكمل الآية`);
    playCue(q.g, q.k / q.n, () => {
      beep(520, 150); fol.stopOnErr = false; followStart();
      const first = fol.owner.indexOf(q.g), last = fol.owner.lastIndexOf(q.g);
      fol.from = Math.max(first, first + q.k - 1); fol.keep = []; fol.endIdx = last + 1; fol.noHint = true; fol.exam = { g: q.g, end: last + 1 };
      folStatus(`🎙 أكمل الآية (${toAr(EX.i + 1)}/${toAr(EX.qs.length)})`);
    });
  };
  if (cur !== unit) { location.hash = `#/s/q/${unit}/new`; setTimeout(run, 500); } else run();
}
function examAfter() {
  const q = fol.exam; fol.exam = null; fol.noHint = false; if (!q) return;
  const o = $('#rec-out'); if (!o) return;
  if (!((fol.base || '').replace(/\s/g, '') || (fol.cur || '').trim())) { o.insertAdjacentHTML('beforeend', `<div class="note warnb">لم أسمع شيئًا، فلم أحسب هذا السؤال.<div class="btns" style="margin-top:8px"><button class="btn pri" data-act="exam-retry">أعد السؤال</button><button class="btn" data-act="exam-stop">إنهاء الاختبار</button></div></div>`); return; }
  const ok = fol.p >= q.end && fol.st.slice(fol.from, q.end).every(s => s !== 'bad');
  EX.res.push({ g: q.g, ok }); EX.i++;
  o.insertAdjacentHTML('beforeend', `<div class="note ${ok ? '' : 'warnb'}">${ok ? '✓ أحسنت' : '✗ تحتاج مراجعة'} — ${refOf(q.g)}<div class="btns" style="margin-top:8px">${EX.i < EX.qs.length ? '<button class="btn pri" data-act="exam-next">السؤال التالي</button>' : '<button class="btn pri" data-act="exam-next">النتيجة</button>'}<button class="btn" data-act="exam-stop">إنهاء الاختبار</button></div></div>`);
}
function examSummary() {
  const good = EX.res.filter(r => r.ok).length, bad = EX.res.filter(r => !r.ok), o = $('#rec-out'); EX.on = false; fol.stopOnErr = true;
  if (o) o.innerHTML = `<div class="note"><b>نتيجة الاختبار: ${toAr(good)} من ${toAr(EX.res.length)}</b>${bad.length ? `<br>للمراجعة: ${bad.map(r => refOf(r.g)).join(' · ')}` : '<br>ما شاء الله، لم تنسَ شيئًا.'}</div>`;
  folStatus('');
}
function beep(f, ms) { try { const c = beep.c || (beep.c = new (window.AudioContext || window.webkitAudioContext)()), o = c.createOscillator(), g = c.createGain(); o.frequency.value = f || 440; g.gain.value = 0.25; o.connect(g); g.connect(c.destination); o.start(); setTimeout(() => o.stop(), ms || 250); } catch (e) { } }
function say(t, done) {
  if (!('speechSynthesis' in window)) { if (done) done(); return; }
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ar-SA'; u.rate = 0.9; const v = speechSynthesis.getVoices().find(x => /^ar/i.test(x.lang)); if (v) u.voice = v;
  let fired = false; const fin = () => { if (!fired) { fired = true; if (done) done(); } }; u.onend = fin; u.onerror = fin; setTimeout(fin, 6000); speechSynthesis.speak(u);
}
function ayahStartIdx(k) { const g = fol.owner[k]; let i = k; while (i > 0 && fol.owner[i - 1] === g) i--; return i; }
function followHalt(kb) {
  fol.paused = true; try { fol.rec && fol.rec.abort(); } catch (x) { } try { window.DIAG && DIAG.log('halt', 'expected=' + fol.exp[kb] + ' idx=' + kb + ' heard=' + (fol.base || '').split('\n').slice(-2).join(' | ')); } catch (x) { }
  beep(330, 350); say('قِف');
  setTimeout(() => { const el = document.querySelector(`.w[data-wi="${kb}"]`); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 150);
  const g = fol.owner[kb], from = ayahStartIdx(kb); noteError(g, 1); save();
  try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (x) { }
  document.querySelectorAll('.w[data-wi]').forEach(el => { const k = +el.dataset.wi; el.classList.toggle('f-bad', k === kb); el.classList.toggle('f-cur', false); });
  const o = $('#rec-out'); if (o) o.innerHTML = `<div class="note warnb"><b>توقّف.</b> أخطأتَ عند «${esc(fol.exp[kb])}» في ${refOf(g)}.<br>أعد من أول هذه الآية.<div class="btns" style="margin-top:8px"><button class="btn pri" data-act="fol-resume" data-from="${from}">أعد من الآية</button><button class="btn" data-act="fol-skip" data-from="${kb + 1}">تجاوز الكلمة وتابع</button></div></div>`;
  folStatus('⏸ متوقف عند خطأ');
}
function followRestartRec() { try { fol.startRec && fol.startRec(); } catch (x) { } }
function followResume(from) {
  const st = fol.st.slice(); for (let k = 0; k < fol.exp.length; k++) if (k < from) fol.keep[k] = st[k]; else fol.keep[k] = undefined;
  Object.assign(fol, { from, base: '', cur: '', paused: false }); const o = $('#rec-out'); if (o) o.innerHTML = '';
  document.querySelectorAll('.w[data-wi]').forEach(el => { if (+el.dataset.wi >= from) el.classList.remove('f-ok', 'f-bad'); });
  followPaint(); if (fol.on) followRestartRec();
}
function folStatus(m) { const el = $('#fol-status'); if (el) el.textContent = m; }
const SR_ERR = { 'not-allowed': 'لم يُسمح بالميكروفون: اسمح له من إعدادات الموقع في المتصفح ثم أعد المحاولة.', 'service-not-allowed': 'خدمة التعرّف الصوتي غير مسموحة في هذا المتصفح.', 'audio-capture': 'لم يُعثر على ميكروفون.', 'network': 'التعرّف الصوتي يحتاج اتصالًا بالإنترنت.', 'language-not-supported': 'اللغة العربية غير مدعومة في هذا المتصفح.' };
function followStart() { fol.excused = new Set();
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { folStatus('المتصفح لا يدعم التعرّف الصوتي. استعمل Chrome على الحاسوب أو أندرويد.'); toast('استعمل متصفح Chrome'); return; }
  if (fol.on) return followStop();
  const [, , kind, id] = location.hash.split('/'), mp = mpOn() ? mpRange() : null; if (!mp && kind !== 'q') return;
  stopAudio();
  fol.mpNote = ''; fol.last = Date.now(); fol.t0 = Date.now(); fol.log = []; fol.hint = 0; fol.locDone = false; clearInterval(fol.hintTimer); fol.hintTimer = setInterval(followHint, 1500);
  Object.assign(fol, { on: true, base: '', cur: '', from: 0, keep: [], paused: false, unit: mp ? -1 : +id, mp: !!mp, hidden: sessState.level >= 100, ...(mp ? expectedRange(mp.g0, mp.g1) : expectedOf(+id)), st: [], p: 0, endIdx: null, noHint: false });
  document.querySelectorAll('.w').forEach(el => el.classList.remove('f-ok', 'f-bad'));
  document.body.classList.add('following'); const btn = $('#fol-btn'); if (btn) btn.textContent = '⏹ إنهاء وتقييم';
  const startRec = fol.startRec = () => {
    const rec = fol.rec = new SR(); rec.lang = 'ar-SA'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = e => { fol.last = Date.now(); fol.hint = 0; try { for (let i = e.resultIndex; i < e.results.length; i++) { (fol.log = fol.log || []).push({ t: Date.now() - (fol.t0 || Date.now()), fin: !!e.results[i].isFinal, txt: e.results[i][0].transcript }); if (e.results[i].isFinal && window.DIAG) DIAG.log('heard', e.results[i][0].transcript); } } catch (x) { } let it = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) fol.base += '\n' + r[0].transcript; else it += ' ' + r[0].transcript; } fol.cur = it; followPaint(); };
    rec.onerror = e => { window.DIAG && DIAG.log('sr-error', e.error); if (e.error === 'no-speech' || e.error === 'aborted') return; folStatus(SR_ERR[e.error] || ('خطأ في الميكروفون: ' + e.error)); if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') { fol.on = false; const b = $('#fol-btn'); if (b) b.textContent = '🎙 تلاوة بمتابعة مباشرة'; } };
    rec.onend = () => { if (fol.paused) return; fol.base += '\n' + fol.cur; fol.cur = ''; if (fol.on) { try { startRec(); } catch (x) { } } };
    try { rec.start(); } catch (x) { fol.on = false; folStatus('تعذّر تشغيل الميكروفون.'); }
  };
  folStatus('🎙 اسمح للمتصفح بالميكروفون ثم ابدأ التلاوة من أول المقطع…'); startRec();
}
/* بعد صمت: تلميح بالكلمة التالية، ثم بكلمتين إن طال التوقّف */
function followHint() {
  if (!fol.on || fol.paused || !fol.exp.length) return;
  if (fol.exam && (Date.now() - (fol.last || Date.now())) / 1000 > 25) { followStop(); return; }
  if (fol.noHint) return;
  const idle = (Date.now() - (fol.last || Date.now())) / 1000; if (idle < 6) { document.querySelectorAll('.w.f-hint').forEach(e => e.classList.remove('f-hint')); return; }
  const n = idle >= 12 ? 2 : 1, p = fol.p; if (p >= fol.exp.length) return;
  for (let k = p; k < Math.min(p + n, fol.exp.length); k++) { const el = document.querySelector(`.w[data-wi="${k}"]`); if (el) { el.classList.add('f-hint'); el.classList.remove('hid'); } }
  folStatus('💡 تلميح: ' + fol.exp.slice(p, p + n).join(' '));
}
function followStop() {
  document.body.classList.remove('following');
  clearInterval(fol.hintTimer); document.querySelectorAll('.w.f-hint').forEach(e => e.classList.remove('f-hint'));
  fol.on = false; try { fol.rec && fol.rec.stop(); } catch (x) { } fol.rec = null;
  const btn = $('#fol-btn'); if (btn) btn.textContent = '🎙 تلاوة بمتابعة مباشرة';
  setTimeout(followFinish, 350);
}
function followFinish() { followFinish0(); if (EX.on && fol.exam) examAfter(); }
function followFinish0() {
  followPaint(); folStatus('');
  const { st, p } = fol, bad = {}, seen = {};
  fol.exp.forEach((w, k) => { if (k < fol.from) return; if (k >= p && st[k] === undefined) return; const g = fol.owner[k]; seen[g] = (seen[g] || 0) + 1; if (st[k] === 'bad') (bad[g] = bad[g] || []).push(k); });
  const gs = Object.keys(seen).map(Number); if (!gs.length) { $('#rec-out').innerHTML = '<div class="note">لم أسمع تلاوة. جرّب مرة أخرى في مكان هادئ.</div>'; return; }
  const lastG = fol.owner[Math.min(p, fol.exp.length - 1)], lines = []; let nb = 0, nok = 0;
  gs.forEach(g => { if (bad[g]) { nb++; noteError(g, 1); lines.push(`<div class="row"><span class="main"><span class="t ar">${refOf(g)}</span><span class="m ar" dir="rtl">${bad[g].map(k => esc(fol.exp[k])).join(' · ')}</span></span></div>`); } else if (g !== lastG || p >= fol.exp.length) { nok++; noteOk(g); } });
  if (fol.mp && !fol.exam) mpRecord(gs, bad, lastG, p >= fol.exp.length);
  save();
  $('#rec-out').innerHTML = `<div class="note">${nb ? `الآيات التي تحتاج مراجعة: ${nb}، والسليمة: ${nok}. الكلمات الناقصة أو المختلفة مبيَّنة أدناه وسُجّلت في مواضع التثبيت. (التعرّف تقريبي ولا يتحقق من أحكام التجويد.)` : 'لم تُرصد أخطاء في ما قرأتَ. ما شاء الله.'}${fol.mpNote || ''}${simNote()}</div>${nb ? `<div class="rows">${lines.join('')}</div><div class="btns" style="margin-top:10px"><button class="btn pri" data-act="quiz-start" data-scope="weak" data-n="10">اختبار في مواضع ضعفي</button></div>` : ''}`;
}
/* آيتان متشابهتان في البداية: عودتك إلى الأولى قد تكون تكرارًا مقصودًا أو خلطًا بين المتشابهين؛ لا يمكن للتطبيق الجزم، فنُنبّه */
function simNote() {
  const s = (fol.sims || []).filter((x, i, a) => a.findIndex(y => fol.owner[y.at] === fol.owner[x.at]) === i); if (!s.length) return '';
  try { window.DIAG && DIAG.log('similar-restart', s.map(x => fol.owner[x.back] + '->' + fol.owner[x.at]).join(',')); } catch (e) { }
  return `<br>⚠ تشابه: عدتَ إلى بداية آية تشبه ${s.map(x => refOf(fol.owner[x.at])).join('، ')}. إن لم تكن تقصد التكرار فتحقّق أنك لم تخلط بين الآيتين.`;
}
/* ---------- استماع إلى قارئ ---------- */
const RECITERS = [['Alafasy_128kbps', 'مشاري العفاسي'], ['Husary_128kbps', 'محمود خليل الحصري'], ['Husary_Muallim_128kbps', 'الحصري (المعلّم: مع التكرار)'], ['Minshawy_Murattal_128kbps', 'المنشاوي (مرتّل)'], ['Abdul_Basit_Murattal_192kbps', 'عبد الباسط (مرتّل)'], ['Abdurrahmaan_As-Sudais_192kbps', 'عبد الرحمن السديس'], ['Saood_ash-Shuraym_128kbps', 'سعود الشريم'], ['Hudhaify_128kbps', 'علي الحذيفي'], ['Maher_AlMuaiqly_64kbps', 'ماهر المعيقلي']];
const aud = { a: null, on: false, list: [], k: 0, r: 0 };
const audioUrl = g => `https://everyayah.com/data/${S.settings.reciter}/${String(Q.ayas[g][0]).padStart(3, '0')}${String(Q.ayas[g][1]).padStart(3, '0')}.mp3`;
function stopAudio() { clearTimeout(aud.cap); aud.on = false; if (aud.a) { aud.a.pause(); aud.a = null; } document.querySelectorAll('.verse.playing').forEach(e => e.classList.remove('playing')); const b = $('#aud-btn'); if (b) b.textContent = '▶ استماع'; }
function playNextAyah() {
  document.querySelectorAll('.verse.playing').forEach(e => e.classList.remove('playing'));
  if (!aud.on || aud.k >= aud.list.length) return stopAudio();
  const g = aud.list[aud.k], el = document.querySelector(`.verse[data-v="${g}"]`); if (el) { el.classList.add('playing'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  const a = aud.a = new Audio(audioUrl(g));
  a.onended = () => { aud.r++; if (aud.r >= (S.settings.arep || 1)) { aud.r = 0; aud.k++; } playNextAyah(); };
  a.onerror = () => { toast('تعذّر تشغيل الصوت: تحقق من الاتصال أو غيّر القارئ في الإعدادات'); stopAudio(); };
  a.play().catch(() => { toast('اضغط مرة أخرى للسماح بتشغيل الصوت'); stopAudio(); });
}
function listenStart() {
  if (aud.on) return stopAudio();
  const [, , kind, id] = location.hash.split('/'); if (!mpOn() && kind !== 'q') return;
  if (fol.on) followStop();
  const u = mpOn() ? { a: mpRange().g0, b: mpRange().g1 } : UI[+id]; aud.list = []; for (let g = u.a; g <= u.b; g++) aud.list.push(g);
  Object.assign(aud, { on: true, k: 0, r: 0 }); clearTimeout(aud.cap); aud.cap = setTimeout(() => { if (aud.on) { stopAudio(); toast('توقّف الاستماع تلقائيًا'); say('توقّف الاستماع'); } }, (S.settings.acap || 15) * 60000); const b = $('#aud-btn'); if (b) b.textContent = '⏹ إيقاف'; playNextAyah();
}

/* ---------- tests et QCM ---------- */
const normAr = t => t.replace(/[ـً-ٰٟۖ-ۭ࣓-ࣿ]/g, '').replace(/[ٱآأإ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
const wordsOf = g => Q.ayas[g][2].split(' ').filter(Boolean);
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
const sample = (arr, n) => shuffle(arr.slice()).slice(0, Math.max(0, n));
const clip = (w, n, fromEnd) => fromEnd ? (w.length > n ? '… ' : '') + w.slice(-n).join(' ') : w.slice(0, n).join(' ') + (w.length > n ? ' …' : '');
const chapterAyas = c => Array.from({ length: CH[c].n }, (_, k) => first[c] + k);
const quizTextKey = t => normAr(t).replace(/\s+/g, ' ').trim();
function verseOptions(correct, display, preferred, fallback, preferredLimit, minPreferred = 0) {
  const answer = display(correct), opts = [{ t: answer, ok: true }];
  const seen = new Set([quizTextKey(answer)]);
  const fill = (pool, size) => {
    for (const g of shuffle(pool.slice())) {
      if (opts.length === size) break;
      const t = display(g), key = quizTextKey(t);
      if (seen.has(key)) continue;
      seen.add(key);
      opts.push({ t });
    }
  };
  fill(preferred, preferredLimit + 1);
  if (opts.length < minPreferred + 1) return null;
  fill(fallback, 4);
  return opts.length === 4 ? shuffle(opts) : null;
}
function poolFor(scope, h) {
  const out = new Set(), addUnit = i => { for (let g = qStart[i]; g < qStart[i + 1]; g++) out.add(g); };
  if (scope === 'weak') weakAyas().forEach(g => out.add(g));
  else if (scope === 'due') { const P = plan(); [...P.dueAll, ...P.L.rev, ...P.L.new].forEach(addUnit); }
  else if (scope === 'unit') addUnit(h);
  else if (scope === 'units') h.forEach(addUnit);
  else if (scope === 'hizb') { for (let r = 0; r < 4; r++) addUnit((h - 1) * 4 + r); }
  else S.units.forEach((u, i) => { if (u.s === 'mem') addUnit(i); });
  return [...out];
}
function qNext(g) {
  const [c, v] = Q.ayas[g]; if (v >= CH[c].n) return null;
  const W = wordsOf(g); if (W.length < 3) return null;
  const nxt = g + 1, same = chapterAyas(c).filter(k => k !== g && k !== nxt);
  const fw = normAr(wordsOf(nxt)[0]), sim = same.filter(k => normAr(wordsOf(k)[0]) === fw);
  const opts = verseOptions(nxt, k => clip(wordsOf(k), 9), sim, same, 2);
  if (!opts) return null;
  return { type: 'next', g, prompt: clip(W, 14, true), ask: `ما الآية التالية؟ (${refOf(g)})`, opts, ref: refOf(nxt), full: Q.ayas[nxt][2] };
}
function qCloze(g) {
  const W = wordsOf(g); if (W.length < 5) return null;
  const idx = W.map((w, k) => k).filter(k => normAr(W[k]).length >= 3); if (!idx.length) return null;
  const k = idx[rnd(idx.length)], corr = W[k], nc = normAr(corr), c = Q.ayas[g][0];
  const gather = (from, to) => { const seen = new Set([nc]), out = []; for (let x = from; x <= to; x++) { if (x === g || x < first[c] || x >= first[c] + CH[c].n) continue; wordsOf(x).forEach(w => { const n = normAr(w); if (!seen.has(n) && Math.abs(n.length - nc.length) <= 2 && n.length >= 3) { seen.add(n); out.push(w); } }); } return out; };
  let cand = gather(g - 10, g + 10); if (cand.length < 3) cand = gather(first[c], first[c] + CH[c].n - 1);
  if (cand.length < 3) return null;
  const opts = shuffle([{ t: corr, ok: true }, ...sample(cand, 3).map(t => ({ t }))]);
  return { type: 'cloze', g, prompt: W.map((w, i) => i === k ? '＿＿＿＿' : w).join(' '), ask: 'ما الكلمة الناقصة؟', opts, ref: refOf(g), full: Q.ayas[g][2] };
}
const surahVerseKey = (c, v, words) => quizTextKey((v === 1 && c !== 1 && c !== 9 ? words.slice(BISM_TOKENS) : words).join(' '));
let surahByText;
function surahIndex() {
  if (surahByText) return surahByText;
  const full = new Map(), prompts = new Map();
  // 0 indique un texte commun à plusieurs sourates.
  const add = (index, key, chapter) => index.set(key, index.has(key) && index.get(key) !== chapter ? 0 : chapter);
  Q.ayas.forEach(([c, v], g) => {
    const words = wordsOf(g);
    add(full, surahVerseKey(c, v, words), c);
    add(prompts, quizTextKey(clip(words, 16)), c);
  });
  return surahByText = { full, prompts };
}
function qSurah(g) {
  const [c, v] = Q.ayas[g], W = wordsOf(g); if (W.length < 3) return null;
  const prompt = clip(W, 16), { full, prompts } = surahIndex();
  if (full.get(surahVerseKey(c, v, W)) === 0 || prompts.get(quizTextKey(prompt)) === 0) return null;
  const others = Q.chapters.map(x => x[0]).filter(x => x !== c);
  const opts = shuffle([{ t: 'سورة ' + CH[c].ar, ok: true }, ...sample(others, 3).map(x => ({ t: 'سورة ' + CH[x].ar }))]);
  return { type: 'surah', g, prompt, ask: 'من أي سورة هذه الآية؟', opts, ref: refOf(g), full: Q.ayas[g][2] };
}
let _mut = null;
const mutKey = (W, n) => W.slice(0, n).map(normAr).join(' ');
function mutIdx() {
  if (_mut) return _mut; _mut = {};
  for (let g = 0; g < Q.ayas.length; g++) { const W = wordsOf(g); if (W.length < 6) continue; (_mut[mutKey(W, 3)] = _mut[mutKey(W, 3)] || []).push(g); }
  return _mut;
}
function qMut(g) {
  const W = wordsOf(g); if (W.length < 6) return null;
  const sims = mutIdx()[mutKey(W, 3)] || [];
  if (sims.length < 3) return null;
  const same = chapterAyas(Q.ayas[g][0]).filter(k => wordsOf(k).length > 6);
  const opts = verseOptions(g, k => clip(wordsOf(k).slice(3), 7), sims, same, 3, 2);
  if (!opts) return null;
  return { type: 'mut', g, prompt: W.slice(0, 3).join(' ') + ' …', ask: `آية متشابهة: أكمل بما بعد البداية (${refOf(g)})`, opts, ref: refOf(g), full: Q.ayas[g][2] };
}
function qPrev(g) {
  const [c, v] = Q.ayas[g]; if (v <= 1) return null;
  const W = wordsOf(g); if (W.length < 3) return null;
  const prv = g - 1, same = chapterAyas(c).filter(k => k !== g && k !== prv);
  const lw = x => normAr(wordsOf(x).slice(-1)[0] || ''), sim = same.filter(k => lw(k) === lw(prv));
  const opts = verseOptions(prv, k => clip(wordsOf(k), 9), sim, same, 2);
  if (!opts) return null;
  return { type: 'prev', g, prompt: clip(W, 14, true), ask: `ما الآية السابقة؟ (${refOf(g)})`, opts, ref: refOf(prv), full: Q.ayas[prv][2] };
}
function qOrder(g) {
  const [c, v] = Q.ayas[g]; if (v + 2 > CH[c].n) return null;
  const ids = [g, g + 1, g + 2], tx = ids.map(x => clip(wordsOf(x), 6));
  if (new Set(tx.map(normAr)).size < 3) return null;
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const sh = shuffle([0, 1, 2]);  // ترتيب العرض
  const shown = sh.map((i, k) => `${'ABC'[k]}) ${tx[i]}`).join('\n');
  // نعيد تسمية الخيارات بحسب ترتيب العرض
  const pos = i => 'ABC'[sh.indexOf(i)];
  const opts2 = shuffle([{ t: [0, 1, 2].map(pos).join(' ثم '), ok: true }, ...sample(perms.slice(1), 3).map(p => ({ t: p.map(pos).join(' ثم ') }))]);
  return { type: 'order', g, prompt: shown, ask: 'رتّب هذه الآيات كما وردت في المصحف', opts: opts2, ref: refOf(g), full: ids.map(x => Q.ayas[x][2]).join(' ۝ ') };
}
function buildQuiz(scope, h, n) {
  const pool = shuffle(poolFor(scope, h)); if (pool.length < 3) return null;
  const qs = []; let tries = 0;
  while (qs.length < n && tries < n * 10) {
    const g = pool[tries % pool.length]; tries++; const r = Math.random();
    const q = (r < .15 ? qMut(g) : r < .25 ? qPrev(g) : r < .32 ? qOrder(g) : null) || (r < .4 ? qCloze(g) : r < .8 ? qNext(g) : qSurah(g)) || qCloze(g) || qNext(g) || qSurah(g);
    if (q) qs.push(q);
  }
  return qs.length ? qs : null;
}
let quiz = null;
const SCOPE_L = { gate: 'بوابة الحفظ', weak: 'مواضع ضعفي', due: 'مراجعات اليوم', all: 'كل ما حفظته', hizb: 'حزب محدد', pgtest: 'اختبار البرنامج' };
function finishQuiz() {
  const n = quiz.qs.length, ok = quiz.score;
  S.tests.push({ d: todayStr(), scope: quiz.scope, n, ok }); S.tests = S.tests.slice(-60);
  logOf(todayStr()).quiz = (logOf(todayStr()).quiz || 0) + 1;
  const by = {}; quiz.qs.forEach(q => { const i = bs(qStart, q.g); (by[i] = by[i] || [0, 0]); by[i][1]++; if (q.right) by[i][0]++; });
  Object.entries(by).forEach(([i, [a, b]]) => { if (b >= 2 && a / b >= 0.8) S.units[i].vdate = todayStr(); });
  quiz.done = true;
  if (quiz.scope === 'pgtest' && ok / n >= 0.7) S.prog.rv[todayStr()] = true;
  if (quiz.gate) {
    const g = quiz.gate, st = S.units[g.id], pass = ok / n >= 0.8; quiz.pass = pass;
    if (pass) { markLearned(st, todayStr()); G.credit(S.prog, g.id, todayStr()); const L = logOf(todayStr()); if (!L.new.includes(g.id)) L.new.push(g.id); commitErrors(g.id); }
    else { if (st.s === 'none') st.s = 'prog'; }
  }
  save();
}
let quizTimer = null;
function quizAnswer(k) {
  if (!quiz || quiz.done || quiz.ans !== undefined) return; clearTimeout(quizTimer);
  const q = quiz.qs[quiz.i]; quiz.ans = k; q.right = k >= 0 && !!q.opts[k].ok;
  if (q.right) { quiz.score++; noteOk(q.g); } else noteError(q.g);
  save(); $('#view').innerHTML = views.quiz();
}
function armQuiz() {
  clearTimeout(quizTimer);
  if (quiz && !quiz.done && quiz.ans === undefined) quizTimer = setTimeout(() => quizAnswer(-1), (S.settings.quizSec || 20) * 1000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) ghPull(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && quiz && !quiz.done && quiz.ans === undefined && location.hash === '#/quiz') quizAnswer(-1); });
views.tests = () => {
  const w = weakAyas().length, mem = S.units.filter(u => u.s === 'mem'), val = mem.filter(u => u.vdate).length;
  const last = S.tests.slice(-5).reverse();
  return `<div class="hero-title">الاختبارات</div><div class="sub">أسئلة اختيار من متعدد مولَّدة من محفوظك أنت: الكلمة الناقصة، الآية التالية، سورة الآية. كل خطأ يُسجَّل ويعود إليك في «مواضع التثبيت» وفي الجلسات.</div>
  <div class="kpis"><div class="kpi"><b>${val}/${mem.length}</b><span>أرباع محفوظة أُثبتت باختبار</span></div><div class="kpi"><b>${w}</b><span>آيات تحتاج تثبيتًا</span></div><div class="kpi"><b>${S.tests.length}</b><span>اختبارات منجزة</span></div></div>
  <label class="field"><span>في ماذا؟</span><select id="qz-scope"><option value="weak">مواضع ضعفي (${w})</option><option value="due">مراجعات اليوم</option><option value="all" selected>كل ما حفظته</option><option value="hizb">حزب محدد</option></select></label>
  <div class="two"><label class="field"><span>الحزب (إن اخترته)</span><input id="qz-hizb" type="number" min="1" max="60" value="9"></label><label class="field"><span>عدد الأسئلة</span><select id="qz-n"><option>10</option><option>20</option><option>30</option></select></label></div>
  <button class="btn pri block" data-act="quiz-start">ابدأ الاختبار</button>
  <h2>آخر النتائج</h2><div class="rows">${last.map(t => `<div class="row"><span class="main"><span class="t lat">${t.ok} / ${t.n} · ${Math.round(100 * t.ok / t.n)}%</span><span class="m">${fmtD(t.d)} · ${SCOPE_L[t.scope] || t.scope}</span></span><span class="pill ${t.ok / t.n >= .8 ? 'mem' : 'rel'}">${t.ok / t.n >= .8 ? 'مُثبَت' : 'يحتاج مراجعة'}</span></div>`).join('') || '<div class="empty">لا اختبارات بعد.</div>'}</div>`;
};
views.quiz = () => {
  if (!quiz) return '<div class="empty">لا اختبار جارٍ. <a href="#/tests">اختر اختبارًا</a></div>';
  if (quiz.done) {
    const n = quiz.qs.length, ok = quiz.score, pct = Math.round(100 * ok / n), wrong = quiz.qs.filter(q => !q.right), seen = new Set();
    if (quiz.gate) return `<div class="hero-title">${ok} / ${n}</div><div class="sub">${quiz.pass ? 'اجتزتَ بوابة الحفظ: سُجّل هذا المقطع محفوظًا، وأول مراجعة غدًا.' : 'لم تجتز البوابة (يلزم 80%). لم يُسجَّل حفظًا: بقي قيد الحفظ. ارجع إلى الجلسة وأعد التكرار ثم حاول مرة أخرى.'}</div>
    ${wrong.length ? '<h2>للمراجعة</h2>' : ''}${wrong.filter(q => !seen.has(q.g) && seen.add(q.g)).map(q => `<div class="mushaf ar" dir="rtl" style="font-size:${Math.max(22, S.settings.font - 6)}px;padding:10px 14px"><span class="surah" style="font-size:.7em">${refOf(q.g)}</span>${esc(Q.ayas[q.g][2])}</div>`).join('')}
    <div class="btns" style="margin-top:12px">${quiz.pass ? `<a class="btn pri" href="${nextAfter('q', 'new')}" style="text-decoration:none">التالي</a>` : `<a class="btn pri" href="#/s/q/${quiz.gate.id}/new" style="text-decoration:none">العودة إلى الجلسة</a>`}</div>`;
    return `<div class="hero-title">${ok} / ${n}</div><div class="sub">${pct >= 80 ? 'مُثبَت: أنت تتقن هذا المقطع.' : 'يحتاج مراجعة: اقرأ الآيات أدناه ثم أعد الاختبار.'}</div>
    <h2>${wrong.length ? 'للمراجعة' : 'لا أخطاء'}</h2>
    ${wrong.filter(q => !seen.has(q.g) && seen.add(q.g)).map(q => `<div class="mushaf ar" dir="rtl" style="font-size:${Math.max(22, S.settings.font - 6)}px;padding:10px 14px"><span class="surah" style="font-size:.7em">${refOf(q.g)}</span>${esc(Q.ayas[q.g][2])}</div>`).join('')}
    <div class="btns" style="margin-top:12px">${wrong.length ? '<button class="btn pri" data-act="quiz-start" data-scope="weak" data-n="10">أعد الاختبار في أخطائي</button>' : ''}<a class="btn" href="#/tests" style="text-decoration:none">رجوع</a></div>`;
  }
  const q = quiz.qs[quiz.i], ans = quiz.ans;
  return `<div class="sess-h"><a class="btn sm" href="#/tests">→</a><div class="tt"><b>السؤال ${quiz.i + 1} / ${quiz.qs.length}</b><span class="sub">${esc(SCOPE_L[quiz.scope])} · الصحيح: ${quiz.score}</span></div></div>
  <div class="bar"><i style="width:${100 * quiz.i / quiz.qs.length}%"></i></div>
  ${ans === undefined ? `<div class="tbar"><i style="animation-duration:${S.settings.quizSec || 20}s"></i></div>` : ''}
  <div class="sub" style="margin:10px 0 6px">${q.ask}</div>
  <div class="mushaf ar" dir="rtl" style="font-size:${S.settings.font}px;padding:12px 14px;white-space:pre-line">${esc(q.prompt)}</div>
  <div class="opts">${q.opts.map((o, k) => `<button class="opt ar${ans !== undefined ? (o.ok ? ' right' : k === ans ? ' wrong' : '') : ''}" data-act="quiz-pick" data-k="${k}" ${ans !== undefined ? 'disabled' : ''} style="font-size:${Math.max(20, S.settings.font - 6)}px">${esc(o.t)}</button>`).join('')}</div>
  ${ans !== undefined ? `<div class="note">${ans >= 0 && q.opts[ans].ok ? 'أحسنت، إجابة صحيحة.' : (ans < 0 ? 'انتهى الوقت أو غادرتَ الصفحة، وهذا يُحسب خطأ. الجواب: ' : 'الجواب: ') + esc(q.opts.find(o => o.ok).t)} · ${q.ref}<div class="ar" dir="rtl" style="margin-top:6px;font-size:${Math.max(20, S.settings.font - 6)}px;line-height:2">${esc(q.full)}</div></div><button class="btn pri block" data-act="quiz-next">${quiz.i + 1 >= quiz.qs.length ? 'عرض النتيجة' : 'السؤال التالي'}</button>` : ''}`;
};


/* ---------- ربط البرنامج بصفحة اليوم ---------- */
function dayKindMsg(P) {
  const pr = S.prog, t = P.t;
  if (t < pr.start) return `يبدأ البرنامج الرسمي يوم الأحد ${fmtD(pr.start, { day: 'numeric', month: 'long' })}. اليوم للتحضير أو للإضافي.`;
  const k = G.kind(t); return k === 'mem' ? 'أتممتَ ربعي اليوم. بارك الله فيك.' : k === 'rev' ? 'الجمعة: استدراك وتثبيت، لا حفظ جديد مقرَّر.' : 'السبت: تثبيت أو اختبار، لا حفظ جديد مقرَّر.';
}
function pgRevHtml(P, row, loc) {
  const rv = P.rv, t = P.t; if (!rv.t || rv.t === '—') return '';
  const head = `<div class="note">${esc(rv.t)}${rv.est ? ' <span class="sub">(تقدير حتى يصلني بقية الجدول)</span>' : ''}${S.prog.rv[t] ? ' ✓' : ''}</div>`;
  if (rv.test) return head + `<button class="btn pri block" data-act="pg-test">${S.prog.rv[t] ? 'أعد الاختبار' : 'ابدأ اختبار اليوم'} (${rv.u.length} ربعًا)</button>`;
  const rows = P.pgRev.slice(0, 8).map(i => row(i, 'q', 'rev', UI[i].label, 'مراجعة البرنامج · ' + loc(i), false)).join('');
  const more = P.pgRev.length > 8 ? `<div class="sub">و${P.pgRev.length - 8} أخرى تظهر بعد إتمام هذه.</div>` : '';
  return head + rows + more;
}
function extraHtml(P, row, loc) {
  const c = P.cp; if (c.remaining === 0) return '';
  const rows = P.extraList.map(i => row(i, 'q', 'new', UI[i].label, `${S.units[i].pri ? 'أولوية · ' : ''}إضافي · ${loc(i)} · ≈ ${fmt1(UI[i].pages)} ص`, false)).join('');
  return `<div class="sub" style="margin:8px 0">هذا الأسبوع: ${c.extraThisWeek} إضافي</div>
  <div class="rows">${rows || '<div class="empty">لا إضافي مقترح اليوم بحسب حاجتك.</div>'}</div>
  <button class="btn block" data-act="pg-free">لديّ وقت فراغ</button>`;
}

/* ---------- الصحة والرياضة ---------- */
const ACT = [[1.2, 'خامل (عمل مكتبي بلا رياضة)'], [1.375, 'خفيف (1–3 حصص أسبوعيًا)'], [1.55, 'متوسط (3–5 حصص)'], [1.725, 'نشيط جدًا']];
function nutrition(h) {
  const w = +h.w, ht = +h.h, a = +h.age; if (!(w > 0 && ht > 0 && a > 0)) return null;
  const bmr = 10 * w + 6.25 * ht - 5 * a + (h.sex === 'f' ? -161 : 5), tdee = bmr * (+h.act || 1.375);
  const pace = Math.min(1, Math.max(0, +h.pace || 0.5)); let def = Math.min(pace * 7700 / 7, tdee * 0.25);
  const kcal = Math.round(Math.max(h.sex === 'f' ? 1400 : 1600, tdee - def) / 10) * 10, ref = (+h.gw > 0 && +h.gw < w) ? +h.gw : w;
  const protein = Math.round(1.8 * ref), fat = Math.round(kcal * 0.27 / 9), carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const weeks = (+h.gw > 0 && w > +h.gw && pace > 0) ? Math.ceil((w - +h.gw) / pace) : null;
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, fat, carbs, water: (w * 0.035).toFixed(1), weeks, deficit: Math.round(tdee - kcal) };
}
function weightChart(ws0) {
  const ws = (ws0 || []).slice().sort((a, b) => a.d < b.d ? -1 : 1);
  if (ws.length < 2) return '<div class="empty">سجّل وزنك مرتين على الأقل لتظهر المنحنى.</div>';
  const a = ws.slice(-60), W = 340, H = 150, L = 34, R = 10, T = 14, B = 22, gw = +(S.health && S.health.gw) || 0;
  const vals = a.map(x => x.w).concat(gw ? [gw] : []), mn = Math.floor(Math.min(...vals) - 1), mx = Math.ceil(Math.max(...vals) + 1);
  const t0 = parseD(a[0].d).getTime(), t1 = parseD(a[a.length - 1].d).getTime(), span = Math.max(1, t1 - t0);
  const X = d => L + (parseD(d).getTime() - t0) / span * (W - L - R), Y = w => T + (1 - (w - mn) / (mx - mn)) * (H - T - B);
  const pts = a.map(x => `${X(x.d).toFixed(1)},${Y(x.w).toFixed(1)}`).join(' ');
  const ticks = [mx, (mx + mn) / 2, mn].map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line,#334)" stroke-width=".6"/><text x="${L - 4}" y="${(Y(v) + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="var(--mut,#99a)">${Math.round(v)}</text>`).join('');
  const goal = gw ? `<line x1="${L}" x2="${W - R}" y1="${Y(gw).toFixed(1)}" y2="${Y(gw).toFixed(1)}" stroke="var(--mem,#4c8)" stroke-dasharray="4 3"/><text x="${W - R}" y="${(Y(gw) - 3).toFixed(1)}" font-size="9" text-anchor="end" fill="var(--mem,#4c8)">الهدف ${gw}</text>` : '';
  const dots = a.map(x => `<circle cx="${X(x.d).toFixed(1)}" cy="${Y(x.w).toFixed(1)}" r="2.6" fill="var(--accent)"/>`).join('');
  const f = d => d.slice(5).replace('-', '/');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="منحنى الوزن عبر الزمن">${ticks}${goal}<polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>${dots}<text x="${L}" y="${H - 6}" font-size="9" fill="var(--mut,#99a)">${f(a[0].d)}</text><text x="${W - R}" y="${H - 6}" font-size="9" text-anchor="end" fill="var(--mut,#99a)">${f(a[a.length - 1].d)}</text></svg><div class="sub" style="display:flex;justify-content:space-between"><span>${a[0].w} كغ</span><span>${a[a.length - 1].w} كغ</span></div>`;
}
function bmiBlock(h) {
  const w = +h.w, ht = +h.h / 100; if (!(w > 0 && ht > 0)) return '';
  const bmi = w / (ht * ht), ws = (h.weights || []).slice().sort((a, b) => a.d < b.d ? -1 : 1), lost = ws.length > 1 ? ws[0].w - w : 0, ideal = Math.round(25 * ht * ht);
  return `<div class="kpis"><div class="kpi"><b>${bmi.toFixed(1)}</b><span>مؤشر كتلة الجسم</span></div><div class="kpi"><b>${lost > 0 ? '−' + lost.toFixed(1) : '0'} كغ</b><span>منذ أول تسجيل</span></div><div class="kpi"><b>${ideal} كغ</b><span>وزن مؤشر 25</span></div></div>`;
}
views.health = () => {
  const h = S.health, n = nutrition(h);
  return `<div class="hero-title">الصحة والرياضة</div><div class="sub">حساب تقديري عام للسعرات والبروتين. ليس بديلًا عن طبيب أو مختص تغذية، خصوصًا إن كانت عندك أمراض.</div>
  <div class="two"><label class="field"><span>الجنس</span><select id="hl-sex"><option value="m" ${h.sex !== 'f' ? 'selected' : ''}>ذكر</option><option value="f" ${h.sex === 'f' ? 'selected' : ''}>أنثى</option></select></label><label class="field"><span>العمر</span><input type="number" id="hl-age" value="${h.age}" min="14" max="90"></label></div>
  <div class="two"><label class="field"><span>الطول (سم)</span><input type="number" id="hl-h" value="${h.h}" min="120" max="230"></label><label class="field"><span>الوزن الحالي (كغ)</span><input type="number" id="hl-w" value="${h.w}" step="0.1"></label></div>
  <div class="two"><label class="field"><span>الوزن المستهدف (كغ)</span><input type="number" id="hl-gw" value="${h.gw}" step="0.1"></label><label class="field"><span>النزول أسبوعيًا (كغ)</span><select id="hl-pace">${[0.25, 0.5, 0.75, 1].map(p => `<option ${+h.pace === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label></div>
  <label class="field"><span>مستوى النشاط</span><select id="hl-act">${ACT.map(([v, l]) => `<option value="${v}" ${+h.act === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  ${bmiBlock(h)}
  ${n ? `<h2>هدفك اليومي</h2><div class="kpis"><div class="kpi"><b>${n.kcal}</b><span>سعرة حرارية</span></div><div class="kpi"><b>${n.protein} غ</b><span>بروتين</span></div><div class="kpi"><b>${n.water} ل</b><span>ماء</span></div></div>
  <p class="sub">كربوهيدرات ≈ ${n.carbs} غ · دهون ≈ ${n.fat} غ · حرق الراحة ${n.bmr} · الحرق الكلي ${n.tdee} · العجز ${n.deficit} سعرة يوميًا${n.weeks ? ' · الوصول للهدف بعد ≈ ' + n.weeks + ' أسبوعًا' : ''}. 8–10 آلاف خطوة يوميًا.</p>` : '<div class="note">املأ العمر والطول والوزن لتظهر أهدافك.</div>'}
  <h2>الوزن</h2>
  <div class="two"><label class="field"><span>وزن اليوم (كغ)</span><input type="number" id="hl-newW" step="0.1"></label><div style="display:flex;align-items:end;margin:12px 0"><button class="btn pri block" data-act="hl-weight">تسجيل</button></div></div>
  ${weightChart(h.weights)}
  <h2>الرياضة</h2>
  <a class="row" href="#/gym" style="text-decoration:none;color:inherit"><span class="main"><span class="t">التمارين: جلسة موجَّهة بالأوزان والتدرّج</span><span class="m">روتين أسبوعي، مؤقّت راحة، أرقام قياسية</span></span><span class="go">فتح ‹</span></a>`;
};

/* ---------- وضع التركيز ---------- */
const foc = { on: false, end: 0, dur: 0, h: null, lock: null };
function focusRender() {
  let el = document.getElementById('focus');
  if (!foc.on) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'focus'; document.body.appendChild(el); }
  const left = Math.max(0, Math.round((foc.end - Date.now()) / 1000)), m = Math.floor(left / 60), s = left % 60;
  el.innerHTML = `<div class="fbox"><div class="sub">وضع التركيز</div><div class="ftime">${pad(m)}:${pad(s)}</div><p>فعّل «وضع الطيران» الآن. مساري يعمل دون اتصال.</p><button class="btn warn" data-act="focus-stop">إنهاء مبكر</button></div>`;
  if (left <= 0) focusDone(true);
}
function focusStart(min) { foc.on = true; foc.dur = min; foc.end = Date.now() + min * 60000; clearInterval(foc.h); foc.h = setInterval(focusRender, 1000); try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => { foc.lock = l; }).catch(() => { }); } catch (e) { } focusRender(); }
function focusDone(full) {
  clearInterval(foc.h); const mins = full ? foc.dur : Math.floor((Date.now() - (foc.end - foc.dur * 60000)) / 60000);
  foc.on = false; try { foc.lock && foc.lock.release(); } catch (e) { } if (mins > 0) { S.focus[todayStr()] = (S.focus[todayStr()] || 0) + mins; save(); }
  focusRender(); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { } toast(full ? 'أحسنت! أتممتَ جلسة التركيز' : 'سُجّلت ' + mins + ' دقيقة'); if (location.hash === '#/focus') route();
}
views.focus = () => {
  const today = S.focus[todayStr()] || 0, week = Array.from({ length: 7 }, (_, k) => S.focus[addDays(todayStr(), -k)] || 0).reduce((a, b) => a + b, 0);
  return `<div class="hero-title">وضع التركيز</div><div class="sub">جلسة بلا تشتيت: شاشة واحدة ومؤقّت. فعّل وضع الطيران وسيبقى مساري يعمل دون إنترنت.</div>
  <div class="kpis"><div class="kpi"><b>${today}</b><span>دقيقة اليوم</span></div><div class="kpi"><b>${week}</b><span>دقيقة هذا الأسبوع</span></div></div>
  <h2>ابدأ جلسة</h2><div class="btns">${[25, 45, 60, 90].map(m => `<button class="btn pri" data-act="focus-start" data-m="${m}">${m} دقيقة</button>`).join('')}</div>
  <p class="sub" style="margin-top:12px">ملاحظة صريحة: لا يستطيع موقع ويب قفل تطبيقات هاتفك ولا منع حذفه. للقفل الحقيقي انظر «الهاتف والحجب» في صفحة «أنا».</p>`;
};

/* ---------- المزيد ---------- */
views.more = () => {
  const G2 = [
    ['العبادة', [['salat', '🕌', 'الصلاة والأذكار', 'المواقيت والأذان والسنن وأذكار الصباح والمساء والقبلة']]],
    ['التنظيم', [['tasks', '✓', 'المهام', 'اليوم والقادمة والمشاريع، بإدخال سريع'], ['tgbot', '✉', 'مساعد تيليغرام', 'ملخّص ما فاتك وردود تلقائية «اتصل بي» (إعدادات)'], ['fin', '€', 'المال والزكاة', 'الميزانية والمصاريف والأهداف والديون وحاسبة الزكاة']]],
    ['العادات والجسم', [['reco', '♡', 'التعافي', 'عدّاد، تسجيل يومي، وزر الرغبة'], ['gym', '🏋', 'التمارين', 'روتين وجلسة موجَّهة وأرقام قياسية'], ['health', '♥', 'الصحة والتغذية', 'السعرات والبروتين والوزن'], ['focus', '◔', 'وضع التركيز', 'جلسات بلا تشتيت']]],
    ['التعلّم', [['mushaf', '📖', 'المصحف', 'قراءة حرّة بالصفحات، بحث بالكلمة أو بصوتك، وعدّاد ما قرأتَ'], ['tests', '✓', 'الاختبارات', 'QCM من محفوظك'], ['stats', '↗', 'التقدّم', 'الإحصاءات والتوقعات'], ['study', '📚', 'الدروس', 'ملخص وأسئلة من درسك، مراجعة بالتباعد'], ['career', '💼', 'المهنة والتقنية', 'نشرة أسبوعية وأدوات المحلل والذكاء الاصطناعي'], ['faidas', '✎', 'دفتر الفوائد', 'سجّل وصنّف واطبع']]],
    ['النظام', [['pin', '🔐', 'رمز الدخول', 'قفل مساري برمز سري على هذا الجهاز'], ['phone', '📱', 'الهاتف والحجب', 'القواعد والشريك والأذونات والتذكيرات'], ['code', '🔑', 'رمز اليوم', 'يُفتح بعد إنهاء الحفظ والاختبار'], ['ideas', '💡', 'صندوق الأفكار', 'اكتب فكرتك قبل أن تنساها + سجلّ التشخيص'], ['guide', '؟', 'الدليل', 'ما في مساري وما سيأتي'], ['settings', '⚙', 'الإعدادات', 'التواريخ والألوان والمزامنة']]],
  ];
  return `<div class="hero-title">أنا</div>` + G2.map(([h, items]) => `<h2>${h}</h2><div class="tiles">${items.map(([k, g, t, m]) => `<a class="tile t-${k}" href="#/${k}"><span class="tic">${window.ic ? ic(k, 22) : g}</span><b>${t}</b><span class="m">${m}</span></a>`).join('')}</div>`).join('');
};
views.lock = () => `<div class="hero-title">قفل الهاتف حتى تُنهي الحفظ</div>
  <div class="note">الحقيقة التقنية: مساري موقع/تطبيق ويب، والمتصفح لا يسمح له بقفل تطبيقات أخرى ولا بمنع حذفه. هذا مقصود لحمايتك من التطبيقات الخبيثة.</div>
  <h2>ما يمكن فعله فعلًا</h2>
  <div class="rows">
  <div class="row"><span class="main"><span class="t lat" style="font-size:16px">أندرويد: تطبيق أصلي صغير (APK)</span><span class="m">خدمة إمكانية الوصول تمنع فتح التطبيقات المحددة حتى يفتح مساري «رمز اليوم» بعد إنهاء الحفظ والاختبار. مجاني بلا متجر، وأبنيه لك. الحذف يُصعَّب بمسؤول الجهاز لكن يمكنك إلغاؤه، فالمنع المطلق غير ممكن بلا إعادة ضبط الهاتف.</span></span></div>
  <div class="row"><span class="main"><span class="t lat" style="font-size:16px">آيفون: «مدة استخدام الشاشة» + رمز عند شخص تثق به</span><span class="m">تحدّد التطبيقات المقفلة، ويحتفظ زوج/صديق برمز المنع. بناء تطبيق قفل أصلي يحتاج حساب مطوّر مدفوعًا، وقد استبعدناه لأنك تريد حلولًا مجانية.</span></span></div>
  <div class="row"><span class="main"><span class="t lat" style="font-size:16px">الحل الأقوى: طرف ثالث يحمل المفتاح</span><span class="m">رمز القفل (Family Link أو مدة الشاشة) عند شخص لا يعطيك إياه إلا بعد أن يرى في مساري أنك أنهيت اليوم. أرسل له تقريرك اليومي تلقائيًا.</span></span></div>
  </div><p class="sub">أخبرني نوع هاتفك وسأبني الخيار المناسب.</p>`;

/* ---------- المكتبة (حزم كتب جاهزة) ---------- */
const LESSONS = [['bayquniyya', 'البيقونية تفاعليًّا', 'شرح المنظومة بيتًا بيتًا، مختبر الإسناد، خريطة الأقسام، اختبار'], ['btl1', 'BTL1 · مختبرات متحركة', 'OSI وTCP وNmap والبريد وSPF/DKIM/DMARC وCTI وسجلات ويندوز']];
views.lesson = () => { const id = location.hash.split('/')[2], L = LESSONS.find(x => x[0] === id); if (!L) return views.library(); return `<div class="sess-h"><a class="btn sm iconbtn" href="#/library" aria-label="رجوع">${ic('back', 20)}</a><div class="tt"><b>${L[1]}</b><span class="sub">${L[2]}</span></div></div><iframe class="lessonframe" src="lessons/${id}.html" title="${L[1]}" loading="lazy"></iframe>`; };
views.library = () => `<div class="hero-title">العلم</div><div class="sub">دروس تفاعلية، كتبك ومتونك، وحزم المراجعة.</div><h2>دروس تفاعلية</h2><div class="tiles">${LESSONS.map(([k, t, m]) => `<a class="tile" href="#/lesson/${k}"><span class="tic">${window.ic ? ic('lesson') : '▶'}</span><b>${t}</b><span class="m">${m}</span></a>`).join('')}</div>` + views.books() + `<h2>مكتبة مساري</h2><div id="packs" class="rows"><div class="empty">جارٍ التحميل…</div></div>`;
async function loadPacks() {
  const box = document.getElementById('packs'); if (!box) return;
  try {
    const r = await fetch('library/index.json', { cache: 'no-cache' }); if (!r.ok) throw 0; const idx = await r.json();
    box.innerHTML = idx.map(p => { const has = S.books.some(b => b.src === p.id); return `<div class="row"><span class="main"><span class="t lat" style="font-size:17px">${esc(p.title)}</span><span class="m">${esc(p.author)} · ${p.parts} جزءًا · المصدر: ${esc(p.source)}</span>${p.note ? `<span class="m" style="color:var(--rel)">${esc(p.note)}</span>` : ''}</span><button class="btn sm ${has ? '' : 'pri'}" data-act="pack-add" data-id="${p.id}" data-file="${p.file}" ${has ? 'disabled' : ''}>${has ? 'مضاف' : 'أضِف'}</button></div>`; }).join('') || '<div class="empty">لا حزم بعد.</div>';
  } catch (e) { box.innerHTML = '<div class="empty">المكتبة تحتاج اتصالًا بالإنترنت (لا تعمل من ملف محلي).</div>'; }
}
async function packAdd(id, file) {
  try {
    const p = await (await fetch('library/' + file, { cache: 'no-cache' })).json();
    S.books.push({ id: 'p_' + id, src: id, title: p.title, kind: p.kind, end: addMonths(todayStr(), 1), portions: p.portions.map(lines => ({ lines, ...blank() })) });
    save(); toast('أُضيف إلى برنامجك (ينتهي بعد شهر، عدّله من الكتاب)'); route();
  } catch (e) { toast('تعذّر تحميل الكتاب'); }
}

/* ---------- رمز اليوم (قفل الهاتف) ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function randB32(n = 20) { const a = crypto.getRandomValues(new Uint8Array(n)); let bits = '', o = ''; a.forEach(x => bits += x.toString(2).padStart(8, '0')); for (let i = 0; i + 5 <= bits.length; i += 5) o += B32[parseInt(bits.slice(i, i + 5), 2)]; return o; }
function b32dec(s) { let bits = ''; for (const c of s.replace(/[=\s]/g, '').toUpperCase()) { const v = B32.indexOf(c); if (v >= 0) bits += v.toString(2).padStart(5, '0'); } const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return new Uint8Array(out); }
async function hmac(alg, key, msg) { const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: alg }, false, ['sign']); return new Uint8Array(await crypto.subtle.sign('HMAC', k, msg)); }
async function dailyCode() { const sig = await hmac('SHA-256', b32dec(S.lock.secret), new TextEncoder().encode('masari:' + todayStr())); return String(((sig[0] & 0x7f) << 24 | sig[1] << 16 | sig[2] << 8 | sig[3]) % 1000000).padStart(6, '0'); }
function dayState() { const P = plan(), L = P.L; return { P, left: P.newList.length + P.pgRev.length + P.revList.length + P.bnew.length + P.brev.length + ((P.rv.test && !S.prog.rv[P.t]) ? 1 : 0), quizzes: L.quiz || 0, done: L.new.length + L.rev.length + L.bnew.length + L.brev.length }; }
function reportText() {
  const st = dayState(), P = st.P, t = todayStr(), last = S.tests.filter(x => x.d === t).slice(-1)[0];
  return `تقرير مساري ${t}\nحفظ جديد منجز: ${P.L.new.length} من ${P.quota}\nمراجعات منجزة: ${P.L.rev.length}\nمتبقٍ من مهام اليوم: ${st.left}\nاختبارات اليوم: ${st.quizzes}${last ? ' (آخرها ' + last.ok + '/' + last.n + ')' : ''}\nتركيز: ${S.focus[t] || 0} دقيقة\n${st.left === 0 && st.quizzes >= 1 ? '✅ أنهيتُ مهام اليوم' : '⏳ لم أنهِ مهام اليوم بعد'}`;
}
views.pin = () => { const c = window.PIN && PIN.get();
  return `<div class="sess-h"><a class="btn sm iconbtn" href="#/more" aria-label="رجوع">${ic('back', 20)}</a><div class="tt"><b style="font-size:20px">رمز الدخول</b><span class="sub">${c ? 'مفعّل على هذا الجهاز' : 'غير مفعّل'}</span></div></div>
  <div class="note">من يفتح رابط مساري على جهاز آخر يرى تطبيقًا فارغًا: بياناتك محفوظة في هذا الجهاز وفي مستودعك الخاص فقط. هذا الرمز يحميها ممن يمسك جهازك (الهاتف أو الحاسوب).</div>
  ${c ? `<label class="field"><span>يُقفل تلقائيًا بعد مغادرة التطبيق بـ</span><select id="pin-auto">${[[0, 'فورًا'], [1, 'دقيقة'], [5, '5 دقائق'], [15, '15 دقيقة'], [60, 'ساعة']].map(([v, l]) => `<option value="${v}"${(c.auto || 0) === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
  <div class="btns"><button class="btn pri" data-act="pin-lock">اقفل الآن</button><button class="btn" data-act="pin-change">تغيير الرمز</button><button class="btn warn" data-act="pin-off">إلغاء الرمز</button></div>` :
  `<label class="field"><span>رمز جديد (4 إلى 8 أرقام)</span><input type="password" inputmode="numeric" pattern="[0-9]*" id="pin-1" autocomplete="new-password" dir="ltr"></label>
  <label class="field"><span>أعد كتابته</span><input type="password" inputmode="numeric" pattern="[0-9]*" id="pin-2" autocomplete="new-password" dir="ltr"></label>
  <button class="btn pri" data-act="pin-set">تفعيل الرمز</button>`}
  <p class="sub" style="margin-top:14px">إن نسيت الرمز فلا يمكن استرجاعه: الحل الوحيد مسح بيانات هذا الجهاز ثم استرجاعها من GitHub. فعّل المزامنة قبل ذلك.</p>`; };
views.code = () => `<div class="hero-title">رمز اليوم</div><div id="codebox"><div class="empty">جارٍ التحقق…</div></div>`;
async function fillCode() {
  const box = document.getElementById('codebox'); if (!box) return;
  const st = dayState(), ok = st.left === 0 && st.quizzes >= 1;
  let code = '——';
  if (ok) { try { code = await dailyCode(); } catch (e) { code = 'يتطلب اتصالًا آمنًا (https)'; } }
  const partner = S.lock.mode === 'partner';
  box.innerHTML = `<div class="kpis"><div class="kpi"><b>${st.left}</b><span>مهام متبقية</span></div><div class="kpi"><b>${st.quizzes}</b><span>اختبارات اليوم</span></div><div class="kpi"><b>${ok ? '✓' : '✗'}</b><span>شرط الرمز</span></div></div>
  <div class="note">${ok ? 'أنهيتَ اليوم. ' : 'الشرط: إنهاء كل مهام اليوم واجتياز اختبار واحد على الأقل. '}${partner ? 'في وضع الشريك لا تظهر لك الشيفرة: أرسل التقرير إلى شريكك، وهو يعطيك الرمز من تطبيق المصادقة عنده.' : 'في الوضع الذاتي يظهر الرمز بعد إنهاء اليوم.'}</div>
  ${!partner ? `<div class="codebig" dir="ltr">${code}</div>` : ''}
  <div class="btns"><button class="btn pri" data-act="report-share">إرسال تقرير اليوم إلى الشريك</button></div>
  <label class="field"><span>الوضع</span><select id="lk-mode"><option value="self" ${!partner ? 'selected' : ''}>ذاتي (يظهر الرمز بعد إنهاء اليوم)</option><option value="partner" ${partner ? 'selected' : ''}>شريك (الرمز عند شخص آخر)</option></select></label>
  ${!partner ? `<label class="field"><span>المفتاح السري (انسخه إلى تطبيق القفل في أندرويد)</span><input type="text" dir="ltr" id="lk-secret" value="${esc(S.lock.secret)}" readonly></label>` : ''}
  <p class="sub">ملاحظة: الوضع الذاتي حاجز نفسي لا حماية مطلقة. الحماية القوية هي وضع الشريك.</p>`;
}

/* ---------- دفتر الفوائد ---------- */
const faGroups = () => { const g = {}; S.fcats.forEach(c => g[c] = []); S.faidas.forEach(f => { (g[f.cat] = g[f.cat] || []).push(f); }); return g; };
views.faidas = () => {
  const g = faGroups(), books = [...new Set(S.faidas.map(f => f.book).filter(Boolean))];
  return `<div class="hero-title">دفتر الفوائد</div><div class="sub">سجّل الفائدة مع الكتاب والصفحة وصنّفها، ثم اطبع الدفتر كاملًا. يمكنك أيضًا إرسال صور الصفحات إليّ في المحادثة فأكتبها لك بدقة وأعيد لك ملفًا تستورده هنا.</div>
  <div class="kpis"><div class="kpi"><b>${S.faidas.length}</b><span>فائدة</span></div><div class="kpi"><b>${books.length}</b><span>كتاب</span></div><div class="kpi"><b>${Object.values(g).filter(a => a.length).length}</b><span>تصنيف</span></div></div>
  <div class="btns" style="margin:12px 0"><button class="btn pri" data-act="fa-new">+ فائدة جديدة</button><a class="btn" href="#/print" style="text-decoration:none">طباعة الدفتر</a><button class="btn" data-act="fa-export">تصدير</button><label class="btn" style="display:inline-flex;align-items:center">استيراد<input type="file" id="fa-imp" accept="application/json" hidden></label></div>
  ${Object.entries(g).filter(([, a]) => a.length).map(([c, a]) => `<h2>${esc(c)} <span class="count">· ${a.length}</span></h2><div class="rows">${a.map(f => `<button class="row" data-act="fa-edit" data-id="${f.id}"><span class="main"><span class="t ar" dir="rtl" style="font-size:19px;line-height:2">${esc(f.text)}</span><span class="m">${esc(f.book || 'بلا كتاب')}${f.vol ? ' · ج' + esc(f.vol) : ''}${f.page ? ' · ص' + esc(f.page) : ''}</span></span></button>`).join('')}</div>`).join('') || '<div class="empty">لا فوائد بعد. ابدأ بـ «فائدة جديدة».</div>'}`;
};
function faSheet(f) {
  f = f || { text: '', book: '', vol: '', page: '', cat: S.fcats[S.fcats.length - 1] };
  const books = [...new Set(S.faidas.map(x => x.book).filter(Boolean))];
  openSheet(`<h3>${f.id ? 'تعديل الفائدة' : 'فائدة جديدة'}</h3>
  <label class="field"><span>نص الفائدة</span><textarea id="fa-text" dir="rtl" class="ar" style="font-size:20px;line-height:2">${esc(f.text)}</textarea></label>
  <div class="btns" style="margin-bottom:8px"><label class="btn sm" style="display:inline-flex;align-items:center">📷 تصوير صفحة<input type="file" id="fa-img" accept="image/*" capture="environment" hidden></label><label class="btn sm" style="display:inline-flex;align-items:center">🖼 من المعرض<input type="file" id="fa-img2" accept="image/*" hidden></label><button class="btn sm" data-act="fa-read">🔊 قراءة النص</button></div><img id="fa-prev" alt="" style="display:none;max-width:100%;max-height:200px;border-radius:8px;margin:6px 0"><div class="sub" id="fa-ocr-st"></div>
  <label class="field"><span>الكتاب</span><input type="text" id="fa-book" list="fa-books" value="${esc(f.book)}"><datalist id="fa-books">${books.map(b => `<option value="${esc(b)}">`).join('')}</datalist></label>
  <div class="two"><label class="field"><span>الجزء</span><input type="text" id="fa-vol" value="${esc(f.vol || '')}"></label><label class="field"><span>الصفحة</span><input type="text" id="fa-page" value="${esc(f.page || '')}"></label></div>
  <label class="field"><span>التصنيف</span><select id="fa-cat">${S.fcats.map(c => `<option ${c === f.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
  <div class="btns"><button class="btn pri" data-act="fa-save" data-id="${f.id || ''}">حفظ</button><button class="btn" data-act="fa-cat">+ تصنيف جديد</button>${f.id ? `<button class="btn warn" data-act="fa-del" data-id="${f.id}">حذف</button>` : ''}<button class="btn" data-act="close">إلغاء</button></div>`);
}
function loadScript(u) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = u; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
async function prepImage(file) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
  const prev = $('#fa-prev'); if (prev) { prev.src = url; prev.style.display = 'block'; }
  const k = Math.min(2.5, Math.max(0.5, 2000 / Math.max(img.width, img.height)));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data, hist = new Array(256).fill(0);
  for (let i = 0; i < a.length; i += 4) { const g = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) | 0; a[i] = a[i + 1] = a[i + 2] = g; hist[g]++; }
  const tot = c.width * c.height; let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > tot * 0.02) { lo = v; break; } }
  acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > tot * 0.2) { hi = v; break; } }
  const sc = 255 / Math.max(1, hi - lo);
  for (let i = 0; i < a.length; i += 4) { const g = Math.max(0, Math.min(255, ((a[i] - lo) * sc) | 0)); a[i] = a[i + 1] = a[i + 2] = g; }
  x.putImageData(d, 0, 0); return c;
}
async function ocrFile(file) {
  const st = $('#fa-ocr-st'); try {
    st.textContent = 'جارٍ تحميل محرّك القراءة (أول مرة فقط)…'; if (!window.Tesseract) await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
    st.textContent = 'جارٍ تحسين الصورة…'; const cv = await prepImage(file);
    st.textContent = 'جارٍ قراءة الصورة…';
    const r = await Tesseract.recognize(cv, 'ara', { logger: m => { if (m.status === 'recognizing text') st.textContent = 'جارٍ القراءة… ' + Math.round(m.progress * 100) + '%'; } });
    const txt = r.data.text.replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
    $('#fa-text').value = txt; st.textContent = txt ? 'تمّت القراءة. قارن النص بالصورة وصحّحه قبل الحفظ: التشكيل والخطوط الصغيرة أضعف ما يقرؤه المحرّك.' : 'لم أستخرج نصًّا. صوّر الصفحة قريبة وبإضاءة جيدة، دون ظل.';
  } catch (e) { st.textContent = 'تعذّرت القراءة الآلية (تحتاج إنترنت). أرسل الصورة إليّ في المحادثة لأكتبها لك بدقة.'; }
}
function readAloud() {
  const t = ($('#fa-text') || {}).value || '';
  if (!('speechSynthesis' in window)) { toast('القراءة الصوتية غير مدعومة في هذا المتصفح'); return; }
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
  if (!t.trim()) { toast('لا نص للقراءة'); return; }
  const u = new SpeechSynthesisUtterance(t); u.lang = 'ar-SA'; u.rate = 0.85;
  const v = speechSynthesis.getVoices().find(x => /^ar/i.test(x.lang)); if (v) u.voice = v; else toast('لا يوجد صوت عربي مثبّت على هذا الجهاز');
  speechSynthesis.speak(u);
}
views.print = () => {
  const g = faGroups(); let n = 0;
  return `<div class="noprint btns" style="margin:10px 0"><button class="btn pri" data-act="print">🖨 طباعة / حفظ PDF</button><a class="btn" href="#/faidas" style="text-decoration:none">رجوع</a></div>
  <div class="printdoc" dir="rtl"><h1 class="ptitle">دفتر الفوائد</h1><div class="psub">${fmtD(todayStr(), { day: 'numeric', month: 'long', year: 'numeric' })} · ${S.faidas.length} فائدة</div>
  ${Object.entries(g).filter(([, a]) => a.length).map(([c, a]) => `<h2 class="pcat">${esc(c)}</h2>${a.map(f => `<div class="faida"><span class="fnum">${++n}</span><div class="ftxt">${esc(f.text).replace(/\n/g, '<br>')}</div><div class="fsrc">${esc(f.book || '')}${f.vol ? '، ج' + esc(f.vol) : ''}${f.page ? '، ص' + esc(f.page) : ''}</div></div>`).join('')}`).join('') || '<p>لا فوائد.</p>'}</div>`;
};


/* ---------- البرنامج الرسمي والإضافي ---------- */
let pgWeek = 0;
const DAYN = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
function pgBar(c) {
  const o = c.official / 240 * 100, e = c.extra / 240 * 100;
  return `<div class="pbar" role="img" aria-label="التقدم ${c.total} من 240"><i class="po" style="width:${o}%"></i><i class="pe" style="width:${e}%"></i></div><div class="legend"><span class="mem">الرسمي ${c.official}</span><span class="rel">الإضافي ${c.extra}</span><span>المتبقي ${c.remaining}</span></div>`;
}
function pgSummaryHtml(c) {
  const end = G.freeTimeText(c);
  return c.feasible || c.needExtra === 0 ? `<div class="note">${end}</div>` : ''; // بلا إنذار حين يتجاوز البرنامج الموعد
}
views.prog = () => {
  const P = S.prog, t = todayStr(), c = G.calc(P, t);
  const ws = G.add(G.weekStart(t), pgWeek * 7), sm = G.weekSummary(P, ws, t);
  const days = Array.from({ length: 7 }, (_, i) => G.add(ws, i));
  const uchk = (i, on) => `<label class="pchk"><input type="checkbox" data-pgu="${i}" ${on ? 'checked' : ''}><span>${UI[i].label.length > 26 ? 'الربع ' + (i + 1) : UI[i].label}</span></label>`;
  const rowOf = d => {
    const k = G.kind(d), r = G.reviewOf(P, d), us = G.unitsOfDay(P, d);
    let body;
    if (d < P.start) body = '<span class="m">قبل بداية البرنامج</span>';
    else if (k === 'mem') body = us.map(i => uchk(i, !!P.done[i])).join('') + (r.t && r.t !== '—' ? `<span class="m" style="flex-basis:100%">المراجعة: ${esc(r.t)}</span>` : '');
    else body = `<label class="pchk"><input type="checkbox" data-pgrv="${d}" ${P.rv[d] ? 'checked' : ''}><span>${esc(r.t)}</span></label>`;
    return `<div class="row prow${d === t ? ' today' : ''}"><span class="main"><span class="t">${DAYN[G.dow(d)]} <span class="m">${fmtD(d)}</span></span><span class="pchks">${body}</span></span></div>`;
  };
  const wk = G.weeks(P, t, 10), mx = Math.max(10, ...wk.map(w => w.off + w.extra));
  const chart = wk.length ? `<div class="pchart">${wk.slice().reverse().map(w => `<div class="pcol" title="${fmtD(w.ws)}"><span class="pc-e" style="height:${w.extra / mx * 100}%"></span><span class="pc-o" style="height:${w.off / mx * 100}%"></span><em>${w.off + w.extra}</em></div>`).join('')}</div><div class="sub">كل عمود أسبوع: الأخضر رسمي والذهبي إضافي.</div>` : '';
  const miss = G.missedUnits(P, t);
  const extras = P.extra.slice().sort((a, b) => a.d < b.d ? 1 : -1);
  return `<div class="hero-title">الخطة</div>
  <div class="sub">عدّادان مستقلان: الرسمي (الربعان المقرران من الأحد إلى الخميس بحسب جدولك، والجمعة للاستدراك، والسبت للتثبيت أو الاختبار) والإضافي خارج البرنامج. محفوظاتك قبل البرنامج لا تُحسب هنا. حين تنهي جلسة حفظ تُسجَّل هنا تلقائيًا.</div>
  ${pgBar(c)}
  <div class="kpis"><div class="kpi"><b>${c.total}/240</b><span>الإجمالي</span></div><div class="kpi"><b>${Math.ceil(c.weeksLeft)}</b><span>أسبوعًا حتى ${fmtD(P.end, { day: 'numeric', month: 'long' })}</span></div><div class="kpi"><b>${c.projected ? fmtD(c.projected, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</b><span>تاريخ الانتهاء المتوقع</span></div></div>
  <button class="btn pri block big" data-act="pg-free">لديّ وقت فراغ</button>
  ${pgSummaryHtml(c)}
  <h2>الأسبوع <span class="count">· ${sm.schedDone}/${sm.planned} من المقرر · ${sm.extra} إضافي</span></h2>
  <div class="btns"><button class="btn sm" data-act="pg-wk" data-d="-1">‹ السابق</button><button class="btn sm" data-act="pg-wk" data-d="0">هذا الأسبوع</button><button class="btn sm" data-act="pg-wk" data-d="1">التالي ›</button></div>
  <div class="rows">${days.map(rowOf).join('')}</div>
  ${miss.length ? `<details class="more"><summary>متاح للاستدراك · ${miss.length}</summary><div class="sub">${miss.slice(0, 12).map(i => UI[i].label).join(' · ')}${miss.length > 12 ? ' …' : ''}. تُحسب رسمية حين تحفظها.</div></details>` : ''}
  <h2>الأسابيع</h2>${chart}
  <div class="rows">${wk.map(w => `<div class="row"><span class="main"><span class="t">أسبوع ${fmtD(w.ws)}</span><span class="m">مقرر ${w.planned} · محفوظ منه ${w.schedDone} · رسمي ${w.off} · إضافي ${w.extra} · استدراك ${w.rev ? '✓' : '—'} · تثبيت/اختبار ${w.tath ? '✓' : '—'}</span></span></div>`).join('')}</div>
  <h2>سجل الإضافي <span class="count">· ${c.extra}</span></h2>
  <div class="rows">${extras.length ? extras.map(e => `<div class="row"><span class="main"><span class="t">+${e.n} · ${fmtD(e.d)}</span><span class="m">${esc(e.note || '')}</span></span><button class="btn sm" data-act="pg-edit" data-id="${e.id}">تعديل</button><button class="btn sm" data-act="pg-del" data-id="${e.id}">حذف</button></div>`).join('') : '<div class="empty">لا إضافي بعد.</div>'}</div>
  <h2>الإعدادات</h2>
  <label class="field"><span>أقصى مراجعات يومية خارج مراجعة البرنامج</span><input type="number" id="st-cap" min="1" max="60" value="${S.settings.reviewCap}"></label>
  <div class="two"><label class="field"><span>بداية البرنامج</span><input type="date" id="pg-start" value="${P.start}"></label><label class="field"><span>الموعد (قبل بداية رمضان)</span><input type="date" id="pg-end" value="${P.end}"></label></div>
  <label class="field"><span>أقصى إضافي معقول أسبوعيًا</span><input type="number" id="pg-cap" value="${P.cap}" min="1" max="60"></label>
  <p class="sub">تُحسب البداية والموعد كما كتبتهما؛ موعد رمضان 1448 تقريبي فعدّله حين يتأكد. لا شيء هنا يغيّر خطتك الأصلية في صفحة «اليوم».</p>`;
};
function pgFreeSheet() {
  const c = G.calc(S.prog, todayStr());
  openSheet(`<h3>لديّ وقت فراغ</h3>${pgSummaryHtml(c)}<div class="sub">هذا الأسبوع: ${c.extraThisWeek} إضافي.</div>
  ${(() => { const P = plan(); return P.extraQ.length ? `<div class="sub" style="margin:12px 0 6px">اقتراح (بحسب أولوياتك)</div><div class="rows">${P.extraQ.slice(0, 3).map(i => `<button class="row" data-act="open" data-kind="q" data-id="${i}" data-mode="new"><span class="main"><span class="t ar">${UI[i].label}</span><span class="m">الحزب ${UI[i].hizb} · الربع ${UI[i].rub}${S.units[i].pri ? ' · أولوية' : ''}</span></span><span class="go">ابدأ ‹</span></button>`).join('')}</div>` : ''; })()}
  <div class="sub" style="margin:12px 0 6px">أو سجّل ما حفظتَه الآن (بالعدد)</div>
  <div class="btns">${[1, 2, 3].map(n => `<button class="btn pri" data-act="pg-add" data-n="${n}">+${n}</button>`).join('')}</div>
  <div class="two" style="margin-top:10px"><label class="field"><span>عدد آخر</span><input type="number" id="pg-n" min="1" max="240" inputmode="numeric"></label><div style="display:flex;align-items:end;margin:12px 0"><button class="btn block" data-act="pg-add" data-n="0">تسجيل</button></div></div>
  <button class="btn block" data-act="close">إغلاق</button>`);
}
function pgAdd(n) {
  const r = G.addExtra(S.prog, todayStr(), n); save();
  if (!r.ok) { toast(r.full ? 'اكتمل الحفظ: 240 ربعًا' : 'اكتب عددًا صحيحًا'); return; }
  toast(r.clipped ? `سُجّل ${r.n} فقط (الإجمالي لا يتجاوز 240)` : `سُجّل +${r.n}`);
  route(); if (location.hash === '#/prog') pgFreeSheet();
}

views.guide = () => `<div class="hero-title">دليل مساري</div><div class="sub">كل قسم في سطرين: ما هو، وكيف تستعمله.</div><details class="more" open><summary>البداية: يومك في مساري</summary><div class="gbody"><ol class="steps"><li>افتح <b>اليوم</b>: الصلاة القادمة، ثم حفظ اليوم، ثم المراجعة، ثم مهامك ومالك وجسمك.</li><li>اضغط «ابدأ» على كل ربع: اقرأ، استمع، كرّر، ثم قيّم نفسك.</li><li>اختبر نفسك مرة على الأقل (أنا ← الاختبارات).</li><li>عند إنهاء الحفظ والاختبار يُفتح هاتفك ومتصفحك تلقائيًا.</li></ol></div></details><details class="more"><summary>الخطة والحفظ</summary><div class="gbody"><b>الخطة</b>: البرنامج الرسمي (ربعان يوميًا من الأحد إلى الخميس، الجمعة استدراك، السبت تثبيت) والإضافي إن كان لديك وقت. ما يفوتك يُضاف تلقائيًا للاستدراك.<br><b>الحفظ</b>: خريطة الأرباع الـ240. المس ربعًا لتغيير حالته أو فتحه.</div></details><details class="more"><summary>جلسة الحفظ</summary><div class="gbody"><ul class="steps"><li><b>▶ استماع</b>: القارئ وعدد التكرار من الإعدادات.</li><li><b>🎙 تلاوة بمتابعة مباشرة</b>: يسمعك ويلوّن الكلمات، ويوقفك عند الخطأ لتعيد من أول الآية.</li><li><b>🧭 حفظ متدرّج</b>: آية آية: نظرًا ثم غيبًا ثم ربطًا بما قبلها، ثم الربع كاملًا.</li><li><b>إخفاء الكلمات</b> 30% و60% و100%: المس الكلمة لإظهارها.</li><li>الآيات التي تتعثّر فيها تُسطَّر وتعود في الاختبارات.</li></ul></div></details><details class="more"><summary>الصلاة والأذكار</summary><div class="gbody">المواقيت محسوبة على جهازك. اختر طريقة الحساب التي توافق مسجدك (في فرنسا: 12° أو 15° أو 18°)، والمكان من «استعمل موقعي». أشّر على الفرائض والسنن، والمس بطاقة الذكر لتعدّ. في تطبيق أندرويد يأتيك الأذان والتنبيه قبل الصلاة ولو كان التطبيق مغلقًا.</div></details><details class="more"><summary>المهام</summary><div class="gbody">اكتب المهمة في سطر واحد: <code>اتصل بالقنصلية غدًا 10:00 #البيت !1</code>.<br>‎#مشروع · !1 عاجل · !2 مهم · اليوم/غدًا/الجمعة/16/11 · 10:00 · كل يوم/أسبوع/شهر.<br>المسها لتعديلها، وإضافة خطوات، أو إضافتها إلى تقويم Google. في الهاتف يأتيك تنبيه قبل موعدها بربع ساعة.</div></details><details class="more"><summary>المال والزكاة</summary><div class="gbody">ابدأ بحساباتك، ثم سجّل العمليات (− مصروف، + دخل، ⇄ تحويل). ضع ميزانية للفئات، والمصاريف المتكررة تُذكَّر بها في «اليوم». يمكنك استيراد كشف البنك (CSV) مع قواعد تصنيف تلقائية.<br><b>الزكاة</b>: اختر أساس النصاب، وأدخل سعر الغرام، وتاريخ بداية الحول؛ تحسب ربع العشر وتذكّرك عند تمام الحول الهجري. أداة تنظيم وليست فتوى.</div></details><details class="more"><summary>العلم والفوائد</summary><div class="gbody"><b>دروس تفاعلية</b> (البيقونية، BTL1) · <b>الكتب والمتون</b> مقسّمة على أيام · <b>حزم المراجعة</b> بأسئلة متباعدة. <b>دفتر الفوائد</b>: صوّر الصفحة فيُستخرج النص، اذكر الكتاب والصفحة أو الدرس، وصنّف، ثم اطبع دفترك.</div></details><details class="more"><summary>الجسم والعادات</summary><div class="gbody">التمارين بجلسة موجَّهة ومؤقّت راحة، الصحة والتغذية (السعرات والبروتين والوزن)، التعافي (عدّاد خاص)، ووضع التركيز.</div></details><details class="more"><summary>الهاتف والحجب (أندرويد)</summary><div class="gbody"><ul class="steps"><li><b>محظورة نهائيًا</b>: لا تُفتح أبدًا، وتُمنع صفحتها في متجر Play.</li><li><b>حتى إنهاء المهام</b>: تُفتح تلقائيًا بعد حفظ اليوم والاختبار.</li><li><b>وقت محدود</b>: مثل تيليغرام 20 دقيقة يوميًا.</li><li><b>مسموحة دائمًا</b>: الاتصال والرسائل والخرائط والمصادقة والبنك…</li><li><b>واتساب</b>: إسكات الإشعارات إلا من تختار.</li><li>كل تشديد يُطبَّق فورًا، وكل تخفيف بعد 24 ساعة أو برمز زوجتك، ويصلها تنبيه وتقرير مسائي.</li></ul></div></details><details class="more"><summary>المتصفح على الحاسوب</summary><div class="gbody">إضافة <b>Masari Guard</b> تحجب المواقع نفسها برمز اليوم نفسه، وتُفتح تلقائيًا حين تُنهي مهامك في مساري. التثبيت: نزّل <a href="masari-guard.zip">الملف</a> وفكّه، ثم في Chrome أو Edge: <code>chrome://extensions</code> ← وضع المطوّر ← «تحميل إضافة غير مضغوطة» ← اختر المجلد.</div></details><details class="more"><summary>المزامنة والخصوصية</summary><div class="gbody">بياناتك على جهازك وفي مستودعك الخاص على GitHub فقط (أنا ← الإعدادات ← المزامنة). من يفتح الرابط على جهاز آخر يرى تطبيقًا فارغًا. <b>رمز الدخول</b> (أنا ← رمز الدخول) يحمي مساري ممن يمسك جهازك.</div></details><details class="more"><summary>قادم بإذن الله</summary><div class="gbody">قراءة الكتب على طريقة «نديم» (رفوف، أهداف، جلسات قراءة)، تحسينات التلاوة على طريقة «ترتيل»، عدّاد الخطوات من Health Connect، التغذية بالباركود واقتراح الوجبات، نسخة زوجتك الخاصة، برنامج الحجب على ويندوز، ونشرة الأمن السيبراني المحرّرة.</div></details>`;
views.plan = views.prog;   // صفحة واحدة للخطة: لا تكرار بين «الخطة» و«البرنامج»

/* ---------- routeur ---------- */
const TABS = [['today', '☀', 'اليوم'], ['plan', '▤', 'الخطة'], ['map', '▦', 'الحفظ'], ['library', '☰', 'العلم'], ['more', '☺', 'أنا']];
const tabOf = n => ({ weak: 'today', tgbot: 'more', mushaf: 'map', salat: 'today', phone: 'more', pin: 'more', fin: 'more', ideas: 'more', tasks: 'more', lesson: 'library', books: 'library', book: 'library', library: 'library', faidas: 'more', study: 'library', course: 'library', career: 'more', print: 'more', code: 'more', quiz: 'more', tests: 'more', stats: 'more', health: 'more', prog: 'plan', reco: 'more', urge: 'more', guide: 'more', gym: 'more', gymsess: 'more', focus: 'more', lock: 'more', settings: 'more' }[n] || n);
// عنوان غير معروف (رابط قديم أو خطأ في الكتابة): رسالة واضحة بدل فتح «اليوم» بصمت
const known = (name, a, b) => name === 's' ? (a === 'q' ? !!UI[b] : a === 'b' && S.books.some(x => b && b.startsWith(x.id + ':') && x.portions[+b.split(':')[1]])) : Object.prototype.hasOwnProperty.call(views, name) && name !== 'session';
const unknownHtml = () => `<div class="hero-title">الصفحة غير موجودة</div><div class="sub">هذا الرابط لا يقابل أي صفحة في مساري. بياناتك لم تتغيّر.</div><div class="btns" style="margin-top:14px"><a class="btn pri" href="#/today">اليوم</a><a class="btn" href="#/more" style="color:inherit;text-decoration:none">كل الصفحات</a></div>`;
function route() {
  route.y = window.scrollY;
  const h = location.hash.replace(/^#\/?/, '') || 'today';
  if (h.startsWith('link/')) { // ربط عبر QR: يملأ المستودع والرمز ثم يمسح الرابط من السجل
    try { const o = JSON.parse(b64d(decodeURIComponent(h.slice(5)).replace(/^masari-link:/, ''))); if (o.r && o.t) { gh.repo = o.r; gh.token = o.t; ghSave(); toast('تم ربط هذا الجهاز'); ghRemote().then(r => r.data ? ghPull(false) : ghPush(true)).catch(e => ghStatus('فشل: ' + e.message)); } } catch (e) { toast('رابط ربط غير صالح'); }
    history.replaceState(null, '', location.pathname + '#/settings'); return route();
  }
  const [name, a, b, c] = h.split('/');
  closeSheet();
  const top = $('#top'), view = $('#view'), tabs = $('#tabs');
  const ok = known(name, a, b), inSess = name === 's' && ok;
  const mainTab = ['today','plan','map','library','more'].includes(name) || h === '';
  top.innerHTML = (!inSess && !mainTab ? `<button class="btn sm" data-act="back" aria-label="رجوع" style="margin-inline-end:10px">→</button>` : '') + `<span class="brand"><img class="logo" src="icon-192.png" alt="" width="28" height="28"><span class="ar">مساري</span></span><span class="date">${fmtD(todayStr(), { weekday: 'long', day: 'numeric', month: 'long' })}</span>`;
  if (!inSess) { if (fol.on) followStop(); stopAudio(); }
  tabs.innerHTML = `<div class="in">${TABS.map(([k, g, l]) => `<a href="#/${k}" ${tabOf(name) === k ? 'aria-current="page"' : ''}><b>${window.ic ? ic(k) : g}</b>${l}</a>`).join('')}</div>`;
  if (inSess) { sessState.key = `${a}:${b}`; if (sessState.lastKey !== sessState.key) { sessState.reps = 0; sessState.level = 0; sessState.rev = {}; sessState.lastKey = sessState.key; } view.innerHTML = views.session(a, b, c); }
  else if (!ok) view.innerHTML = unknownHtml();
  else if (name === 'book') view.innerHTML = views.book(a);
  else view.innerHTML = views[name](a);
  if (route.last === h) window.scrollTo(0, route.y || 0); else window.scrollTo(0, 0);
  route.last = h;
  if (name === 'mushaf') mpAfterRender(); else mpFindStop();
  if (name === 'library' || name === 'books') loadPacks();
  if (name === 'code') fillCode();
  document.body.classList.toggle('inquiz', name === 'quiz' && !!quiz && !quiz.done);
  if (name === 'quiz') armQuiz(); else clearTimeout(quizTimer);
}
const go = h => { if (location.hash === h) route(); else location.hash = h; };

/* ---------- actions ---------- */
function nextAfter(kind, mode) {
  const P = plan();
  if (kind === 'q') { const l = mode === 'new' ? P.newList : P.revList; return l.length ? `#/s/q/${l[0]}/${mode}` : '#/today'; }
  const l = mode === 'new' ? P.bnew : P.brev; return l.length ? `#/s/b/${l[0][0]}:${l[0][1]}/${mode}` : '#/today';
}
function statusSheet(i) {
  const u = UI[i], st = S.units[i];
  openSheet(`<h3 class="ar">${u.label}</h3><div class="sub">الحزب ${u.hizb} · الربع ${u.rub} · ≈ ${fmt1(u.pages)} ص · <span class="pill ${st.s}">${LBL[st.s]}</span>${st.due ? ' · المراجعة القادمة ' + fmtD(st.due) : ''}${st.vdate ? ' · أُثبت باختبار في ' + fmtD(st.vdate) : ''}</div>
  <div class="btns" style="margin:14px 0"><button class="btn pri" data-act="open" data-kind="q" data-id="${i}" data-mode="${st.s === 'mem' ? 'rev' : 'new'}">فتح الجلسة</button></div>
  <div class="sub" style="margin-bottom:6px">تحديد الحالة</div>
  <div class="btns">${['mem', 'rel', 'prog', 'none'].map(s => `<button class="btn sm" data-act="set" data-id="${i}" data-s="${s}" data-scope="one">${LBL[s]}</button>`).join('')}</div>
  <div class="sub" style="margin:12px 0 6px">… لكل الحزب ${u.hizb}</div>
  <div class="btns">${['mem', 'rel', 'prog', 'none'].map(s => `<button class="btn sm" data-act="set" data-id="${i}" data-s="${s}" data-scope="hizb">${LBL[s]}</button>`).join('')}</div>
  <div class="btns" style="margin-top:12px"><button class="btn sm" data-act="pri" data-id="${i}">${st.pri ? 'إلغاء الأولوية' : 'جعله أولوية'}</button></div>
  <div style="height:10px"></div><button class="btn block" data-act="close">إغلاق</button>`);
}
function applyRange(list, s) { list.forEach((i, k) => setStatus(S.units[i], s, k)); save(); route(); toast(`${list.length} ربعًا ← ${LBL[s]}`); }

document.addEventListener('click', e => {
  if (e.target.id === 'sheet') return closeSheet();
  const el = e.target.closest('[data-act]'); if (!el) return;
  const d = el.dataset, act = d.act, t = todayStr();
  switch (act) {
    case 'open': closeSheet(); go(`#/s/${d.kind}/${d.id}/${d.mode}`); break;
    case 'back': history.length > 1 ? history.back() : go('#/today'); break;
    case 'close': closeSheet(); break;
    case 'cell': statusSheet(+d.id); break;
    case 'quiz-start': {
      const scope = d.scope || ($('#qz-scope') ? $('#qz-scope').value : 'all'), n = +(d.n || ($('#qz-n') ? $('#qz-n').value : 10)), h = $('#qz-hizb') ? +$('#qz-hizb').value : 9;
      const qs = buildQuiz(scope, Math.min(60, Math.max(1, h || 1)), n);
      if (!qs) return toast(scope === 'weak' ? 'لا مواضع ضعف حتى الآن.' : 'آيات غير كافية لهذا الاختبار (حدّد بعض الأرباع كمحفوظة).');
      quiz = { qs, i: 0, score: 0, scope, ans: undefined }; go('#/quiz'); break;
    }
    case 'quiz-pick': quizAnswer(+d.k); break;
    case 'quiz-next': quiz.i++; quiz.ans = undefined; if (quiz.i >= quiz.qs.length) finishQuiz(); $('#view').innerHTML = views.quiz(); window.scrollTo(0, 0); armQuiz(); document.body.classList.toggle('inquiz', !quiz.done); break;
    case 'pri': { const u = S.units[+d.id]; u.pri = u.pri ? 0 : 1; save(); closeSheet(); route(); toast(u.pri ? 'أولوية' : 'أُلغيت الأولوية'); break; }
    case 'set': {
      const i = +d.id, list = d.scope === 'hizb' ? [0, 1, 2, 3].map(k => (i >> 2) * 4 + k) : [i];
      applyRange(list, d.s); break;
    }
    case 'range-hizb': {
      let a = +$('#rg-from').value, b = +$('#rg-to').value; if (!(a >= 1 && b >= 1)) return toast('اكتب رقمَي حزبين.');
      if (a > b) [a, b] = [b, a]; a = Math.max(1, a); b = Math.min(60, b);
      applyRange([...Array((b - a + 1) * 4).keys()].map(k => (a - 1) * 4 + k), $('#rg-status').value); break;
    }
    case 'range-surah': applyRange(unitsInRange(...chRange(+$('#rg-surah').value)), $('#rg-status').value); break;
    case 'mp-go': mpGo(d.p); break;
    case 'mp-mode': S.mushaf.vert = d.m === 'vert'; save(); route(); break;
    case 'mp-search': mpSearch(($('#mp-q') || {}).value || ''); break;
    case 'mp-find': mpFind(); break;
    case 'mp-open': mpFindStop(); mpGo(pageOfG(+d.g), +d.g); break;
    case 'mp-from': { mpFindStop(); MP.startG = +d.g; mpGo(pageOfG(+d.g), +d.g); break; }
    case 'mp-markpage': { const { g0, g1 } = mpRange(); let all = true; for (let g = g0; g <= g1; g++) if (!S.mread[g]) all = false; for (let g = g0; g <= g1; g++) { if (all) delete S.mread[g]; else S.mread[g] = 1; } save(); route(); break; }
    case 'follow': followStart(); break;
    case 'exam': examPanel(); break;
    case 'exam-go': EX.on = true; EX.i = 0; EX.res = []; EX.qs = examBuild(d.scope, +location.hash.split('/')[3]); examQuestion(); break;
    case 'exam-next': case 'exam-retry': examQuestion(); break;
    case 'theme': { const v = d.v || 'auto'; try { localStorage.setItem('masari.theme', v); } catch (e) { } applyTheme(); route(); break; }
    case 'exam-stop': examSummary(); if (fol.on) followStop(); break;
    case 'fol-resume': followResume(+d.from); break;
    case 'fol-diag': { const rep = { unit: fol.unit, expected: fol.exp, heard: fol.log || [], base: fol.base, state: fol.st, pos: fol.p, ua: navigator.userAgent, native: !!window.__nativeApp }; const txt = JSON.stringify(rep); download('masari-diagnostic.json', txt, 'application/json'); try { navigator.clipboard && navigator.clipboard.writeText(txt); } catch (e) { } break; }
    case 'fol-skip': followResume(+d.from); break;
    case 'rcap-up': S.settings.reviewCap += 4; save(); route(); toast('رُفع حد المراجعة اليومي'); break;
    case 'fa-new': faSheet(); break;
    case 'fa-edit': faSheet(S.faidas.find(x => x.id === d.id)); break;
    case 'fa-cat': { const c = (prompt('اسم التصنيف الجديد') || '').trim(); if (c && !S.fcats.includes(c)) { S.fcats.push(c); const cur = { text: $('#fa-text').value, book: $('#fa-book').value, vol: $('#fa-vol').value, page: $('#fa-page').value, cat: c, id: d.id || undefined }; save(); faSheet(cur); } break; }
    case 'fa-save': {
      const f = { text: $('#fa-text').value.trim(), book: $('#fa-book').value.trim(), vol: $('#fa-vol').value.trim(), page: $('#fa-page').value.trim(), cat: $('#fa-cat').value };
      if (!f.text) return toast('اكتب نص الفائدة');
      if (d.id) Object.assign(S.faidas.find(x => x.id === d.id), f); else S.faidas.push({ id: 'f' + Date.now().toString(36), added: t, ...f });
      save(); closeSheet(); route(); toast('حُفظت الفائدة'); break;
    }
    case 'fa-del': if (confirm('حذف هذه الفائدة؟')) { S.faidas = S.faidas.filter(x => x.id !== d.id); save(); closeSheet(); route(); } break;
    case 'fa-export': download(`faidas-${t}.json`, JSON.stringify({ faidas: S.faidas, cats: S.fcats }), 'application/json'); break;
    case 'print': window.print(); break;
    case 'report-share': { const txt = reportText(); if (navigator.share) navigator.share({ text: txt }).catch(() => { }); else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('نُسخ التقرير')); break; }
    case 'focus-start': focusStart(+d.m); break;
    case 'focus-stop': focusDone(false); break;
    case 'pack-add': packAdd(d.id, d.file); break;
    case 'walk': S.health.walk = S.health.walk || {}; S.health.walk[t] = !S.health.walk[t]; save(); route(); break;
    case 'pg-free': pgFreeSheet(); break;
    case 'pg-test': { const P = plan(); const qs = buildQuiz('units', P.rv.u, 10); if (!qs) return toast('آيات غير كافية للاختبار.'); quiz = { qs, i: 0, score: 0, scope: 'pgtest', ans: undefined }; go('#/quiz'); break; }
    case 'pg-wk': pgWeek = d.d === '0' ? 0 : pgWeek + (+d.d); route(); break;
    case 'pg-add': { const n = +d.n || +($('#pg-n') && $('#pg-n').value); pgAdd(n); break; }
    case 'pg-del': if (confirm('حذف هذا السجل؟')) { G.removeExtra(S.prog, d.id); save(); route(); } break;
    case 'pg-edit': { const e = S.prog.extra.find(x => x.id === d.id); const v = prompt('العدد الصحيح:', e ? e.n : ''); if (v !== null && G.setExtraN(S.prog, d.id, v)) { save(); route(); } break; }
    case 'hl-weight': { const w = +$('#hl-newW').value; if (!(w > 20)) return toast('اكتب وزنًا صحيحًا'); const a = S.health.weights; const i = a.findIndex(x => x.d === t); if (i >= 0) a[i].w = w; else a.push({ d: t, w }); S.health.w = String(w); save(); route(); toast('سُجّل الوزن'); break; }
    case 'listen': listenStart(); break;
    case 'tj-legend': openSheet(`<h3>مفتاح ألوان التجويد</h3><div class="tjlist">${TJ.rules.map((r, i) => tjOn(i) ? `<div class="tjrow"><span class="tjn"><i class="tj-${i}">${TJ_SAMPLE[i]}</i> ${TJ_AR[i]}</span></div>` : '').join('')}</div><button class="btn block" data-act="close">إغلاق</button>`); break;
    case 'tj-reset': S.settings.tjCol = {}; S.settings.tjOff = {}; save(); applyTj(); route(); toast('أُعيدت الألوان الافتراضية'); break;
    case 'reveal': if (el.classList.contains('hid') && el.dataset.g) sessState.rev[el.dataset.g] = (sessState.rev[el.dataset.g] || 0) + 1; el.classList.toggle('hid'); break;
    case 'level': sessState.level = +d.l; if (mpOn()) { route(); break; } { const keep = sessState.reps; const [, , a, b, c] = location.hash.split('/'); $('#view').innerHTML = views.session(a, b, c); sessState.reps = keep; } break;
    case 'showall': document.querySelectorAll('.w.hid').forEach(w => w.classList.remove('hid')); break;
    case 'rep-plus': case 'rep-minus': {
      sessState.reps = Math.max(0, (sessState.reps || 0) + (act === 'rep-plus' ? 1 : -1)); $('#rep-n').textContent = sessState.reps;
      if (act === 'rep-plus') { logOf(t).reps = (logOf(t).reps || 0) + 1; save(); if (sessState.reps === S.settings.rep) toast('بلغتَ عدد التكرار المطلوب'); } break;
    }
    case 'grade': {
      const [, , kind, id, mode] = location.hash.split('/'), it = getItem(kind, id), st = it.st, L = logOf(t), tag = kind === 'q' ? +id : id;
      const note = $('#note'); if (note) st.note = note.value;
      const push = (arr, v) => { if (!arr.includes(v)) arr.push(v); };
      if (mode === 'new' && d.g === 'learned' && kind === 'q') {
        const qs = buildQuiz('unit', +id, 5);
        if (qs) { quiz = { qs, i: 0, score: 0, scope: 'gate', ans: undefined, gate: { id: +id } }; save(); sessState.lastKey = ''; go('#/quiz'); break; }
      }
      if (mode === 'rev') { gradeItem(st, d.g, t); push(kind === 'q' ? L.rev : L.brev, tag); toast(d.g === 'hard' ? 'تُراجَع غدًا' : 'المراجعة القادمة ' + fmtD(st.due)); }
      else if (d.g === 'learned') { markLearned(st, t); if (kind === 'q') G.credit(S.prog, +id, t); push(kind === 'q' ? L.new : L.bnew, tag); toast('تم الحفظ. أول مراجعة غدًا.'); }
      else if (d.g === 'prog') { if (st.s === 'none') st.s = 'prog'; toast('بقي قيد الحفظ'); }
      else { toast('لا بأس، يبقى مجدولًا.'); }
      if (kind === 'q') commitErrors(+id);
      save();
      const nx = (mode === 'rev' || d.g === 'learned') ? nextAfter(kind, mode) : '#/today';
      sessState.lastKey = ''; go(nx); break;
    }
    case 'book-new': openSheet(`<h3>كتاب أو متن جديد</h3>
      <label class="field"><span>العنوان</span><input type="text" id="bk-title"></label>
      <div class="two"><label class="field"><span>النوع</span><select id="bk-kind"><option value="matn">متن للحفظ</option><option value="livre">كتاب للقراءة</option></select></label><label class="field"><span>الانتهاء في</span><input type="date" id="bk-end" value="${addMonths(todayStr(), 3)}"></label></div>
      <label class="field"><span>التقسيم</span><select id="bk-split"><option value="4">٤ أسطر لكل جزء</option><option value="2">سطران لكل جزء</option><option value="8">٨ أسطر لكل جزء</option><option value="blank">جزء لكل فقرة (سطر فارغ)</option></select></label>
      <label class="field"><span>النص</span><textarea id="bk-text" dir="auto" placeholder="الصق النص هنا، بيت أو جملة في كل سطر"></textarea></label>
      <div class="btns"><button class="btn pri" data-act="book-save">إنشاء</button><button class="btn" data-act="close">إلغاء</button></div>`); break;
    case 'book-save': {
      const title = $('#bk-title').value.trim(), raw = $('#bk-text').value.replace(/\r/g, '').trim(), sp = $('#bk-split').value;
      if (!title || !raw) return toast('العنوان والنص مطلوبان.');
      let parts;
      if (sp === 'blank') parts = raw.split(/\n\s*\n/).map(p => p.split('\n').map(l => l.trim()).filter(Boolean)).filter(p => p.length);
      else { const lines = raw.split('\n').map(l => l.trim()).filter(Boolean), n = +sp; parts = []; for (let i = 0; i < lines.length; i += n) parts.push(lines.slice(i, i + n)); }
      const id = 'k' + Date.now().toString(36);
      S.books.push({ id, title, kind: $('#bk-kind').value, end: $('#bk-end').value || addMonths(todayStr(), 3), portions: parts.map(lines => ({ lines, ...blank() })) });
      save(); closeSheet(); go('#/book/' + id); toast('أُنشئ ' + parts.length + ' جزءًا'); break;
    }
    case 'book-del': if (confirm('حذف هذا الكتاب وتقدّمه؟')) { S.books = S.books.filter(b => b.id !== d.id); save(); go('#/books'); } break;
    case 'notif':
      if (!('Notification' in window)) return toast('الإشعارات غير مدعومة هنا.');
      Notification.requestPermission().then(p => toast(p === 'granted' ? 'فُعّلت الإشعارات' : 'رُفضت الإشعارات')); break;
    case 'ics': downloadICS(); break;
    case 'gh-conn': gh.repo = $('#gh-repo').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, ''); gh.token = $('#gh-token').value.trim(); ghSave();
      if (!ghReady()) return toast('اكتب المستودع والرمز.');
      ghStatus('جارٍ الاختبار…'); ghRemote().then(r => r.data ? ghPull(false) : ghPush(true)).catch(e => ghStatus('فشل: ' + e.message)); break;
    case 'fa-read': readAloud(); break;
    case 'gh-copycode': if (!ghReady()) { toast('اضبط المستودع والرمز أولًا'); break; }
      { const code = 'masari-link:' + b64e(JSON.stringify({ r: gh.repo, t: gh.token })); (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => toast('نُسخ رمز الربط'), () => { const el = $('#gh-code'); if (el) { el.value = code; el.select(); } toast('انسخ الرمز من الحقل'); }); } break;
    case 'gh-qr': { if (!ghReady()) { toast('اضبط المستودع والرمز أولًا'); break; }
      const box = $('#gh-qr'); if (!box) break; box.innerHTML = '<span class="sub">جارٍ التحضير…</span>';
      const url = location.origin + location.pathname + '#/link/' + encodeURIComponent('masari-link:' + b64e(JSON.stringify({ r: gh.repo, t: gh.token })));
      (window.QRCode ? Promise.resolve() : loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js')).then(() => {
        box.innerHTML = ''; const holder = document.createElement('div'); holder.style.cssText = 'background:#fff;padding:12px;border-radius:12px'; box.appendChild(holder);
        new QRCode(holder, { text: url, width: 240, height: 240, correctLevel: QRCode.CorrectLevel.L });
        const note = document.createElement('p'); note.className = 'sub'; note.textContent = 'امسحه بكاميرا الجهاز الآخر. يختفي بعد دقيقتين. لا تُرسله ولا تلتقط له صورة: فيه رمز الوصول.'; box.appendChild(note);
        setTimeout(() => { if ($('#gh-qr') === box) box.innerHTML = ''; }, 120000);
      }).catch(() => { box.innerHTML = ''; toast('تعذّر تحميل مولّد QR: تحقق من الاتصال'); }); break; }
    case 'gh-usecode': try { const v = $('#gh-code').value.trim().replace(/^masari-link:/, ''); const o = JSON.parse(b64d(v)); if (!o.r || !o.t) throw 0; gh.repo = o.r; gh.token = o.t; ghSave(); ghStatus('جارٍ الاختبار…'); ghRemote().then(r => r.data ? ghPull(false) : ghPush(true)).catch(e => ghStatus('فشل: ' + e.message)); route(); } catch (e) { toast('رمز غير صالح'); } break;
    case 'pin-set': { const p1 = $('#pin-1').value.trim(), p2 = $('#pin-2').value.trim(); if (!/^\d{4,8}$/.test(p1)) return toast('من 4 إلى 8 أرقام'); if (p1 !== p2) return toast('الرمزان مختلفان'); PIN.setPin(p1, 1).then(() => { const c = PIN.get(); c.len = p1.length; localStorage.setItem('masari.pin', JSON.stringify(c)); route(); toast('فُعّل رمز الدخول'); }); break; }
    case 'pin-skip': localStorage.setItem('masari.pinskip', '1'); route(); break;
    case 'pin-lock': PIN.lock(); break;
    case 'pin-off': case 'pin-change': { const cur = prompt('اكتب الرمز الحالي'); if (!cur) return; PIN.check(cur).then(ok => { if (!ok) return toast('رمز خاطئ'); PIN.clear(); route(); toast(act === 'pin-off' ? 'أُلغي الرمز' : 'اكتب الرمز الجديد'); }); break; }
    case 'gh-push': ghPush(true); break;
    case 'gh-pull': ghPull(false); break;
    case 'export': download(`masari-backup-${t}.json`, JSON.stringify(S), 'application/json'); break;
    case 'export-csv': loadScript('exporter.js').then(() => { csvFiles = EXPORTER.bundle(S).filter(f => f && f.text); openSheet(`<h3>جداول Excel</h3><div class="btns">${csvFiles.map((f, i) => `<button class="btn" data-act="csv-file" data-i="${i}">${esc(f.name)}</button>`).join('') || 'لا بيانات بعد.'}</div>`); }, () => toast('تعذّر التحميل')); break;
    case 'csv-file': { const f = csvFiles[+d.i]; if (f) download(f.name, f.text, f.type); break; }
    case 'reset': if (confirm('مسح كل بيانات مساري من هذا الجهاز؟')) { localStorage.removeItem(KEY); load(); go('#/today'); } break;
  }
});
document.addEventListener('change', e => {
  const id = e.target.id, v = e.target.value, s = S.settings;
  if (id === 'imp') {
    const f = e.target.files[0]; if (!f) return; const r = new FileReader();
    r.onload = () => { try { const o = JSON.parse(r.result); if (!o.units || o.units.length !== NQ) throw 0; S = o; ensure(); save(); go('#/today'); toast('تم استيراد النسخة'); } catch (x) { toast('ملف غير صالح.'); } };
    r.readAsText(f); return;
  }
  if (e.target.dataset && e.target.dataset.tj !== undefined) { s.tjCol[e.target.dataset.tj] = v; save(); applyTj(); return; }
  if (e.target.dataset && e.target.dataset.tjon !== undefined) { if (e.target.checked) delete s.tjOff[e.target.dataset.tjon]; else s.tjOff[e.target.dataset.tjon] = 1; save(); applyTj(); return; }
  if (id === 'mp-surah') { mpGo(pageOfG(first[+e.target.value])); return; }
  if (id === 'mp-page') { mpGo(e.target.value); return; }
  if (id === 'st-wq') { s.wqOn = e.target.checked; save(); toast('تم الحفظ'); return; }
  if (id === 'st-tj') { s.tjOn = e.target.checked; save(); applyTj(); toast('تم الحفظ'); return; }
  if (id === 'st-reciter') { s.reciter = v; save(); toast('تم الحفظ'); return; }
  if (id === 'st-acap') { s.acap = +v; save(); toast('تم الحفظ'); return; }
  if (id === 'st-arep') { s.arep = +v; save(); toast('تم الحفظ'); return; }
  if (e.target.dataset && e.target.dataset.pgu !== undefined) { const i = +e.target.dataset.pgu; if (e.target.checked) { const k = G.credit(S.prog, i, todayStr()); if (!k) { toast('لا يمكن تسجيله'); } else if (S.units[i].s !== 'mem') markLearned(S.units[i], todayStr()); } else G.uncredit(S.prog, i); save(); return route(); }
  if (e.target.dataset && e.target.dataset.pgrv) { if (e.target.checked) S.prog.rv[e.target.dataset.pgrv] = true; else delete S.prog.rv[e.target.dataset.pgrv]; save(); return route(); }
  if (id === 'pg-start' && v) { S.prog.start = v; save(); return route(); }
  if (id === 'pg-end' && v) { S.prog.end = v; S.settings.end = addDays(v, -1); save(); return route(); }
  if (id === 'pg-cap' && +v > 0) { S.prog.cap = +v; save(); return route(); }
  if (id === 'pin-auto') { const c = PIN.get(); c.auto = +v; localStorage.setItem('masari.pin', JSON.stringify(c)); toast('تم الحفظ'); return; }
  if (id === 'lk-mode') { S.lock.mode = v; save(); return fillCode(); }
  if (id === 'fa-img2') { const f = e.target.files[0]; if (f) ocrFile(f); return; }
  if (id === 'fa-img') { const f = e.target.files[0]; if (f) ocrFile(f); return; }
  if (id === 'fa-imp') { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const o = JSON.parse(r.result), arr = Array.isArray(o) ? o : o.faidas; let n = 0; (o.cats || []).forEach(c => { if (!S.fcats.includes(c)) S.fcats.push(c); }); arr.forEach(x => { if (!x.text) return; if (S.faidas.some(y => y.text === x.text && y.book === x.book && y.page === x.page)) return; if (x.cat && !S.fcats.includes(x.cat)) S.fcats.push(x.cat); S.faidas.push({ id: 'f' + Date.now().toString(36) + (n++), cat: x.cat || 'فوائد منوعة', ...x }); }); save(); route(); toast('استُوردت ' + n + ' فائدة'); } catch (x) { toast('ملف غير صالح'); } }; r.readAsText(f); return; }
  if (id && id.startsWith('hl-') && id !== 'hl-newW') { S.health[id.slice(3)] = v; save(); const y = scrollY; $('#view').innerHTML = views.health(); scrollTo(0, y); return; }
  const map = { 'st-qsec': () => s.quizSec = Math.min(120, Math.max(5, +v || 20)), 'st-maxnew': () => { s.maxNew = Math.max(0, +v || 0); route(); }, 'st-cap': () => s.reviewCap = Math.max(1, +v || 8), 'st-rep': () => s.rep = Math.max(1, +v || 20), 'st-bcap': () => s.bookCap = Math.max(0, +v || 0), 'st-font': () => s.font = Math.min(56, Math.max(20, +v || 30)), 'st-t0': () => s.times[0] = v, 'st-t1': () => s.times[1] = v };
  if (map[id]) { map[id](); save(); toast('تم الحفظ'); }
});
document.addEventListener('input', e => {
  const t = e.target, id = t.id || '', v = t.value, s = S.settings;
  if (t.type !== 'checkbox' && t.tagName !== 'SELECT') {
    // حفظ فوري أثناء الكتابة: لا نعتمد على حدث «change» الذي لا يصل في WebView إذا خرجتَ من الصفحة دون إخفاء لوحة المفاتيح
    const m = { 'st-cap': () => +v > 0 && (s.reviewCap = +v), 'st-rep': () => +v > 0 && (s.rep = +v), 'st-bcap': () => v !== '' && (s.bookCap = Math.max(0, +v)), 'st-font': () => +v >= 20 && +v <= 56 && (s.font = +v), 'st-qsec': () => +v >= 5 && +v <= 120 && (s.quizSec = +v), 'st-t0': () => v && (s.times[0] = v), 'st-t1': () => v && (s.times[1] = v) };
    if (m[id]) { m[id](); save(); return; }
    if (id.startsWith('hl-') && id !== 'hl-newW') { S.health[id.slice(3)] = v; save(); return; }
    if (id === 'gh-repo') { gh.repo = v.trim(); ghSave(); return; }
    if (id === 'gh-token') { gh.token = v.trim(); ghSave(); return; }
  }
  if (e.target.dataset && e.target.dataset.tj !== undefined) { S.settings.tjCol[e.target.dataset.tj] = e.target.value; applyTj(); return; } if (e.target.id === 'note') { const [, , kind, id] = location.hash.split('/'); if (kind === 'b') { const it = getItem(kind, id); it.st.note = e.target.value; save(); } } });

function download(name, text, type) { if (window.MasariNative && MasariNative.saveFile) { try { toast(MasariNative.saveFile(name, type || 'text/plain', text) === 'ok' ? 'حُفظ في مجلد التنزيلات' : 'تعذّر الحفظ'); return; } catch (e) {} } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
function downloadICS() {
  const s = S.settings, start = s.start.replace(/-/g, ''), until = s.end.replace(/-/g, '') + 'T235900', now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const names = ['مساري: الحفظ', 'مساري: المراجعة'], L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Masari//AR', 'CALSCALE:GREGORIAN'];
  s.times.forEach((tm, k) => {
    const [h, m] = tm.split(':').map(Number), e = h * 60 + m + 30, eh = Math.floor(e / 60) % 24, em = e % 60;
    L.push('BEGIN:VEVENT', `UID:masari-${k}-${start}@local`, `DTSTAMP:${now}`, `DTSTART:${start}T${pad(h)}${pad(m)}00`, `DTEND:${start}T${pad(eh)}${pad(em)}00`, `RRULE:FREQ=DAILY;UNTIL=${until}`, `SUMMARY:${names[k]}`, 'BEGIN:VALARM', 'TRIGGER:PT0S', 'ACTION:DISPLAY', 'DESCRIPTION:مساري', 'END:VALARM', 'END:VEVENT');
  });
  L.push('END:VCALENDAR'); download('masari-rappels.ics', L.join('\r\n'), 'text/calendar'); toast('استورد هذا الملف في تقويمك');
}

/* ---------- notifications (si l'app est ouverte) ---------- */
setInterval(() => {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !S) return;
  const n = new Date(), hm = `${pad(n.getHours())}:${pad(n.getMinutes())}`, t = todayStr();
  S.settings.times.forEach((tm, k) => {
    const key = t + k; if (tm !== hm || S.fired[key]) return; S.fired[key] = 1; save();
    const P = plan(), body = k === 0 ? `للحفظ اليوم: ${P.newList.length}` : `مراجعات اليوم: ${P.revList.length}`;
    if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(r => r.showNotification('مساري', { body, tag: 'masari' + k })).catch(() => new Notification('مساري', { body }));
    else new Notification('مساري', { body });
  });
}, 30000);

/* ---------- démarrage ---------- */
load(); applyTj();
window.addEventListener('hashchange', route);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', route); else route(); // après le chargement de tous les modules
ghPull(true);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
