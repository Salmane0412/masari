/* مساري — صفحة الأجهزة والنسخ السابقة: حالة المزامنة، جهاز العرض، استرجاع نسخة، التصدير */
(function () {
  'use strict';
  const when = t => new Date(t).toLocaleString('ar-u-nu-latn-ca-gregory', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const count = d => `${(d.faidas || []).length} فائدة · ${((d.tasks || {}).items || []).length} مهمة · ${(d.units || []).filter(u => u.s === 'mem').length} ربعًا محفوظًا`;
  views.sync = () => `<div class="hero-title">الأجهزة والنسخ السابقة</div>
    <p class="sub">الهاتف والمتصفح وتطبيق الحاسوب تقرأ البيانات نفسها. ما تكتبه على جهازين يُجمع، وعند تعارض حقيقي تبقى القيمة الأحدث وتُحفظ الأخرى هنا.</p>
    <div class="card"><b>${ghReady() ? 'هذا الجهاز مربوط' : 'هذا الجهاز غير مربوط'}</b><p class="sub" id="gh-status" role="status">${esc(gh.msg || (ghReady() ? 'جاهز.' : 'اربطه من الإعدادات برمز QR أو رمز الربط.'))}</p>
      <div class="btns">${ghReady() ? '<button class="btn pri" data-sy="now">مزامنة الآن</button>' : ''}<a class="btn" href="#/settings" style="text-decoration:none;color:inherit">إعدادات الربط</a></div></div>
    <label class="check"><input type="checkbox" id="sy-ro" ${gh.ro ? 'checked' : ''}> جهاز عرض فقط (لوحة على الحائط): يقرأ البيانات ولا يكتبها أبدًا</label>
    <div class="btns"><a class="btn" href="#/wall" style="text-decoration:none;color:inherit">فتح شاشة الحائط</a></div>
    <h2>النسخ السابقة على هذا الجهاز</h2>
    <p class="sub">تُحفظ نسخة قبل كل دمج يغيّر بياناتك، وتبقى آخر 12 نسخة.</p>
    <div class="rows" id="sy-list"><div class="empty">جارٍ التحميل…</div></div>
    <h2>التصدير</h2>
    <div class="btns"><button class="btn" data-act="export">نسخة كاملة (JSON)</button><button class="btn" data-sy="csv">جداول Excel (CSV)</button></div>
    <p class="sub">النسخة الكاملة تحوي كل شيء، ومنه ما هو شخصي: لا ترسلها إلى أحد.</p>`;

  let snaps = [];
  async function list() {
    const el = $('#sy-list'); if (!el) return; snaps = await SDB.snaps(); if (!el.isConnected) return;
    el.innerHTML = snaps.map((s, i) => `<button class="row" data-sy="open" data-i="${i}"><span class="main"><span class="t">${when(s.t)}</span><span class="m">${esc(s.why)} · ${count(s.data)}${s.conflicts.length ? ` · تعارض: ${s.conflicts.length}` : ''}</span></span><span class="go">فتح</span></button>`).join('') || '<div class="empty">لا نسخ بعد.</div>';
  }
  const show = v => esc(typeof v === 'object' ? JSON.stringify(v) : String(v)).slice(0, 300);
  function sheet(i) {
    const s = snaps[i]; if (!s) return;
    openSheet(`<h3>${when(s.t)}</h3><p class="sub">${esc(s.why)} · ${count(s.data)}</p>
      ${s.conflicts.length ? `<h2>قيم لم تُعتمد</h2><div class="rows">${s.conflicts.slice(0, 40).map(c => `<div class="row"><span class="main"><span class="m" dir="ltr">${esc(c.p)}</span><span class="t">${show(c.lost)}</span><span class="m">المعتمد: ${show(c.kept)}</span></span></div>`).join('')}</div>` : ''}
      <div class="btns"><button class="btn" data-sy="dl" data-i="${i}">تنزيل</button><button class="btn warn" data-sy="back" data-i="${i}">الرجوع إلى هذه النسخة</button><button class="btn" data-act="close">إغلاق</button></div>`);
  }
  async function csv() {
    try { if (!window.EXPORTER) await loadScript('exporter.js'); } catch (e) { }
    if (!window.EXPORTER || !EXPORTER.bundle) return toast('جداول Excel قيد الإعداد. النسخة الكاملة متاحة الآن.');
    const files = EXPORTER.bundle(S).filter(f => f && f.text);
    openSheet(`<h3>جداول Excel</h3><div class="btns">${files.map((f, i) => `<button class="btn" data-sy="file" data-i="${i}">${esc(f.name)}</button>`).join('') || 'لا بيانات بعد.'}</div>`); csv.files = files;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-sy]'); if (!b) return; const s = snaps[+b.dataset.i];
    switch (b.dataset.sy) {
      case 'now': await ghSync(true); list(); break;
      case 'open': sheet(+b.dataset.i); break;
      case 'dl': download(`masari-${new Date(s.t).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`, JSON.stringify(s.data), 'application/json'); break;
      case 'back': if (confirm('ترجع بياناتك إلى هذه النسخة على كل أجهزتك. تُحفظ النسخة الحالية قبل ذلك. متابعة؟')) { if (!await SDB.snap('قبل الرجوع', syncFull())) return toast('تعذّر حفظ النسخة الحالية، فلم يتغيّر شيء.'); syncAdopt(MERGE.clone(s.data)); save(); closeSheet(); syncShow(); toast('رجعت النسخة'); } break;
      case 'csv': csv(); break;
      case 'file': { const f = csv.files[+b.dataset.i]; download(f.name, f.text, f.type); break; }
    }
  });
  document.addEventListener('change', e => { if (e.target.id !== 'sy-ro') return; gh.ro = e.target.checked; ghSave(); toast(gh.ro ? 'هذا الجهاز يعرض فقط' : 'هذا الجهاز يكتب أيضًا'); e.target.blur(); if (ghReady()) ghSync(true); });
  const on = () => { if (/^#\/sync$/.test(location.hash)) list(); };
  addEventListener('hashchange', () => setTimeout(on, 0)); document.addEventListener('DOMContentLoaded', () => setTimeout(on, 0));
})();
