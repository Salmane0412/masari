'use strict';
/* مساري — المزامنة عبر مستودع GitHub خاص. تُحمَّل قبل app.js وتستعمل دواله (S، ensure، route…) وقت التشغيل فقط.
   المبدأ: نقرأ النسخة البعيدة، ندمجها مع نسخة الجهاز اعتمادًا على آخر نسخة مشتركة (merge.js)، ثم نكتب. لا تحلّ نسخة محلّ أخرى. */
const GKEY = 'masari.gh';
const GDEF = { repo: '', token: '', auto: true, last: 0, msg: '', ro: false, base: '', baseRepo: '', pend: '' };
const gh = (() => { try { return Object.assign({ ...GDEF }, JSON.parse(localStorage.getItem(GKEY))); } catch (e) { return { ...GDEF }; } })();
const ghSave = () => { try { localStorage.setItem(GKEY, JSON.stringify(gh)); } catch (e) { } };
const ghReady = () => gh.repo.includes('/') && gh.token.length > 10;
const b64e = str => { let r = ''; new TextEncoder().encode(str).forEach(x => { r += String.fromCharCode(x); }); return btoa(r); };
const b64d = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, '')), c => c.charCodeAt(0)));
const ghUrl = () => `https://api.github.com/repos/${gh.repo}/contents/masari.json`;
const ghHead = () => ({ Authorization: 'Bearer ' + gh.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });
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

/* صندوق الأفكار محفوظ خارج S: نضمّه إلى ما يُزامَن */
const IKEY = 'masari.ideas';
function syncFull() { const o = { ...S }; try { const a = JSON.parse(localStorage.getItem(IKEY)); if (Array.isArray(a)) o.ideas = a; } catch (e) { } return o; }
function syncAdopt(st) { // يحلّ st محلّ S (يُستدعى حين لا تكون الواجهة مشغولة)
  const o = { ...st }; delete o._sync;
  if (Array.isArray(o.ideas)) { try { localStorage.setItem(IKEY, JSON.stringify(o.ideas)); } catch (e) { } }
  delete o.ideas; const at = o.updatedAt; S = o; ensure(); if (at) S.updatedAt = at;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('التخزين ممتلئ أو محجوب: صدّر نسخة احتياطية.'); return false; }
  return true;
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
async function ghRemote() {
  const r = await fetch(ghUrl(), { headers: ghHead(), cache: 'no-store' });
  if (r.status === 404) return { sha: null, data: null };
  if (r.status === 401 || r.status === 403) throw new Error('الرمز مرفوض أو صلاحياته غير كافية (Contents: قراءة وكتابة).');
  if (!r.ok) throw new Error('ردّ GitHub بالرمز ' + r.status);
  const j = await r.json(); let c = j.content;
  if (!c) { // فوق 1 م.ب لا يعيد GitHub المحتوى هنا
    const q = await fetch(`https://api.github.com/repos/${gh.repo}/git/blobs/${j.sha}`, { headers: ghHead() }); if (!q.ok) throw new Error('تعذّرت قراءة النسخة (' + q.status + ')'); c = (await q.json()).content;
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
async function syncOnce(manual) {
  if (manual) ghStatus('جارٍ المزامنة…');
  for (let i = 0; i < 6; i++) {
    const repo = gh.repo, rem = await ghRemote();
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
      if (!base && gh.base && gh.baseRepo === repo) { const b = await SDB.get('b:' + gh.base); if (b) base = b.data; }
      const remote = { ...rem.data }; delete remote._sync;
      const prefer = base || known ? undefined : 'b'; // جهاز يُربط أول مرة: إعداداته الافتراضية لا تغلب
      const changed = !base || !MERGE.sameState(base, remote);
      if (changed && !manual && syncBusy()) { ghStatus('المزامنة مؤجّلة حتى تنهي ما بيدك.'); clearTimeout(ghTimer); ghTimer = setTimeout(() => ghSync(), 20000); return; }
      const before = syncFull();
      if (changed && !MERGE.sameState(before, remote)) {
        const kept = await SDB.snap('قبل الدمج', MERGE.clone(before), MERGE.merge(base, before, remote, prefer).conflicts);
        if (!kept && !base) toast('تنبيه: تعذّر حفظ نسخة سابقة على هذا الجهاز.');
      }
      const id = syncId(); await SDB.put('b:' + id, { data: remote });
      if (changed && !manual && syncBusy()) { SDB.del('b:' + id); clearTimeout(ghTimer); ghTimer = setTimeout(() => ghSync(), 20000); return; }
      // من هنا بلا انتظار: S لا يتغيّر بين الدمج والحفظ
      const local = syncFull(), out = MERGE.merge(base, local, remote, prefer).state;
      if (!MERGE.sameState(out, local)) { if (!syncAdopt(out)) throw new Error('لا مساحة للحفظ.'); if (!syncBusy()) syncShow(); toast('وصلت تعديلات من جهاز آخر'); }
      syncBase(id); gh.baseRepo = repo; gh.pend = ''; gh.last = Date.now(); ghSave();
      if (MERGE.sameState(syncFull(), remote)) return ghStatus('كل شيء متزامن ' + syncClock());
    }
    if (!gh.auto && !manual) return ghStatus('تعديلات لم تُرسل بعد.');
    const data = MERGE.clone(syncFull()), id = syncId(), hist = [id].concat((rem.data && rem.data._sync && rem.data._sync.hist) || []).slice(0, 60);
    await SDB.put('pend', { id, data }); gh.pend = id; gh.baseRepo = repo; ghSave();
    const body = { message: 'نسخة مساري ' + new Date().toISOString(), content: b64e(JSON.stringify({ ...data, _sync: { v: 1, hist } })) }; if (rem.sha) body.sha = rem.sha;
    const r = await fetch(ghUrl(), { method: 'PUT', headers: { ...ghHead(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 409 || r.status === 422) { await syncWait(400 * (i + 1) + Math.random() * 600); continue; } // جهاز آخر سبقنا: نعيد القراءة والدمج
    if (!r.ok) throw new Error('رُفضت الكتابة (' + r.status + ').');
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
let tabOther = null; // { base, other } : كتبت نافذة أخرى ونحن مشغولون
function syncBeforeSave() { if (!tabOther) return; const o = tabOther; tabOther = null; const at = S.updatedAt; S = MERGE.merge(o.base, S, o.other).state; ensure(); S.updatedAt = at; }
function syncTabAdopt() { if (!tabOther || syncBusy()) return; const o = tabOther; tabOther = null; S = MERGE.merge(o.base, S, o.other).state; ensure(); syncShow(); }
addEventListener('storage', e => {
  if (e.key === GKEY && e.newValue) { try { Object.assign(gh, JSON.parse(e.newValue)); } catch (x) { } return; }
  if (e.key !== 'masari.v1' || !e.newValue) return;
  let other, base; try { other = JSON.parse(e.newValue); base = JSON.parse(e.oldValue); } catch (x) { return; }
  if (!syncValid(other)) return;
  tabOther = { base: tabOther ? tabOther.base : (syncValid(base) ? base : null), other };
  syncTabAdopt();
});
addEventListener('hashchange', () => setTimeout(syncTabAdopt, 0));

/* ---------- متى نزامن ---------- */
const syncTick = min => { if (document.visibilityState === 'visible' && ghReady() && (gh.auto || gh.ro) && Date.now() - gh.last > min) ghSync(); };
addEventListener('online', () => syncTick(0));
setInterval(() => syncTick(290000), 60000);
