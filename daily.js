/* مساري — السجل اليومي */
(function (root) {
  'use strict';
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const clock = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : null;
  const minutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  const energyValue = n => Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
  const noteValue = value => typeof value === 'string' ? value.trim() || null : null;
  const dayValue = value => ({
    bed: clock(value?.bed), wake: clock(value?.wake), energy: energyValue(value?.energy),
    note: noteValue(value?.note), done: record(value?.done) ? { ...value.done } : {},
  });
  const filled = day => [day.bed, day.wake, day.energy, day.note].some(v => v !== null);

  function dayTime(day) {
    const ms = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day + 'T00:00:00Z') : NaN;
    if (!Number.isFinite(ms) || day.startsWith('0000-') || new Date(ms).toISOString().slice(0, 10) !== day) {
      throw new RangeError('تاريخ غير صالح');
    }
    return ms;
  }

  const ensure = D => ({ v: 1, days: record(D?.days) ? { ...D.days } : {} });

  function set(D, today, patch) {
    dayTime(today);
    const next = ensure(D);
    const row = dayValue(next.days[today]);
    for (const key of ['bed', 'wake']) {
      if (!own(patch, key)) continue;
      const value = patch[key];
      if (value != null && value !== '' && !clock(value)) throw new RangeError('وقت غير صالح');
      row[key] = clock(value);
    }
    if (own(patch, 'energy')) {
      const value = patch.energy;
      if (value != null && energyValue(value) === null) throw new RangeError('الطاقة بين 1 و5');
      row.energy = energyValue(value);
    }
    if (own(patch, 'note')) row.note = noteValue(patch.note);
    if (record(patch.done)) row.done = { ...row.done, ...patch.done };
    if (filled(row) || Object.keys(row.done).length) next.days[today] = row;
    else delete next.days[today];
    return next;
  }

  function sleepMinutes(bed, wake, offsetChange = 0) {
    if (!clock(bed) || !clock(wake) || !Number.isInteger(offsetChange)) return null;
    const duration = (minutes(wake) - minutes(bed) + 1440) % 1440 - offsetChange;
    return duration >= 0 ? duration : null;
  }

  const mean = values => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  function bedtimeSpread(times) {
    if (times.length < 2) return null;
    times.sort((a, b) => a - b);
    let largestGap = 1440 + times[0] - times.at(-1);
    for (let i = 1; i < times.length; i++) largestGap = Math.max(largestGap, times[i] - times[i - 1]);
    return 1440 - largestGap;
  }

  function week(D, start) {
    const first = dayTime(start);
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(first + i * 86_400_000).toISOString().slice(0, 10);
      const entry = dayValue(D?.days?.[date]);
      return { date, ...entry, sleep: sleepMinutes(entry.bed, entry.wake) };
    });
    return {
      start, days, filled: days.filter(filled).length,
      avgSleep: mean(days.map(d => d.sleep).filter(n => n !== null)),
      avgEnergy: mean(days.map(d => d.energy).filter(n => n !== null)),
      bedSpread: bedtimeSpread(days.filter(d => d.bed !== null).map(d => minutes(d.bed))),
    };
  }

  function summary(D, start) {
    const w = week(D, start);
    const sleep = w.avgSleep === null ? 'لا توجد مدة نوم مسجّلة.' : 'متوسط مدة النوم ' + Math.round(w.avgSleep) + ' دقيقة.';
    const entries = w.filled ? 'سُجّلت بيانات ' + w.filled + ' من أصل 7 أيام.' : 'لا توجد بيانات يومية مسجّلة لهذا الأسبوع.';
    return [sleep, entries];
  }

  const api = { ensure, set, sleepMinutes, week, summary };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DAILY = api;
})(typeof window !== 'undefined' ? window : globalThis);
