/* مساري — جلسة تثبيت قصيرة للآيات */
(function () {
  'use strict';
  const W = window.WEAK;
  const title = '<div class="hero-title">جلسة تثبيت الآيات</div>';
  let active = null;

  function current() {
    const day = todayStr();
    if (active?.day === day) return active;
    const errors = Object.fromEntries(Object.entries(S.errors || {}).filter(([g]) => Q.ayas[g]));
    const { choices, groups } = W.session(errors, day, 5);
    if (!choices.length) { active = null; return null; }
    return active = { day, choices: choices.sort((a, b) => a.g - b.g), groups, index: 0 };
  }

  const rangeLabel = ({ from, to }) => from === to ? refOf(from) : `من ${refOf(from)} إلى ${refOf(to)}`;

  views.weak = () => {
    const session = current();
    if (!session) return `<section dir="rtl">${title}<div class="empty">لا توجد آيات تحتاج إلى تثبيت اليوم.</div></section>`;
    const { choices, groups, index } = session;
    const choice = choices[index];
    if (!choice) return `<section dir="rtl">${title}<div class="note">أتممتَ الجلسة.</div>
      <button type="button" class="btn pri block" data-weak="again">جلسة أخرى</button></section>`;

    return `<section dir="rtl">${title}
      <div class="card">
        <div class="sub">الآية ${index + 1} من ${choices.length}</div>
        <div class="row"><span class="main"><b class="t ar">${esc(refOf(choice.g))}</b><span class="m">${esc(choice.reason)}</span></span></div>
        <button type="button" class="btn pri block" data-weak="open" data-g="${choice.g}">افتح الآية في المصحف</button>
        <div class="btns" style="margin-top:10px">
          <button type="button" class="btn" data-weak="ok" data-g="${choice.g}">قرأتُها صحيحًا</button>
          <button type="button" class="btn" data-weak="fail" data-g="${choice.g}">أحتاج إلى مراجعتها</button>
        </div>
      </div>
      <details class="more"><summary>مقاطع الجلسة</summary>
        <div class="rows">${groups.map(group => `<div class="row"><span class="main">${esc(rangeLabel(group))}</span></div>`).join('')}</div>
      </details></section>`;
  };

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-weak]');
    if (!button) return;
    const session = current();
    if (!session) return;

    const { weak, g } = button.dataset;
    const choice = session.choices[session.index];
    if (weak === 'again' && !choice) {
      active = null;
      route();
      return;
    }
    if (!choice || g !== String(choice.g)) return;
    if (weak === 'open') { mpGo(pageOfG(choice.g), choice.g); return; }
    if (weak === 'ok') {
      const error = S.errors?.[choice.g];
      if (error) {
        noteOk(choice.g);
        error.lastOk = session.day;
        save();
      }
    } else if (weak === 'fail') {
      noteError(choice.g);
      save();
    } else return;
    session.index++;
    route();
  });
})();
