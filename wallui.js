/* مساري — شاشة الحائط: لوحة كبيرة للقراءة من بعيد (تابلت، Home Assistant). تُفتح بـ #/wall
   لا تعرض المال ولا الصحة ولا أي متابعة خاصة. المهام مخفية إلى أن تُظهرها: قد يراها الزائر. */
(function () {
  'use strict';
  const K = 'masari.wall', cfg = () => { try { return Object.assign({ hifz: true, tasks: false }, JSON.parse(localStorage.getItem(K))); } catch (e) { return { hifz: true, tasks: false }; } };
  const FARD = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
  const clock = () => { const n = new Date(); return `${pad(n.getHours())}:${pad(n.getMinutes())}`; };
  const left = m => m >= 60 ? `${Math.floor(m / 60)} س ${m % 60} د` : `${m} د`;
  const verse = r => { const a = Q.ayas[r[0]], b = Q.ayas[r[1]]; return a[0] === b[0] ? `${CH[a[0]].ar}: من الآية ${a[1]} إلى ${b[1]}` : `من ${CH[a[0]].ar} ${a[1]} إلى ${CH[b[0]].ar} ${b[1]}`; };

  function hifz() {
    let main = '', note = '';
    if (window.WIRD && S.wird && Number.isInteger(S.wird.pos)) {
      const s = WIRD.status(S.wird, S.prog.start, todayStr());
      if (s.end) main = 'اكتمل البرنامج'; else { main = verse(s.day.n); if (s.day.c) note = 'مراجعة: ' + verse(s.day.c); }
    } else { const P = plan(); main = P.newList.length ? UI[P.newList[0]].label : 'لا حفظ جديدًا اليوم'; note = P.revList.length ? `مراجعات اليوم: ${P.revList.length}` : ''; }
    return `<section class="wl-card"><h2>ورد اليوم</h2><div class="wl-main ar">${main}</div>${note ? `<div class="wl-note">${note}</div>` : ''}</section>`;
  }
  function tasks() {
    const t = todayStr(), b = TASKS.buckets(TASKS.ensure(S.tasks ? MERGE.clone(S.tasks) : null), t), L = b.late.concat(b.today);
    return `<section class="wl-card"><h2>مهام اليوم · ${L.length}</h2>${L.length ? `<ul>${L.slice(0, 6).map(x => `<li>${x.time ? `<b>${x.time}</b> ` : ''}${esc(x.t)}</li>`).join('')}</ul>` : '<div class="wl-note">لا مهام اليوم</div>'}</section>`;
  }
  views.wall = () => {
    const c = cfg(), nx = window.salatNext ? salatNext() : null, h = window.FIN && FIN.hijri ? FIN.hijri(todayStr()) : null;
    return `<div class="wall"><div class="wl-head"><div class="wl-clock" id="wl-clock">${clock()}</div><div class="wl-date">${fmtD(todayStr(), { weekday: 'long', day: 'numeric', month: 'long' })}${h && h.text ? `<br>${esc(h.text)}` : ''}</div>
      ${nx ? `<div class="wl-next"><span>الصلاة القادمة</span><b>${PRAYER.NAMES[nx.k]} ${nx.at}</b><span>بعد ${left(nx.left)}</span></div>` : ''}</div>
      ${nx ? `<div class="wl-salat">${FARD.map(([k, n]) => `<div class="${nx.k === k ? 'on' : ''}"><span>${n}</span><b>${nx.t[k]}</b></div>`).join('')}</div>` : ''}
      <div class="wl-cards">${c.hifz ? hifz() : ''}${c.tasks ? tasks() : ''}</div>
      <details class="wl-set"><summary>ما يظهر هنا</summary><label class="check"><input type="checkbox" data-wl="hifz" ${c.hifz ? 'checked' : ''}> ورد اليوم</label><label class="check"><input type="checkbox" data-wl="tasks" ${c.tasks ? 'checked' : ''}> مهام اليوم</label>
        ${ghReady() ? '' : '<p class="sub">هذه الشاشة غير مربوطة ببياناتك: اربطها من الإعدادات.</p>'}<div class="btns"><a class="btn" href="#/sync">الربط والأجهزة</a><a class="btn" href="#/today">الخروج</a></div></details></div>`;
  };
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.wl; if (!k) return; const c = cfg(); c[k] = e.target.checked; localStorage.setItem(K, JSON.stringify(c)); e.target.blur(); route(); });

  let lock = null, min = '';
  const isWall = () => /^#\/wall$/.test(location.hash);
  async function awake() { try { if (isWall() && !lock && navigator.wakeLock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } else if (!isWall() && lock) lock.release(); } catch (e) { lock = null; } }
  function on() { document.documentElement.classList.toggle('iswall', isWall()); awake(); }
  setInterval(() => { if (!isWall()) return; const c = clock(); if (c === min) return; min = c; if (document.querySelector('.wl-set[open]')) { const el = $('#wl-clock'); if (el) el.textContent = c; } else route(); awake(); }, 1000);
  addEventListener('hashchange', on); document.addEventListener('visibilitychange', awake); on();
})();
