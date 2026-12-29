/* مساري — ورد اليوم: «من آية إلى آية»، وبلمسة يفتح المصحف في الموضع.
 * الموضع هنا للعرض فقط: لا يسجّل أرباعًا محفوظة ولا يغيّر شرط فتح الهاتف (dayState). */
(function () {
  'use strict';
  const W = window.WIRD;
  const D = () => { S.wird = S.wird || {}; const w = S.wird; if (w.track !== 1) w.track = 2; if (!Number.isInteger(w.pos)) w.pos = null; w.log = w.log || {}; return w; };
  const st = () => W.status(D(), S.prog.start, todayStr());
  const txt = r => { const [c, a] = Q.ayas[r[0]], [d, b] = Q.ayas[r[1]]; return c === d ? `${CH[c].ar}: من الآية ${a} إلى ${b}` : `من ${CH[c].ar} ${a} إلى ${CH[d].ar} ${b}`; };
  const pages = r => { const n = pageOfG(r[1]) - pageOfG(r[0]) + 1; return n === 1 ? `صفحة ${pageOfG(r[0])}` : `الصفحات ${pageOfG(r[0])}–${pageOfG(r[1])}`; };
  let open = null;
  const line = (k, title, r, done) => r ? `<div class="wline${done ? ' done' : ''}"><button class="wopen" data-wd="open" data-a="${r[0]}" data-b="${r[1]}"><span class="m">${title}</span><b class="ar">${txt(r)}</b><span class="m">${pages(r)} · افتح المصحف ‹</span></button>${k ? `<button class="tchk" data-wd="chk" data-k="${k}" aria-label="${title}: تمّت" aria-pressed="${!!done}"><i></i></button>` : ''}</div>` : '';

  window.wirdHtml = () => {
    const s = st(), w = D(), log = w.log[todayStr()] || {};
    if (s.end) return `<div class="card wird"><b>أتممتَ البرنامج. بارك الله فيك.</b><div class="btns"><button class="btn" data-wd="pos">غيّر موضعي</button><a class="btn" href="#/mushaf" data-wd="free">المصحف</a></div></div>`;
    const note = s.kind === 'rev' ? 'الجمعة: استدراك وتثبيت' : s.kind === 'tath' ? 'السبت: ' + esc(s.sat || 'تثبيت أو اختبار') : '';
    const head = !s.known ? 'مقرر البرنامج اليوم' : s.ahead ? 'أتممتَ مقرر اليوم. زيادة إن شئت' : 'وردك الآن';
    const showNew = s.known || s.kind === 'mem';
    return `<div class="card wird">
      ${note ? `<div class="sub">${note}</div>` : ''}
      ${showNew ? line('', head, s.day.n) : ''}
      ${s.known ? `<button class="btn pri block" data-wd="done">أتممتُ هذا المقطع ✓</button>` : `<button class="btn pri block" data-wd="pos">أين وصلتُ في البرنامج؟</button>`}
      ${s.known && s.late && s.kind === 'mem' && s.dueDay.n ? `<div class="sub">في البرنامج اليوم: ${txt(s.dueDay.n)}</div>` : ''}
      ${log.n ? `<div class="sub">أنجزتَ اليوم: ${log.n === 1 ? 'مقطعًا واحدًا' : log.n === 2 ? 'مقطعين' : log.n + (log.n > 10 ? ' مقطعًا' : ' مقاطع')} ✓ · زد إن شئت</div>` : ''}
      ${showNew ? line('c', 'مراجعة قريبة', s.day.c, log.c) + line('f', 'مراجعة بعيدة', s.day.f, log.f) : ''}
      <div class="btns"><a class="btn" href="#/mushaf" data-wd="free">📖 المصحف</a>${s.known ? '<button class="btn" data-wd="pos">غيّر موضعي</button>' : ''}</div></div>`;
  };

  // شريط الورد داخل المصحف
  window.wirdBar = (g0, g1) => {
    if (!open || g1 < open[0] || g0 > open[1]) return '';
    const p0 = pageOfG(open[0]), p1 = pageOfG(open[1]), p = pageOfG(g0);
    return `<div class="note wbar"><b>${txt(open)}</b>${p1 > p0 ? ` · ${Math.max(1, p - p0 + 1)} / ${p1 - p0 + 1}` : ''} <a class="hlink" href="#/today">اليوم</a></div>`;
  };
  window.wirdMark = () => { if (!open) return; document.querySelectorAll('#mp-page-box .verse').forEach(el => { const g = +el.dataset.v; el.classList.toggle('offw', g < open[0] || g > open[1]); }); };

  function posSheet() {
    const w = D(), s = st(), L = W.days(w.track); let last = '';
    const opts = L.map((d, i) => { if (!d.n) return ''; const c = CH[Q.ayas[d.n[0]][0]].ar, h = c !== last ? `${last ? '</optgroup>' : ''}<optgroup label="${c}">` : ''; last = c; return `${h}<option value="${i}"${i === s.i ? ' selected' : ''}>${txt(d.n)}</option>`; }).join('') + '</optgroup>';
    openSheet(`<h3>أين وصلت؟</h3>
      <div class="field"><span class="flabel">البرنامج</span><div class="seg full" role="group"><button data-wd="track" data-t="2" aria-pressed="${w.track === 2}">ربعان يوميًا</button><button data-wd="track" data-t="1" aria-pressed="${w.track === 1}">ربع يوميًا</button></div></div>
      <label class="field"><span>أول مقطع لم تحفظه بعد</span><select id="wd-pos">${opts}</select></label>
      <div class="btns"><button class="btn pri" data-wd="save">حفظ الموضع</button><button class="btn" data-act="close">إلغاء</button></div>`);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-wd]'); if (!b) return;
    const a = b.dataset.wd, w = D(), t = todayStr();
    if (a === 'open') { open = [+b.dataset.a, +b.dataset.b]; mpGo(pageOfG(open[0]), open[0]); }
    else if (a === 'free') open = null;
    else if (a === 'pos') posSheet();
    else if (a === 'save') { w.pos = +$('#wd-pos').value; save(); closeSheet(); route(); toast('حُفظ موضعك'); }
    else if (a === 'track') { const T = +b.dataset.t; if (T === w.track) return; if (w.pos !== null) { const d = W.days(w.track)[w.pos]; w.pos = d && d.n ? W.find(T, d.n[0]) : null; } w.track = T; save(); route(); posSheet(); }
    else if (a === 'done') { w.pos = W.next(w.track, st().i + 1); w.log[t] = w.log[t] || {}; w.log[t].n = (w.log[t].n || 0) + 1; w.log[t].c = w.log[t].f = 0; save(); route(); toast('أحسنت. هذا هو المقطع التالي.'); }
    else if (a === 'chk') { const L = w.log[t] = w.log[t] || {}; L[b.dataset.k] = L[b.dataset.k] ? 0 : 1; save(); route(); }
  });
})();
