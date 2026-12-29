/* مساري — دمج نسختين من البيانات دون فقد: مقارنة ثلاثية (آخر نسخة مشتركة، هذا الجهاز، النسخة البعيدة). دوال خالصة، بلا شبكة ولا واجهة. */
(function (root) {
  'use strict';
  const isO = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  // نص ثابت لا يتأثر بترتيب المفاتيح
  const key = v => Array.isArray(v) ? '[' + v.map(key).join(',') + ']' : isO(v) ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + key(v[k])).join(',') + '}' : v === undefined ? 'null' : JSON.stringify(v);
  const eq = (a, b) => a === b || key(a) === key(b);
  const META = ['updatedAt', '_sync', '_rev', '_par'];
  const strip = s => { const o = { ...s }; META.forEach(k => delete o[k]); return o; };
  const sameState = (a, b) => eq(strip(a), strip(b));
  // المحتوى نفسه ولو اختلف ترتيب القوائم
  const loose = v => Array.isArray(v) ? '[' + v.map(loose).sort().join(',') + ']' : isO(v) ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + loose(v[k])).join(',') + '}' : key(v);
  const sameLoose = (a, b) => loose(strip(a)) === loose(strip(b));
  const empty = v => v === undefined || v === null || v === '';
  const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v);

  // حالة المراجعة كتلة واحدة: خلط حقولها من جهازين يعطي موعدًا خاطئًا
  const SRS = ['s', 'idx', 'due', 'reps', 'last', 'weak'];
  const isUnit = v => isO(v) && has(v, 's') && has(v, 'idx') && has(v, 'due');
  // عدّادات تُجمع زياداتها من الجهازين
  const isCounter = p => (p[0] === 'log' && p[2] === 'reps') || (p[0] === 'errors' && (p[2] === 'n' || p[2] === 'ok')) || (p[0] === 'focus' && p.length === 2);
  const isMax = p => (p[0] === 'salat' && p[1] === 'dk') || (p[0] === 'prog' && p[1] === 'seq');
  // قوائم ترتيبها هو معناها: لا تُدمج عنصرًا عنصرًا إلا إذا تساوى الطول
  const isPositional = p => { const k = p[p.length - 1]; return (p.length === 1 && k === 'units') || k === 'portions' || (p[0] === 'settings' && k === 'times'); };
  const isAtomic = p => p[p.length - 1] === 'lines' || (p[0] === 'gym' && p[1] === 'cur');
  const idField = arr => ['id', 'd'].find(f => arr.length && arr.every(x => isO(x) && !empty(x[f])) && new Set(arr.map(x => x[f])).size === arr.length);

  /* base: آخر نسخة مشتركة (أو null إن لم توجد)، a: هذا الجهاز، b: النسخة البعيدة
     prefer: 'a' أو 'b' عند تعارض لا يُجمع. النتيجة: { state, conflicts:[{p, kept, lost}] } */
  function merge(base, a, b, prefer) {
    const conflicts = [], noBase = !base;
    if (!prefer) prefer = (a.updatedAt || 0) >= (b.updatedAt || 0) ? 'a' : 'b';
    const note = (p, kept, lost) => { if (!empty(lost)) conflicts.push({ p: p.join('.'), kept: clone(kept), lost: clone(lost) }); };
    const pick = (p, x, y) => {
      if (empty(x)) return y; if (empty(y)) return x;
      const r = prefer === 'a' ? [x, y] : [y, x]; if (!noBase) note(p, r[0], r[1]); return r[0];
    };

    function unit(o, x, y, p) {
      const sx = {}, sy = {}, so = {}; SRS.forEach(k => { sx[k] = x[k]; sy[k] = y[k]; so[k] = o && o[k]; });
      let w;
      if (eq(sx, sy)) w = x; else if (o && eq(sx, so)) w = y; else if (o && eq(sy, so)) w = x;
      else { const lx = x.last || '', ly = y.last || ''; w = lx !== ly ? (lx > ly ? x : y) : (prefer === 'a' ? x : y); if (!noBase) note(p, w.s + ' ' + w.due, (w === x ? y : x).s + ' ' + (w === x ? y : x).due); }
      const rest = v => { if (!v) return undefined; const r = { ...v }; SRS.forEach(k => delete r[k]); return r; };
      const out = obj(rest(o), rest(x), rest(y), p); SRS.forEach(k => { if (w[k] !== undefined) out[k] = clone(w[k]); }); return out;
    }
    function obj(o, x, y, p) {
      const out = {};
      new Set([...Object.keys(x), ...Object.keys(y)]).forEach(k => {
        const v = node(isO(o) ? o[k] : undefined, x[k], y[k], p.concat(k)); if (v !== undefined) out[k] = v;
      });
      return out;
    }
    function byId(o, x, y, p, f) {
      const M = l => new Map((l || []).map(i => [String(i[f]), i])), mo = M(o), mx = M(x), my = M(y), out = [], extra = [];
      const rename = p[0] === 'prog' && p[1] === 'extra' && !noBase; // المعرّفات هنا مرقّمة: جهازان قد يعطيان الرقم نفسه لسجلّين مختلفين
      const used = new Set([...mx.keys(), ...my.keys()]);
      mx.forEach((v, id) => {
        if (rename && my.has(id) && !mo.has(id) && !eq(v, my.get(id))) { let n = 2; while (used.has(id + '_' + n)) n++; used.add(id + '_' + n); extra.push({ ...clone(v), id: id + '_' + n }); out.push(clone(my.get(id))); return; }
        const r = node(mo.get(id), v, my.get(id), p.concat(id)); if (r !== undefined) out.push(r);
      });
      my.forEach((v, id) => { if (mx.has(id)) return; const r = node(mo.get(id), undefined, v, p.concat(id)); if (r !== undefined) out.push(r); });
      return out.concat(extra);
    }
    function bag(o, x, y) { // قوائم بلا معرّف: تُضاف الإضافات من الجهازين ويُطبَّق الحذف
      const C = l => { const m = new Map(); (l || []).forEach(v => { const k = key(v); m.set(k, (m.get(k) || 0) + 1); }); return m; };
      const co = C(o), cx = C(x), cy = C(y), want = new Map();
      new Set([...cx.keys(), ...cy.keys()]).forEach(k => { const n0 = co.get(k) || 0, nx = cx.get(k) || 0, ny = cy.get(k) || 0; want.set(k, nx >= n0 && ny >= n0 ? Math.max(nx, ny) : Math.max(0, nx + ny - n0)); });
      const out = []; x.concat(y).forEach(v => { const k = key(v), n = want.get(k); if (n > 0) { out.push(clone(v)); want.set(k, n - 1); } });
      return out;
    }
    function node(o, x, y, p) {
      if (x === undefined && y === undefined) return undefined;
      const nums = typeof x === 'number' && typeof y === 'number';
      if (nums && isCounter(p)) return noBase ? Math.max(x, y) : Math.max(0, x + y - (typeof o === 'number' ? o : 0));
      if (eq(x, y) && !(isO(x) && ['log', 'errors', 'focus'].includes(p[0]))) return clone(x); // داخل هذه الأقسام عدّادات متساوية قد تكون زيادتين مستقلتين
      if (o !== undefined) {
        if (eq(x, o)) return clone(y);
        if (eq(y, o)) return clone(x);
        // حُذف في جهاز وعُدّل في الآخر: يبقى المعدَّل
        if (x === undefined) return clone(y);
        if (y === undefined) return clone(x);
      } else { if (x === undefined) return clone(y); if (y === undefined) return clone(x); }
      if (p[0] === 'lock' && p[1] === 'mode') return x === 'partner' || y === 'partner' ? 'partner' : clone(pick(p, x, y)); // الأشدّ دائمًا
      if (nums && isMax(p)) return Math.max(x, y);
      if (isDate(x) && isDate(y) && p[0] === 'errors') return x > y ? x : y;
      if (p.length === 1 && p[0] === 'wird' && isO(x) && isO(y)) { // الموضع لا معنى له إلا مع مساره
        const r = obj(o, x, y, p), w = prefer === 'a' ? x : y; r.track = w.track; r.pos = w.pos;
        if (x.track === y.track && Number.isInteger(x.pos) && Number.isInteger(y.pos)) { const po = o ? o.pos : undefined; r.pos = o && x.pos === po ? y.pos : o && y.pos === po ? x.pos : Math.max(x.pos, y.pos); }
        return r;
      }
      if (isAtomic(p)) return clone(pick(p, x, y));
      if (isUnit(x) && isUnit(y)) return unit(o, x, y, p);
      if (isO(x) && isO(y)) return obj(o, x, y, p);
      if (Array.isArray(x) && Array.isArray(y)) {
        const bo = Array.isArray(o) ? o : [];
        if (isPositional(p)) return x.length === y.length ? x.map((v, i) => node(bo[i], v, y[i], p.concat(i))) : clone(pick(p, x, y));
        const f = ['id', 'd'].find(k => [x, y, bo].every(l => !l.length || idField(l) === k)); return f ? byId(bo, x, y, p, f) : bag(bo, x, y);
      }
      return clone(pick(p, x, y));
    }

    const state = obj(noBase ? undefined : strip(base), strip(a), strip(b), []);
    if (state.fin && Array.isArray(state.fin.tx)) state.fin.tx.sort((m, n) => m.d < n.d ? 1 : m.d > n.d ? -1 : 0);
    state.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0);
    return { state, conflicts };
  }

  const api = { merge, eq, sameState, sameLoose, strip, clone };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MERGE = api;
})(typeof window !== 'undefined' ? window : globalThis);
