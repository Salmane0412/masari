'use strict';
/* مساري — المزامنة عبر مستودع GitHub خاص. تُحمَّل قبل app.js وتستعمل دواله (S، ensure، route…) وقت التشغيل فقط.
   المبدأ: نقرأ النسخة البعيدة، ندمجها مع نسخة الجهاز اعتمادًا على آخر نسخة مشتركة (merge.js)، ثم نكتب. لا تحلّ نسخة محلّ أخرى. */
const GKEY = 'masari.gh';
const GDEF = { repo: '', token: '', auto: true, last: 0, msg: '', ro: false, base: '', baseRepo: '', pend: '' };
const gh = (() => { try { return Object.assign({ ...GDEF }, JSON.parse(localStorage.getItem(GKEY))); } catch (e) { return { ...GDEF }; } })();
const ghSave = () => { try { localStorage.setItem(GKEY, JSON.stringify(gh)); return true; } catch (e) { return false; } };
const ghReady = () => gh.repo.includes('/') && gh.token.length > 10;
const b64e = str => { let r = ''; new TextEncoder().encode(str).forEach(x => { r += String.fromCharCode(x); }); return btoa(r); };
const b64d = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, '')), c => c.charCodeAt(0)));
// to : الوجهة كما كانت عند بدء العملية، حتى لا تنتقل كتابة بدأت لمستودع إلى مستودع آخر
const ghTo = () => ({ repo: gh.repo, token: gh.token });
const ghUrl = to => `https://api.github.com/repos/${to.repo}/contents/masari.json`;
const ghHead = to => ({ Authorization: 'Bearer ' + to.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });
function ghStatus(msg) { gh.msg = msg; ghSave(); document.querySelectorAll('#gh-status').forEach(el => { el.textContent = msg; }); }

/* ---------- تخزين محلي للنسخة المشتركة والنسخ السابقة (IndexedDB) ---------- */
const SDB = (() => {
  let p;
  const open = () => p || (p = new Promise((ok, no) => { const r = indexedDB.open('masari-sync', 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('snap', { keyPath: 't' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const run = (store, mode, f) => open().then(db => new Promise((ok, no) => { const tx = db.transaction(store, mode), rq = f(tx.objectStore(store)); tx.oncomplete = () => ok(rq && rq.result); tx.onerror = tx.onabort = () => no(tx.error); }));
  return {
    get: k => run('kv', 'readonly', s => s.get(k)).catch(() => null),
    del: k => run('kv', 'readwrite', s => s.delete(k)).catch(() => { }),
    put: (k, v) => run('kv', 'readwrite', s => s.put(v, k)).then(() => true, () => false),
    // النسخ الاحتياطية لعمل لم يتسع له التخزين: واحدة لكل نافذة (u:…)
    debts: () => run('kv', 'readonly', s => s.getAll(IDBKeyRange.bound('u:', 'u;'))).catch(() => []),
    sweep: drop => run('kv', 'readwrite', s => { const q = s.openCursor(IDBKeyRange.bound('u:', 'u;')); q.onsuccess = () => { const c = q.result; if (!c) return; if (drop(c.value, c.key)) c.delete(); c.continue(); }; }).catch(() => { }),
    snaps: () => run('snap', 'readonly', s => s.getAll()).then(a => a.reverse(), () => []),
    async snap(why, data, conflicts) {
      let t = Date.now(); const all = await this.snaps(); if (all[0] && all[0].t >= t) t = all[0].t + 1;
      const ok = await run('snap', 'readwrite', s => s.put({ t, why, data, conflicts: conflicts || [] })).then(() => true, () => false);
      const old = all.slice(11); if (ok && old.length) await run('snap', 'readwrite', s => { old.forEach(x => s.delete(x.t)); }).catch(() => { });
      return ok;
    }
  };
})();

function syncFull() { if (window.IDEAS) IDEAS.list(); const o = { ...S }; delete o._vv; return o; } // list() تنقل الأفكار القديمة إلى S إن وُجدت
function syncAdopt(st) { // يحلّ st محلّ S (يُستدعى حين لا تكون الواجهة مشغولة)
  tabPull(); const prev = S, o = { ...st }; delete o._sync;
  const at = o.updatedAt; S = o; ensure(); if (at) S.updatedAt = at;
  if (syncWrite(true)) return true;
  S = prev; return false; // لم يُحفظ: لا نترك في الذاكرة دمجًا سيُعاد احتسابه
}
const syncValid = o => !!(o && o.settings && Array.isArray(o.units) && o.units.length === NQ);
// بعد مسح الجهاز أو بذره من جديد: لا يُفهم الفراغ على أنه حذف
function syncForget(fresh) { gh.base = ''; gh.pend = ''; if (fresh) gh.last = 0; ghSave(); }
// لا نبدّل البيانات تحت يد المستخدم: تلاوة، اختبار، ورقة مفتوحة، كتابة
function syncBusy() {
  const a = document.activeElement, h = location.hash;
  return !$('#sheet').hidden || fol.on || foc.on || (quiz && !quiz.done) || /^#\/(s|gymsess|quiz|focus|daily)(\/|$)/.test(h) || !!(a && a.closest && a.closest('#view') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}
function syncShow() { applyTj(); route(); }

/* ---------- الشبكة ---------- */
async function ghRemote(to = ghTo()) {
  const r = await fetch(ghUrl(to), { headers: ghHead(to), cache: 'no-store' });
  if (r.status === 404) return { sha: null, data: null };
  if (r.status === 401 || r.status === 403) throw new Error('الرمز مرفوض أو صلاحياته غير كافية (Contents: قراءة وكتابة).');
  if (!r.ok) throw new Error('ردّ GitHub بالرمز ' + r.status);
  const j = await r.json(); let c = j.content;
  if (!c) { // فوق 1 م.ب لا يعيد GitHub المحتوى هنا
    const q = await fetch(`https://api.github.com/repos/${to.repo}/git/blobs/${j.sha}`, { headers: ghHead(to) }); if (!q.ok) throw new Error('تعذّرت قراءة النسخة (' + q.status + ')'); c = (await q.json()).content;
  }
  let data; try { data = JSON.parse(b64d(c)); } catch (e) { throw new Error('النسخة البعيدة غير مقروءة. لم يُكتب شيء فوقها.'); }
  if (!syncValid(data)) throw new Error('النسخة البعيدة ليست بيانات مساري. لم يُكتب شيء فوقها.');
  return { sha: j.sha, data };
}
const syncWait = ms => new Promise(r => setTimeout(r, ms));
let ghTimer, syncRun = null, syncAgain = false;
function ghSchedule(ms) { if (!ghReady() || !gh.auto || gh.ro) return; clearTimeout(ghTimer); ghTimer = setTimeout(() => ghSync(), ms || 5000); }

function ghSync(manual) {
  if (!ghReady()) { if (manual) ghStatus('غير مضبوط.'); return Promise.resolve(); }
  if (syncRun) { syncAgain = true; return syncRun; }
  const job = () => syncOnce(manual).catch(e => { ghStatus('فشل: ' + e.message + ' بياناتك باقية على هذا الجهاز.'); });
  // نافذتان على الحاسوب نفسه: واحدة فقط تزامن
  syncRun = (navigator.locks ? navigator.locks.request('masari-sync', job) : job()).finally(() => { syncRun = null; if (syncAgain) { syncAgain = false; ghSchedule(1500); } });
  return syncRun;
}
const NOJOURNAL = 'تخزين المتصفح لا يقبل الكتابة، فلم يُرسل شيء.';
function syncLater() { ghStatus('المزامنة مؤجّلة حتى تنهي ما بيدك.'); clearTimeout(ghTimer); ghTimer = setTimeout(() => ghSync(), 20000); }
async function syncOnce(manual) {
  if (manual) ghStatus('جارٍ المزامنة…');
  for (let i = 0; i < 6; i++) {
    try { Object.assign(gh, JSON.parse(localStorage.getItem(GKEY))); } catch (e) { } // قد تكون نافذة أخرى زامنت للتو
    const to = ghTo(), repo = to.repo, moved = () => gh.repo !== to.repo || gh.token !== to.token;
    const rem = await ghRemote(to);
    if (moved()) return ghStatus('تغيّرت إعدادات الربط أثناء المزامنة. لم يُكتب شيء.');
    if (gh.ro) { // جهاز عرض: يقرأ فقط
      if (!rem.data) return ghStatus('لا توجد نسخة على GitHub بعد.');
      if (!MERGE.sameState(syncFull(), rem.data) && !syncBusy()) { syncAdopt(rem.data); syncShow(); }
      gh.last = Date.now(); return ghStatus('جهاز عرض · آخر قراءة ' + syncClock());
    }
    const known = gh.last > 0 && (!gh.baseRepo || gh.baseRepo === repo);
    let base = null;
    if (rem.data) {
      const hist = (rem.data._sync && rem.data._sync.hist) || [];
      if (gh.pend && gh.baseRepo === repo && hist.includes(gh.pend)) { const p = await SDB.get('pend'); if (p && p.id === gh.pend) base = p.data; } // كُتبت نسختنا وضاع الردّ
      if (!base && gh.base && gh.baseRepo === repo) { const b = await SDB.get('b:' + gh.base); if (b) base = b.data; else { const p = await SDB.get('pend'); if (p && p.id === gh.base) base = p.data; } }
      const remote = { ...rem.data }; delete remote._sync;
      const prefer = base || known ? undefined : 'b'; // جهاز يُربط أول مرة: إعداداته الافتراضية لا تغلب
      const changed = !base || !MERGE.sameState(base, remote);
      if (changed && !manual && syncBusy()) return syncLater();
      const before = syncFull();
      if (changed && !MERGE.sameState(before, remote)) {
        const kept = await SDB.snap('قبل الدمج', MERGE.clone(before), MERGE.merge(base, before, remote, prefer).conflicts);
        if (!kept && !base) toast('تنبيه: تعذّر حفظ نسخة سابقة على هذا الجهاز.');
      }
      const id = syncId(); if (!await SDB.put('b:' + id, { data: remote })) throw new Error(NOJOURNAL);
      if (moved()) { SDB.del('b:' + id); return ghStatus('تغيّرت إعدادات الربط أثناء المزامنة. لم يُكتب شيء.'); }
      if (!tabFresh()) { SDB.del('b:' + id); return syncLater(); }
      if (changed && !manual && syncBusy()) { SDB.del('b:' + id); return syncLater(); }
      // من هنا بلا انتظار: S لا يتغيّر بين الدمج والحفظ
      const local = syncFull(), out = MERGE.merge(base, local, remote, prefer).state;
      if (!MERGE.sameState(out, local)) { if (!syncAdopt(out)) throw new Error('لا مساحة للحفظ.'); if (!syncBusy()) syncShow(); toast('وصلت تعديلات من جهاز آخر'); }
      syncBase(id); gh.baseRepo = repo; gh.pend = ''; gh.last = Date.now(); ghSave();
      if (MERGE.sameState(syncFull(), remote)) return ghStatus('كل شيء متزامن ' + syncClock());
    }
    if (!gh.auto && !manual) return ghStatus('تعديلات لم تُرسل بعد.');
    if (!tabFresh()) return syncLater();
    const data = MERGE.clone(syncFull()), id = syncId(), hist = [id].concat((rem.data && rem.data._sync && rem.data._sync.hist) || []).slice(0, 60);
    // أثر دائم قبل الإرسال: بدونه، إن ضاع ردّ الخادم، تُحسب الزيادة نفسها مرتين
    if (!await SDB.put('pend', { id, data })) throw new Error(NOJOURNAL);
    if (moved()) return ghStatus('تغيّرت إعدادات الربط أثناء المزامنة. لم يُكتب شيء.');
    gh.pend = id; gh.baseRepo = repo; if (!ghSave()) throw new Error(NOJOURNAL);
    const body = { message: 'نسخة مساري ' + new Date().toISOString(), content: b64e(JSON.stringify({ ...data, _sync: { v: 1, hist } })) }; if (rem.sha) body.sha = rem.sha;
    const r = await fetch(ghUrl(to), { method: 'PUT', headers: { ...ghHead(to), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 409 || r.status === 422) { await syncWait(400 * (i + 1) + Math.random() * 600); continue; } // جهاز آخر سبقنا: نعيد القراءة والدمج
    if (!r.ok) throw new Error('رُفضت الكتابة (' + r.status + ').');
    if (moved()) return;
    await SDB.put('b:' + id, { data }); syncBase(id); gh.pend = ''; gh.last = Date.now();
    return ghStatus('تمّت المزامنة ' + syncClock());
  }
  throw new Error('جهاز آخر يكتب الآن. أعد المحاولة بعد قليل.');
}
function syncBase(id) { const old = gh.base; gh.base = id; ghSave(); if (old && old !== id) SDB.del('b:' + old); }
const syncId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const syncClock = () => new Date().toLocaleTimeString('ar-u-nu-latn', { hour: '2-digit', minute: '2-digit' });
// الاسمان القديمان: كلاهما اليوم مزامنة بدمج
const ghPush = manual => ghSync(!!manual), ghPull = quiet => ghSync(!quiet);

/* ---------- نافذتان مفتوحتان على الجهاز نفسه (الويب وتطبيق سطح المكتب يتشاركان التخزين) ---------- */
/* كل نسخة تحمل _vv: كم كتابة تشمل من كل نافذة. به نعرف يقينًا، مهما تأخر الحدث أو انقلب ترتيبه، هل النسخة الواصلة
   مشمولة عندنا (تُهمل)، أو تشمل ما عندنا (تُؤخذ)، أو كُتبت بالتوازي (تُدمج من النسخة المشتركة نفسها).
   at: ‏updatedAt وقت كتابتنا؛ إن خالفه فالكاتب إصدار قديم لا يعرف _vv (انظر tabWho). z: وقت آخر «مسح كل شيء». */
const DAY = 864e5, VV0 = { f: 0, n: {} };
const vvAge = id => +id.split('.')[0], vvCnt = (v, id) => vvAge(id) <= v.f ? Infinity : v.n[id] || 0; // f: ما قبله مشمول كله
const vvIds = (a, b) => [...new Set([...Object.keys(a.n), ...Object.keys(b.n)])];
const vvLe = (a, b) => vvIds(a, b).every(i => vvCnt(a, i) <= vvCnt(b, i));
const vvEq = (a, b) => vvLe(a, b) && vvLe(b, a);
const vvMeet = (a, b) => { const o = { f: Math.min(a.f, b.f), n: {} }; vvIds(a, b).forEach(i => { const c = Math.min(vvCnt(a, i), vvCnt(b, i)); if (c && c !== Infinity) o.n[i] = c; }); return o; };
const vvJoin = (a, b) => { const o = { f: Math.max(a.f, b.f), n: {} }; vvIds(a, b).forEach(i => { const c = Math.max(vvCnt(a, i), vvCnt(b, i)); if (c !== Infinity) o.n[i] = c; }); return o; };
const vvSum = v => Object.entries(v.n).reduce((x, [k, y]) => k.includes('~') ? x : x + y, 0);
const tab = { id: '', n: 0, vv: VV0, state: null, text: '', hist: [], inbox: [], olds: {}, z: 0, owed: false, told: false, key: 'u:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) }; // state: ما عندنا بلا التعديلات غير المحفوظة
const tabNew = () => { tab.id = Math.max(Date.now(), tab.vv.f + 1) + '.' + Math.random().toString(36).slice(2, 7); tab.n = 0; };
// الحالة عند متّجه معيّن: محفوظة، أو يُعاد بناؤها من حالتين يجتمعان فيه (يلزم حين يكتب إصدار قديم فوق كتابتنا)
const tabAt = (m, deep = 3) => {
  const h = tab.hist.find(k => vvEq(k.vv, m)); if (h || !deep) return h ? h.state : null;
  const L = tab.hist.filter(k => vvLe(k.vv, m));
  for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) if (vvEq(vvJoin(L[i].vv, L[j].vv), m)) { const b = tabAt(vvMeet(L[i].vv, L[j].vv), deep - 1); if (b) return MERGE.merge(b, L[i].state, L[j].state).state; }
  return null;
};
const tabKeep = (vv, state) => { if (tab.hist.some(h => vvEq(h.vv, vv))) return; tab.hist.push({ vv, state }); if (tab.hist.length > 12) tab.hist.shift(); };
const tabParse = t => { try { const o = JSON.parse(t); return syncValid(o) ? o : null; } catch (e) { return null; } };
const tabHash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
// هوية نسخة: كتبناها نحن، أو كتبها إصدار قديم مفتوح بجانبنا. القديم يعيد كتابة كل ما حمّله عند فتحه، فكل كتابة له تشمل كتاباته السابقة:
// نعدّه نافذة واحدة، عدّادها updatedAt، فتأخذ كل النوافذ الهوية نفسها ولا تُحسب زيادة مرتين.
function tabWho(o) {
  const v = o._vv && o._vv.n ? o._vv : null; if (v && (v.at === undefined || v.at === o.updatedAt)) return { vv: { f: v.f, n: v.n }, z: v.z || 0, old: false };
  const raw = v ? JSON.stringify(v) : '', last = tab.olds[raw], text = JSON.stringify(o), u = o.updatedAt || 0, F = tab.vv.f, d = Math.floor((u || Date.now()) / DAY) * DAY;
  if (last && last.text === text) return last.who;
  const c = !u ? 1 : last && last.u === u ? last.c + 0.001 : u;
  const id = (d <= F && (u > F || !u) ? F + 1 : d) + '.~' + tabHash(u ? raw : text), one = { f: 0, n: { [id]: c } };
  const who = { vv: vvJoin(vvJoin(v || VV0, last && u && u >= last.u ? last.who.vv : VV0), one), z: 0, old: true };
  if (!last || u >= last.u) tab.olds[raw] = { u, c, text, who };
  return who;
}
function tabInit() {
  try { tab.text = localStorage.getItem(KEY) || ''; } catch (e) { }
  const w = tabWho(S); tab.state = MERGE.clone(S); tab.vv = w.vv; tab.z = w.z; tab.hist = []; tabKeep(tab.vv, tab.state);
  SDB.debts().then(L => { // عمل لم يتسع له التخزين قبل الإغلاق
    const M = L.filter(syncValid).map(state => ({ ...tabWho(state), state })); if (!M.length) return;
    tab.inbox.push(...M.filter(x => !tabHas(x))); if (tab.inbox.length) tab.owed = true; else tabSweep(); syncTabAdopt();
  });
}
const tabHas = x => (!x.old && x.z < tab.z) || (x.z <= tab.z && vvLe(x.vv, tab.vv));
const tabSweep = () => { const vv = tab.vv, z = tab.z; return SDB.sweep(o => { const w = tabWho(o); return (!w.old && w.z < z) || vvLe(w.vv, vv); }); }; // ما كُتب فعلًا لا يحتاج نسخة احتياطية
function syncReset() { // «مسح كل شيء»: كل ما كُتب قبله، في أي نافذة أو نسخة احتياطية، صار ملغى
  const t = Math.max(Date.now(), tab.vv.f + 1, ...Object.keys(tab.vv.n).map(vvAge)); tab.vv = { f: t, n: {} }; tab.z = t; tab.state = null; tab.text = ''; tab.hist = []; tab.inbox = []; tab.owed = false;
  return SDB.sweep(() => true);
}
function tabHear(text) { // نسخة وصلت: من حدث أو من قراءة التخزين
  if (!text || text === tab.text) return; const state = tabParse(text); if (!state) return;
  const w = tabWho(state), vv = w.vv;
  if (tabHas(w)) { if (w.old || w.z === tab.z) tabKeep(vv, state); return; }
  if (tab.inbox.some(x => x.z === w.z && vvEq(x.vv, vv))) return;
  tab.inbox.push({ ...w, state });
}
function tabPull() { // يجعل S شاملًا كل ما كتبته النوافذ الأخرى
  let t = null; try { t = localStorage.getItem(KEY); } catch (e) { }
  if (t !== tab.text) { tabHear(t); if (t) tab.text = t; }
  if (!tab.inbox.length) return false;
  if (!tab.state) { tab.state = MERGE.clone(S); tabKeep(tab.vv, tab.state); }
  const L = tab.inbox.splice(0).sort((a, b) => b.z - a.z || vvSum(b.vv) - vvSum(a.vv)); let took = false;
  if (L[0].z > tab.z) { const x = L[0]; S = MERGE.clone(x.state); tab.state = x.state; tab.vv = x.vv; tab.z = x.z; tab.hist = []; tab.owed = false; took = true; } // مُسح كل شيء في نافذة أخرى
  L.forEach(x => { if (x.old || x.z === tab.z) tabKeep(x.vv, x.state); });
  L.forEach(x => {
    if (tabHas(x)) return; took = true; let next = x.state;
    if (!vvLe(tab.vv, x.vv)) {
      const h = tabAt(vvMeet(tab.vv, x.vv));
      next = MERGE.merge(h, tab.state, x.state, h ? undefined : vvSum(tab.vv) >= vvSum(x.vv) ? 'a' : 'b').state; tab.owed = true;
    }
    S = MERGE.sameState(S, tab.state) ? MERGE.clone(next) : MERGE.merge(tab.state, S, next).state;
    tab.vv = vvJoin(tab.vv, x.vv); tab.state = next; tabKeep(tab.vv, next);
  });
  if (took) { S.updatedAt = Math.max(S.updatedAt || 0, tab.state.updatedAt || 0); ensure(); }
  return took;
}
function syncWrite(strict) { // الكتابة الوحيدة في masari.v1
  tabPull(); if (!tab.id || Date.now() - vvAge(tab.id) > DAY || vvAge(tab.id) <= tab.vv.f) tabNew(); // ساعة صُحّحت إلى الوراء لا تجعل كتابتنا تبدو قديمة
  const f = Math.max(tab.vv.f, Date.now() - 8 * DAY), vv = vvJoin({ f, n: { [tab.id]: ++tab.n } }, tab.vv);
  S._vv = { ...vv, at: S.updatedAt, z: tab.z || undefined }; const text = JSON.stringify(S);
  try { localStorage.setItem(KEY, text); } catch (e) {
    if (!tab.told) { tab.told = true; toast('التخزين ممتلئ: لم يُحفظ آخر تعديل بعد. لا تمسح بيانات المتصفح، وصدّر نسخة احتياطية.'); }
    if (!strict) { tab.owed = true; const st = JSON.parse(text); tabKeep(vv, st); SDB.put(tab.key, st); }
    return false;
  }
  tab.vv = vv; tab.state = JSON.parse(text); tab.text = text; tabKeep(vv, tab.state);
  if (tab.owed || tab.told) tabSweep(); tab.owed = tab.told = false; return true;
}
function tabSettle() { // دين للتخزين: دمج أو تعديل لم يُكتب
  if (!tab.owed) return; if (MERGE.sameLoose(S, tabParse(tab.text) || {})) { tab.owed = false; tabSweep(); return; }
  syncWrite();
}
function syncTabAdopt() { if (syncBusy()) return; const took = tabPull(); tabSettle(); if (took) syncShow(); }
const tabFresh = () => { if (!syncBusy()) { syncTabAdopt(); return true; } let t = null; try { t = localStorage.getItem(KEY); } catch (e) { } tabHear(t); return !tab.inbox.some(x => !tabHas(x)); };
addEventListener('storage', e => {
  if (e.key === GKEY && e.newValue) { try { Object.assign(gh, JSON.parse(e.newValue)); } catch (x) { } return; }
  if (e.key !== KEY || !e.newValue) return;
  tabHear(e.newValue); syncTabAdopt();
});
setInterval(() => { if (tab.owed) syncTabAdopt(); }, 15000);
addEventListener('hashchange', () => setTimeout(syncTabAdopt, 0));

/* ---------- متى نزامن ---------- */
const syncTick = min => { if (document.visibilityState === 'visible' && ghReady() && (gh.auto || gh.ro) && Date.now() - gh.last > min) ghSync(); };
addEventListener('online', () => syncTick(0));
setInterval(() => syncTick(290000), 60000);
