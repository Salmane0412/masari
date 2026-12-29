/* مساري — تصدير الجداول إلى CSV */
(function (root) {
  'use strict';
  const list = value => Array.isArray(value) ? value : [];
  const numbers = value => Number.isFinite(value) ? value : null;

  function toCSV(rows, columns, separator = ';') {
    if (![';', ',', '\t'].includes(separator)) throw new RangeError('فاصل غير صالح');
    const cell = value => {
      if (value == null) return '';
      if (typeof value === 'number') {
        if (!Number.isFinite(value)) return '';
        return separator === ',' ? String(value) : String(value).replace('.', ',');
      }
      if (typeof value !== 'string' && typeof value !== 'boolean') return '';
      let text = String(value);
      // Marque visible conservée comme texte, y compris si Excel réenregistre le CSV.
      if (/^[\t\r\n]/.test(text) || /^[\s\p{Cc}\p{Cf}]*[=+\-@]/u.test(text.normalize('NFKC'))) text = '’' + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const header = columns.map(c => typeof c === 'string' ? c : c.label ?? c.key);
    const line = fields => fields.map(cell).join(separator);
    return '\uFEFF' + [line(header), ...rows.map(row =>
      line(columns.map((c, i) => Array.isArray(row) ? row[i] : row[typeof c === 'string' ? c : c.key]))
    )].join('\r\n') + '\r\n';
  }

  const table = (rows, header, separator) => rows.length ? toCSV(rows, header, separator) : null;

  function gym(state, separator) {
    const rows = list(state?.logs).flatMap((log, i) => {
      const sets = list(log.sets);
      return (sets.length ? sets : [null]).map((set, j) => [
        i + 1, log.d, log.n, numbers(log.dur), set ? j + 1 : null, set?.ex, numbers(set?.w), numbers(set?.r),
      ]);
    });
    return table(rows, ['الجلسة', 'التاريخ', 'التمرين اليومي', 'الدقائق', 'المجموعة', 'معرّف الحركة', 'الوزن (كغ)', 'التكرارات'], separator);
  }

  function weights(state, separator) {
    return table(list(state?.weights).map(w => [w.d, numbers(w.w)]), ['التاريخ', 'الوزن (كغ)'], separator);
  }

  function finances(state, separator, transfers = false) {
    const names = new Map(list(state?.accounts).map(a => [a.id, a.name]));
    const rows = list(state?.tx).filter(t => transfers ? t.kind === 'move' : t.kind === 'in' || t.kind === 'out').map(t => [
      t.d, t.note, Number.isFinite(t.amt) ? (t.kind === 'out' ? -Math.abs(t.amt) : Math.abs(t.amt)) : null,
      state.cur, names.get(t.acc), transfers ? names.get(t.to) : t.cat,
    ]);
    const header = transfers
      ? ['التاريخ', 'البيان', 'المبلغ المحوّل', 'العملة', 'من حساب', 'إلى حساب']
      : ['التاريخ (Date)', 'البيان (Libellé)', 'المبلغ (Montant)', 'العملة', 'الحساب', 'الفئة'];
    return table(rows, header, separator);
  }

  function tasks(state, separator) {
    const rows = list(state?.items).map(t => [
      t.t, t.p, t.made, t.due, t.time, t.done, t.n,
      list(t.sub).map(s => (s.d ? '✓ ' : '• ') + s.t).join('\n'),
    ]);
    return table(rows, ['المهمة', 'المشروع', 'تاريخ الإنشاء', 'الموعد', 'الوقت', 'تاريخ الإنجاز', 'الملاحظة', 'المهام الفرعية'], separator);
  }

  function progress(state, separator) {
    const done = Object.entries(state?.done || {}).flatMap(([g, record]) => {
      const index = Number(g);
      if (!Number.isInteger(index) || index < 0 || index >= 240 || String(index) !== g || !record) return [];
      return [[record.d, record.k === 'o' ? 'حفظ مقرر' : 'حفظ إضافي', index + 1, 1, null]];
    });
    const extra = list(state?.extra).map(e => [e.d, 'حفظ إضافي بالعدد', null, numbers(e.n), e.note]);
    const reviews = Object.entries(state?.rv || {}).filter(([, done]) => done).map(([d]) => [d, 'مراجعة', null, null, null]);
    const rows = [...done, ...extra, ...reviews].sort((a, b) => String(a[0] ?? '').localeCompare(String(b[0] ?? '')));
    return table(rows, ['التاريخ', 'النوع', 'رقم الربع', 'عدد الأرباع', 'الملاحظة'], separator);
  }

  function bundle(state, separator = ';') {
    return [
      ['masari-sport.csv', gym(state?.gym, separator)],
      ['masari-poids.csv', weights(state?.health, separator)],
      ['masari-finances.csv', finances(state?.fin, separator)],
      ['masari-virements.csv', finances(state?.fin, separator, true)],
      ['masari-taches.csv', tasks(state?.tasks, separator)],
      ['masari-programme.csv', progress(state?.prog, separator)],
    ].filter(([, text]) => text !== null).map(([name, text]) => ({ name, type: 'text/csv;charset=utf-8', text }));
  }

  const api = { toCSV, gym, weights, finances, tasks, progress, bundle };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EXPORTER = api;
})(typeof window !== 'undefined' ? window : globalThis);
