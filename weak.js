/* مساري — اختيار آيات لجلسة تثبيت قصيرة */
(function (root) {
  'use strict';

  const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;

  function rank(errors, today) {
    const choices = [];
    for (const [key, record] of Object.entries(errors || {})) {
      const g = Number(key);
      if (!Number.isSafeInteger(g) || g < 0 || String(g) !== key) continue;

      const n = record?.n;
      const ok = Number.isSafeInteger(record?.ok) && record.ok >= 0 ? record.ok : null;
      // Même seuil de sortie que les « مواضع التثبيت ».
      if (!Number.isSafeInteger(n) || n <= 2 * (ok ?? 0)) continue;

      const last = date(record.last);
      const lastOk = date(record.lastOk);
      const count = `عدد الأخطاء: ${n}`;
      const reason = last === null ? count : `${count}، آخر خطأ ${last === today ? 'اليوم' : last}`;
      choices.push({ g, n, ok, last, lastOk, reason });
    }

    return choices.sort((a, b) =>
      b.n - a.n ||
      (a.last === b.last ? 0 : (a.last ?? '') < (b.last ?? '') ? 1 : -1) ||
      (a.ok ?? 0) - (b.ok ?? 0) ||
      a.g - b.g
    );
  }

  function session(errors, today, max) {
    const limit = Number.isFinite(max) ? Math.max(0, Math.floor(max)) : 0;
    if (limit === 0) return { choices: [], groups: [] };
    const choices = rank(errors, today).filter(choice => choice.lastOk === null || choice.lastOk !== today).slice(0, limit);
    const groups = [];
    for (const g of choices.map(choice => choice.g).sort((a, b) => a - b)) {
      const group = groups[groups.length - 1];
      if (group && g === group.to + 1) group.to = g;
      else groups.push({ from: g, to: g });
    }
    return { choices, groups };
  }

  const api = { rank, session };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WEAK = api;
})(typeof window !== 'undefined' ? window : globalThis);
