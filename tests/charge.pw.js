// Depuis la racine : python -m http.server 8765 --bind 127.0.0.1
// Puis : node tests/charge.pw.js
const assert = require('node:assert/strict');
const { chromium } = require(process.env.MASARI_PLAYWRIGHT_MODULE || 'playwright');
const url = new URL(process.env.MASARI_TEST_URL || 'http://127.0.0.1:8765/');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));

async function main() {
  const b = await chromium.launch({
    executablePath: process.env.MASARI_CHROME,
    args: ['--disable-background-networking', '--disable-gpu'],
  });
  try {
    const context = await b.newContext({
      viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true,
      timezoneId: 'Europe/Paris', serviceWorkers: 'block',
    });
    await context.route('**/*', r => new URL(r.request().url()).origin === url.origin ? r.continue() : r.abort());
    const page = await context.newPage();
    const browserErrors = [];
    page.on('pageerror', err => browserErrors.push(err.message));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await page.goto(url.href, { waitUntil: 'load' });

    const report = await page.evaluate(() => {
      const t = todayStr(), days = Array.from({ length: 730 }, (_, i) => addDays(t, -i));
      const record = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, days[i % days.length]));
      const account = { id: 'a0', name: 'حساب تجريبي', type: 'cash', bal0: 0 };
      S.units = S.units.map((_, i) => ({ ...blank(), s: i < 60 ? 'mem' : 'none' }));
      S.salat = { log: Object.fromEntries(days.map(d => [d, { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }])) };
      S.fin = { ...FIN.blank(), accounts: [account], tx: record(3000, (i,d) => ({
        id: 'tx' + i, d, kind: i % 4 ? 'out' : 'in', amt: 1 + i % 75, cat: 'فئة تجريبية', acc: 'a0', note: 'عملية تجريبية ' + i,
      })).sort((a,b) => b.d.localeCompare(a.d)) };
      S.tasks = { ...TASKS.blank(), items: record(1500, (i,d) => ({
        id: 'task' + i, t: 'مهمة تجريبية ' + i, n: '', p: 'مشروع تجريبي',
        due: i < 40 ? t : d, time: '', sub: [], made: d, done: i % 3 ? null : d, pr: 3, rep: '', cnt: 0,
      })) };
      S.gym = { routines: [], week: {}, cur: {
        d: t, n: 'جلسة تجريبية', start: Date.now(), sets: [{ ex: 'squat', w: 12, r: 8, done: true }],
      }, logs: record(300, (i,d) => ({
        id: 'gym' + i, d, n: 'جلسة تجريبية', sets: [{ ex: 'squat', w: 12, r: 8 }], dur: 20, pr: 0,
      })) };
      S.faidas = record(500, (i,d) => ({
        id: 'f' + i, added: d, text: 'ملاحظة تجريبية '.repeat(5) + i, book: 'دفتر تجريبي', cat: S.fcats[i % S.fcats.length],
      }));
      S.books = [{ id: 'b0', title: 'كتاب تجريبي', kind: 'book', end: addDays(t, 30), portions: [{ ...blank(), lines: ['نص تجريبي'] }] }];
      S.study = { courses: [{ id: 'c0', title: 'درس تجريبي', points: ['نقطة تجريبية'], log: [],
        mcq: [{ q: 'سؤال تجريبي', o: ['أ', 'ب'], a: 0 }],
      }] };
      quiz = { qs: buildQuiz('all', null, 8), i: 0, score: 0, scope: 'all', ans: undefined };
      const saveMs = Array.from({ length: 7 }, () => {
        const start = performance.now();
        save(true);
        return performance.now() - start;
      });
      const stored = localStorage.getItem('masari.v1'), state = JSON.parse(stored);
      const screen = { session: 's/q/0/rev', mushaf: 'mushaf/1', book: 'book/b0', lesson: 'lesson/bayquniyya', course: 'course/c0' };
      const pages = Array.from(new Set([
        ...Object.keys(views).filter(name => name !== 'tgbot').map(name => screen[name] || name),
        ...['tx', 'budget', 'recur', 'goals', 'debts', 'acc', 'zakat', 'import'].map(s => 'fin/' + s),
      ])).map(name => {
        history.replaceState(null, '', '#/' + name);
        const ms = [];
        for (let i = 0; i < 3; i++) {
          const begin = performance.now();
          route();
          document.getElementById('view').getBoundingClientRect();
          ms.push(performance.now() - begin);
        }
        ms.sort((a,b) => a - b);
        return { name, median: ms[1], max: ms[2] };
      });
      saveMs.sort((a,b) => a - b);
      return {
        counts: [Object.keys(state.salat.log).length, state.fin.tx.length, state.tasks.items.length, state.gym.logs.length, state.faidas.length],
        bytes: new TextEncoder().encode(stored).byteLength,
        save: { median: saveMs[3], max: saveMs.at(-1) }, pages,
      };
    });
    assert.deepEqual(report.counts, [730, 3000, 1500, 300, 500]);
    assert.ok(report.pages.length > 25);
    console.log(JSON.stringify({ chrome: b.version(), throttling: 6, ...report, browserErrors }, null, 2));
    assert.deepEqual(browserErrors, []);
  } finally { await b.close(); }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
