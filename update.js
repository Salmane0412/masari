'use strict';
/* مساري — وصول التحديثات: الفتح فوري من الذاكرة، والنسخة الجديدة تُجلب في الخلفية ثم تُطبَّق في لحظة هادئة (عند الفتح أو عند مغادرة الشاشة). */
(function () {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  const sw = navigator.serviceWorker, had = !!sw.controller;
  let reg = null, stale = false, touched = false, asked = 0;
  const calm = () => { try { return (!touched || document.hidden) && !syncBusy() && !(typeof aud !== 'undefined' && aud && aud.on); } catch (e) { return false; } };
  function apply() {
    if (!calm()) return;
    if (reg && reg.waiting && had) { reg.waiting.postMessage('skip'); return; } // يتبعه controllerchange
    if (!stale) return;
    try { if (Date.now() - (+sessionStorage.getItem('masari.rl') || 0) < 15000) return; sessionStorage.setItem('masari.rl', Date.now()); } catch (e) { return; }
    stale = false; location.reload();
  }
  sw.addEventListener('controllerchange', () => { if (!had) return; stale = true; apply(); });
  sw.addEventListener('message', e => { if (e.data === 'updated') { stale = true; apply(); } });
  ['pointerdown', 'keydown'].forEach(n => addEventListener(n, () => { touched = true; }, true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) touched = false; apply(); if (!document.hidden) look(); });
  function look() { // تطبيق الهاتف قد يبقى مفتوحًا أيامًا: نسأل بأنفسنا
    if (!reg || Date.now() - asked < 36e5) return; asked = Date.now(); reg.update().catch(() => { });
    let last = 0; try { last = +localStorage.getItem('masari.chk') || 0; } catch (e) { }
    if (had && sw.controller && Date.now() - last > 6 * 36e5) { try { localStorage.setItem('masari.chk', Date.now()); } catch (e) { } sw.controller.postMessage('check'); }
  }
  addEventListener('load', () => sw.register('sw.js').then(r => {
    reg = r; r.addEventListener('updatefound', () => { const w = r.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') apply(); }); });
    apply(); setTimeout(look, 4000); setInterval(() => { apply(); look(); }, 60000);
  }).catch(() => { }));
  // التلوين جاهز قبل أن يُفتح المصحف
  addEventListener('load', () => setTimeout(() => { try { tjLoad(); } catch (e) { } }, 2500));
})();
