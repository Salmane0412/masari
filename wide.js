'use strict';
/* مساري — عمودان على الشاشات العريضة: كل عنوان وما تحته كتلة، توضع في العمود الأقصر. الصفحات نفسها لا تتغيّر. */
(function () {
  const mq = matchMedia('(min-width:1240px) and (min-height:521px)');
  const PAGES = ['today', 'settings', 'fin', 'health', 'stats', 'plan', 'sync', 'salat', 'gym', 'study', 'library', 'phone'];
  const view = document.getElementById('view');
  const page = () => (location.hash.replace(/^#\/?/, '') || 'today').split('/');
  function group() {
    const [name, sub] = page(), ok = mq.matches && PAGES.includes(name) && !sub;
    document.body.classList.toggle('twocol', ok);
    if (!ok || view.querySelector(':scope>.cols')) return;
    const kids = [...view.children]; if (kids.length < 4) return;
    let i = 0; while (i < kids.length && /^(hero-title|sub|sess-h|fin-top)$/.test(kids[i].classList[0] || '')) i++;
    const blocks = []; let cur = null;
    kids.slice(i).forEach(k => { if (k.tagName === 'H2' || !cur) blocks.push(cur = []); cur.push([k, k.offsetHeight]); });
    if (blocks.length < 2) return;
    const box = document.createElement('div'), cols = [0, 1].map(() => box.appendChild(document.createElement('div'))), h = [0, 0]; box.className = 'cols';
    blocks.forEach(b => { const n = h[0] <= h[1] ? 0 : 1, s = document.createElement('section'); b.forEach(([k, x]) => { s.appendChild(k); h[n] += x + 12; }); cols[n].appendChild(s); });
    view.appendChild(box);
  }
  new MutationObserver(group).observe(view, { childList: true });
  mq.addEventListener('change', () => { if (!syncBusy()) route(); });
})();
