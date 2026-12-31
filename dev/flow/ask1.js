// node ask1.js <w> <light|dark> <A|Q> [patch]
const { openP } = require('./lib2.js'), X = require('./ask-text.js'), stub = require('../claude-stub.js');
const w = +process.argv[2], dark = process.argv[3] === 'dark', key = process.argv[4], P = process.argv[5] ? require(process.argv[5]) : {};
(async () => {
  const x = await openP('http://127.0.0.1:8800/#ask', { w, h: 760, dpr: 2, dark, stub: stub.src({ text: X[key], step: 45, chunk: 12, think: 60 }) }, P); await x.p.waitForTimeout(900);
  await x.p.evaluate(() => {
    window.__rec = []; const ids = new WeakMap(); let n = 0;
    (function f() { const D = document.querySelector('#s-ask .doc'); if (D) { const L = [...D.querySelectorAll('.b')].map(e => { if (!ids.has(e)) ids.set(e, ++n); const k = e.querySelector('.katex-display'); return [ids.get(e), e.className, Math.round(e.getBoundingClientRect().top + scrollY), Math.round(e.getBoundingClientRect().height), k ? (k._one ? 'W' : k.scrollWidth > k.clientWidth + 1 ? 'O' : 'o') : '', k ? k.style.fontSize : '']; }); window.__rec.push([Math.round(performance.now()), scrollY, L]); } requestAnimationFrame(f); })();
  });
  await x.p.fill('#s-ask .pen textarea', '讲一讲高锰酸钾的能斯特方程'); await x.p.click('#s-ask .send'); await x.p.waitForFunction(() => document.querySelector('#s-ask .end'), null, { timeout: 60000 }); await x.p.waitForTimeout(500);
  const rec = await x.p.evaluate(() => window.__rec); require('fs').writeFileSync(`${__dirname}/ask-rec-${key}-${w}.json`, JSON.stringify(rec));
  // per block: heights over time
  const H = {}; rec.forEach(([t, sy, L]) => L.forEach(([id, c, top, h, st, fs]) => { const a = H[id] = H[id] || { c, first: t, L: [] }; const l = a.L[a.L.length - 1]; if (!l || l[1] !== h || l[2] !== st) a.L.push([t - a.first, h, st, fs]); }));
  for (const id in H) if (/dm|tb/.test(H[id].c)) console.log(id, H[id].c, JSON.stringify(H[id].L));
  const r = await x.p.evaluate(() => { const D = document.querySelector('#s-ask .doc'); return { pw: document.documentElement.scrollWidth, over: [...D.querySelectorAll('.b')].map(e => [e.className, e.scrollWidth, e.clientWidth]).filter(a => a[1] > a[2] + 1), disp: [...D.querySelectorAll('.katex-display')].map(k => [k.className, k.scrollWidth, k.clientWidth, k.style.fontSize, getComputedStyle(k.querySelector('.katex')).fontSize]) }; });
  console.log(JSON.stringify(r, null, 1)); console.log('errs', x.errs);
  await x.p.evaluate(() => scrollTo(0, 0)); await x.p.waitForTimeout(200); await x.p.screenshot({ path: `${__dirname}/ask-${key}-${w}${dark ? 'd' : ''}.png`, fullPage: true });
  await x.b.close();
})();
