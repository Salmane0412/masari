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
    snaps: () => run('snap', 'readonly', s => s.getAll()).then(a => a.reverse(), () => []),
    async snap(why, data, conflicts) {
      let t = Date.now(); const all = await this.snaps(); if (all[0] && all[0].t >= t) t = all[0].t + 1;
      const ok = await run('snap', 'readwrite', s => s.put({ t, why, data, conflicts: conflicts || [] })).then(() => true, () => false);
      const old = all.slice(11); if (ok && old.length) await run('snap', 'readwrite', s => { old.forEach(x => s.delete(x.t)); }).catch(() => { });
      return ok;
    }
  };
})();

function syncFull() { if (window.IDEAS) IDEAS.list(); const o = { ...S }; delete o._rev; delete o._par; return o; } // list() تنقل الأفكار القديمة إلى S إن وُجدت
function syncAdopt(st) { // يحلّ st محلّ S (يُستدعى حين لا تكون الواجهة مشغولة)
  const o = { ...st }; delete o._sync;
  const at = o.updatedAt; S = o; ensure(); if (at) S.updatedAt = at;
  return syncWrite();
}
const syncValid = o => !!(o && o.settings && Array.isArray(o.units) && o.units.length === NQ);
// بعد مسح الجهاز أو بذره من جديد: لا يُفهم الفراغ على أنه حذف
function syncForget(fresh) { gh.base = ''; gh.pend = ''; if (fresh) gh.last = 0; ghSave(); }
// لا نبدّل البيانات تحت يد المستخدم: تلاوة، اختبار، ورقة مفتوحة، كتابة
function syncBusy() {
  const a = document.activeElement, h = location.hash;
  return !$('#sheet').hidden || fol.on || foc.on || (quiz && !quiz.done) || /^#\/(s|gymsess|quiz|focus)(\/|$)/.test(h) || !!(a && a.closest && a.closest('#view') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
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
/* كل حفظ يحمل رقمه (_rev) ورقم النسخة التي بُني عليها (_par): بذلك نميّز كتابة لاحقة من كتابة متزامنة لم ترَ ما كتبه غيرها. */
const tab = { rev: '', text: '', seen: new Map(), other: null }; // other: { base, state, rev, mixed } نسخة نافذة أخرى تنتظر الدمج
const tabSee = (rev, text) => { if (!rev) return; tab.seen.set(rev, text); if (tab.seen.size > 8) tab.seen.delete(tab.seen.keys().next().value); };
const tabParse = t => { try { const o = JSON.parse(t); return syncValid(o) ? o : null; } catch (e) { return null; } };
function tabInit() { try { tab.text = localStorage.getItem(KEY) || ''; } catch (e) { } tab.rev = S._rev || ''; tabSee(tab.rev, tab.text); }
function tabHear(text, oldText) {
  if (!text || text === tab.text) return; const st = tabParse(text); if (!st || (st._rev && tab.seen.has(st._rev))) return;
  const p = tab.other;
  if (p && st._par && st._par === p.rev) { p.state = st; p.rev = st._rev; }
  else if (p) { p.state = MERGE.merge(p.base, p.state, st).state; p.rev = ''; p.mixed = true; }
  else {
    const direct = !!st._par && st._par === tab.rev, from = st._rev ? tab.seen.get(st._par) : oldText;
    tab.other = { base: from ? tabParse(from) : null, state: st, rev: st._rev || '', mixed: !direct && !!st._rev };
  }
  tabSee(st._rev, text);
  tab.last = { rev: st._rev || '', text };
}
// يقرأ ما في التخزين الآن: الحدث قد يتأخر عن الكتابة
function tabPeek() { let t = null; try { t = localStorage.getItem(KEY); } catch (e) { } tabHear(t); }
function tabTake() {
  const p = tab.other; if (!p) return false; tab.other = null; const at = S.updatedAt;
  S = MERGE.merge(p.base, S, p.state).state; ensure(); S.updatedAt = Math.max(at || 0, p.state.updatedAt || 0);
  tab.rev = tab.last.rev; tab.text = tab.last.text; S._rev = tab.rev;
  return p.mixed && !MERGE.sameLoose(S, tabParse(tab.text) || {}); // في التخزين نقص: يجب أن نكتب
}
function syncWrite() { // الكتابة الوحيدة في masari.v1
  tabPeek(); if (tab.other) tabTake();
  const rev = syncId(); S._par = tab.rev; S._rev = rev; const text = JSON.stringify(S);
  try { localStorage.setItem(KEY, text); } catch (e) { S._rev = tab.rev; toast('التخزين ممتلئ أو محجوب: صدّر نسخة احتياطية.'); return false; }
  tab.rev = rev; tab.text = text; tabSee(rev, text); return true;
}
function syncTabAdopt() { if (!tab.other || syncBusy()) return; if (tabTake()) syncWrite(); syncShow(); }
const tabFresh = () => { tabPeek(); syncTabAdopt(); return !tab.other; }; // S يشمل كل ما كتبته النوافذ الأخرى
addEventListener('storage', e => {
  if (e.key === GKEY && e.newValue) { try { Object.assign(gh, JSON.parse(e.newValue)); } catch (x) { } return; }
  if (e.key !== KEY || !e.newValue) return;
  tabHear(e.newValue, e.oldValue); syncTabAdopt();
});
addEventListener('hashchange', () => setTimeout(syncTabAdopt, 0));

/* ---------- متى نزامن ---------- */
const syncTick = min => { if (document.visibilityState === 'visible' && ghReady() && (gh.auto || gh.ro) && Date.now() - gh.last > min) ghSync(); };
addEventListener('online', () => syncTick(0));
setInterval(() => syncTick(290000), 60000);
