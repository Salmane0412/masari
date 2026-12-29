// Depuis la racine : python -m http.server 8765 --bind 127.0.0.1
// Puis : node tests/acces.pw.js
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
      viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
    });
    await context.route('**/*', r => new URL(r.request().url()).origin === url.origin ? r.continue() : r.abort());
    const page = await context.newPage();
    const browserErrors = [];
    page.on('pageerror', err => browserErrors.push(err.message));
    await page.goto(url.href, { waitUntil: 'load' });
    const pages = await page.evaluate(() => {
      const t = todayStr();
      S.units = S.units.map((_, i) => ({ ...blank(), s: i < 12 ? 'mem' : 'none' }));
      S.books = [{ id: 'b0', title: 'كتاب تجريبي', kind: 'book', end: t, portions: [{ ...blank(), lines: ['نص تجريبي'] }] }];
      S.study = { courses: [{ id: 'c0', title: 'درس تجريبي', points: ['نقطة تجريبية'], log: [],
        mcq: [{ q: 'سؤال تجريبي', o: ['أ', 'ب'], a: 0 }],
      }] };
      S.gym = { routines: [], week: {}, cur: { n: 'جلسة تجريبية', start: Date.now(),
        sets: [{ ex: 'squat', w: 12, r: 8, done: false }],
      }, logs: [] };
      S.fin = FIN.blank();
      S.fin.accounts.push({ id: 'a0', name: 'حساب تجريبي', type: 'cash', bal0: 0 });
      FIN.addTx(S.fin, { d: t, amt: 10, kind: 'out', acc: 'a0', cat: 'فئة تجريبية' });
      S.tasks = TASKS.blank();
      TASKS.add(S.tasks, { t: 'مهمة تجريبية', due: t }, t);
      quiz = { qs: buildQuiz('all', null, 8), i: 0, score: 0, scope: 'all', ans: undefined };
      const screen = { session: 's/q/0/rev', mushaf: 'mushaf/1', book: 'book/b0', lesson: 'lesson/bayquniyya', course: 'course/c0' };
      return Array.from(new Set([
        ...Object.keys(views).filter(name => name !== 'tgbot').map(name => screen[name] || name),
        ...['tx', 'budget', 'recur', 'goals', 'debts', 'acc', 'zakat', 'import'].map(s => 'fin/' + s),
      ]));
    });

    const results = [];
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme });
      for (const name of pages) {
        await page.evaluate(([hash, mode]) => {
          document.documentElement.dataset.theme = mode;
          history.replaceState(null, '', '#/' + hash);
          route();
          return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        }, [name, theme]);

        const describeButtons = buttons => buttons.evaluateAll(els =>
          els.map(el => ({ id: el.id, text: (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 60),
            data: [...el.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name + '=' + a.value).slice(0, 3),
          }))
        );
        const unnamed = await describeButtons(page.getByRole('button', { name: '', exact: true }));
        const symbolOnly = await describeButtons(page.getByRole('button', { name: /^[\s\p{P}\p{S}]+$/u }));
        const dom = await page.evaluate(() => {
          const css = new WeakMap(), colors = new WeakMap();
          function style(el) {
            if (!css.has(el)) css.set(el, getComputedStyle(el));
            return css.get(el);
          }
          function rgba(color) {
            if (!/^rgba?\(/.test(color)) return null;
            const ns = color.match(/[\d.]+/g).map(Number);
            return [...ns.slice(0, 3), ns[3] ?? 1];
          }
          const over = (fg, bg) => fg.slice(0, 3).map((n, i) => n * fg[3] + bg[i] * (1 - fg[3]));
          function background(el) {
            if (!el) return [255, 255, 255];
            if (colors.has(el)) return colors.get(el);
            const s = style(el), color = rgba(s.backgroundColor);
            let result = null;
            if (s.backgroundImage === 'none' && s.opacity === '1' && color) {
              if (color[3] === 1) result = color.slice(0, 3);
              else {
                const behind = background(el.parentElement);
                if (behind) result = over(color, behind);
              }
            }
            colors.set(el, result);
            return result;
          }
          const luminance = rgb => rgb.map(x => x / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
            .reduce((n, x, i) => n + x * [0.2126, 0.7152, 0.0722][i], 0);
          const visible = el => style(el).visibility === 'visible' && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
          const describe = el => ({ tag: el.localName, id: el.id, label: (el.getAttribute('aria-label') || el.textContent.trim() || el.getAttribute('placeholder') || '').replace(/\s+/g,' ').slice(0, 70) });
          const contrast = [], small = [];
          let contrastUntested = 0;
          for (const el of document.querySelectorAll('#top *, #view *, #tabs *')) {
            if (!visible(el)) continue;
            const text = [...el.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join('').trim();
            const ph = !el.value && el.matches('input[placeholder],textarea[placeholder]') ? el.placeholder : '';
            if (!text && !ph) continue;
            const color = rgba(ph ? getComputedStyle(el, '::placeholder').color : style(el).color), bg = background(el);
            if (!color || !bg) { contrastUntested++; continue; }
            const a = luminance(over(color, bg)), b = luminance(bg);
            const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            if (ratio < 4.5) contrast.push({ ...describe(el), text: (ph || text).slice(0, 70), ratio: +ratio.toFixed(2) });
          }
          for (const el of document.querySelectorAll('button, a[href], [role="button"], summary, input:not([type="hidden"]), select, textarea')) {
            if (el.matches(':disabled,[aria-disabled="true"]') || !visible(el)) continue;
            const { width, height } = el.getBoundingClientRect();
            if (width < 40 || height < 40) small.push({ ...describe(el), width: +width.toFixed(1), height: +height.toFixed(1) });
          }
          return { contrast, contrastUntested, small };
        });
        results.push({ route: name, theme, unnamed, symbolOnly, ...dom });
      }
    }
    assert.ok(pages.length > 25);
    console.log(JSON.stringify({ chrome: b.version(), viewport: [360, 800], results, browserErrors }));
    assert.deepEqual(browserErrors, []);
  } finally { await b.close(); }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
