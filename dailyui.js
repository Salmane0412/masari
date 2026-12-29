/* مساري — السجل اليومي */
(function () {
  'use strict';
  const D = window.DAILY;
  const prayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const sunday = date => addDays(date, -parseD(date).getDay());
  const shown = value => value == null ? '—' : value;

  function recorded(date) {
    const prayer = S.salat?.log?.[date];
    const total = prayer && prayers.some(k => Object.prototype.hasOwnProperty.call(prayer, k))
      ? prayers.filter(k => prayer[k]).length + '/5'
      : null;
    const gym = S.gym?.logs?.some(log => log.d === date) || S.health?.done?.[date] ? 'سُجِّل' : null;
    const memorized = Object.values(S.prog?.done || {}).filter(item => item.d === date).length
      + (S.prog?.extra || []).filter(item => item.d === date).reduce((n, item) => n + item.n, 0);
    return { total, gym, memorized: memorized ? memorized + ' ربع' : null };
  }

  views.daily = () => {
    const date = todayStr(), start = sunday(date);
    const week = D.week(S.daily, start), day = week.days.find(d => d.date === date);
    const { total, gym, memorized } = recorded(date);
    const time = (name, label) => '<label class="field"><span>' + label + '</span><input type="time" name="' + name + '" value="' + esc(day[name] ?? '') + '"></label>';
    const energy = [1, 2, 3, 4, 5].map(i => '<option value="' + i + '"' + (day.energy === i ? ' selected' : '') + '>' + i + '</option>').join('');
    const overview = D.summary(S.daily, start);
    if (week.bedSpread !== null) overview.push('فارق أوقات النوم ' + week.bedSpread + ' دقيقة.');
    if (week.avgEnergy !== null) overview.push('متوسط الطاقة ' + Math.round(week.avgEnergy * 10) / 10 + ' من 5.');
    const summary = overview.join(' ');
    const rows = week.days.map(d => '<div class="row"><span class="main"><bdi class="t">' + esc(d.date) + '</bdi></span><span class="m">' +
      (d.sleep === null ? '—' : esc(d.sleep) + ' دقيقة') + '</span></div>').join('');
    return '<section dir="rtl"><div class="hero-title">السجل اليومي</div>' +
      '<form class="card" data-daily="entry"><div class="two">' + time('bed', 'وقت النوم') + time('wake', 'وقت الاستيقاظ') + '</div>' +
      '<label class="field"><span>الطاقة</span><select name="energy"><option value="">—</option>' + energy + '</select></label>' +
      '<label class="field"><span>ملاحظة (اختيارية)</span><textarea name="note" rows="2">' + esc(day.note ?? '') + '</textarea></label>' +
      '<button class="btn pri block" type="submit">حفظ اليوم</button></form>' +
      '<div class="kpis"><div class="kpi"><b>' + esc(shown(total)) + '</b><span>الصلوات</span></div>' +
      '<div class="kpi"><b>' + esc(shown(gym)) + '</b><span>الرياضة</span></div>' +
      '<div class="kpi"><b>' + esc(shown(memorized)) + '</b><span>الحفظ</span></div></div>' +
      '<details class="more"><summary>هذا الأسبوع</summary><p class="sub">' + esc(summary) + '</p><div class="rows">' + rows + '</div></details></section>';
  };

  document.addEventListener('submit', event => {
    const form = event.target;
    if (form.dataset?.daily !== 'entry') return;
    event.preventDefault();
    const fields = form.elements;
    let next;
    try {
      next = D.set(S.daily, todayStr(), {
        bed: fields.bed.value, wake: fields.wake.value,
        energy: fields.energy.value ? Number(fields.energy.value) : null,
        note: fields.note.value,
      });
    } catch (e) { toast(e.message); return; }
    if (JSON.stringify(next) === JSON.stringify(D.ensure(S.daily))) return;
    S.daily = next;
    save();
    route();
    toast('حُفظ إدخال اليوم');
  });
})();
