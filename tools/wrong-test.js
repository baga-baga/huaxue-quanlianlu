/* node tools/wrong-test.js   错题本按章的地址：#quiz-wrong-c7 停在第 7 章，做的也只是第 7 章的错题；#quiz-wrong 还是全部。
   同时看“这一版有什么”里老用户的接链那一句。 */
const { open } = require('../dev/lib.js'), B = 'http://127.0.0.1:8800/';
let bad = 0;
const say = (ok, t, x) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'BAD  ') + t + (ok ? '' : '   ' + x)); };
const T = Math.floor(Date.now() / 60000);
const log = [['s61-q01', 1, 0, T - 50], ['s61-q02', 1, 0, T - 49], ['s71-q01', 1, 0, T - 48], ['s71-q02', 1, 0, T - 47], ['s73-q03', 1, 0, T - 46]];
const stub = `localStorage.setItem('hx-log', ${JSON.stringify(JSON.stringify(log))}); localStorage.setItem('hx-quiz', '{"t":4,"r":3,"s":1,"b":2}');`;
const chapters = p => p.evaluate(() => { const d = JSON.parse(localStorage.getItem('hx-drill') || '{}'), L = App.learn; return Object.keys(d).map(k => [k, [...new Set(d[k].ids.map(i => App.chapOf(L.index[i].sec)))], d[k].ids.length]); });
(async () => {
  const x = await open(B + '#quiz-wrong-c7', { w: 390, h: 844, stub }), p = x.p; await p.waitForTimeout(900);
  const a = await p.evaluate(() => { const e = document.querySelector('.scr:not([hidden])'), s = e.querySelector('[role="tab"][aria-selected="true"]'); return [s && s.textContent, e.querySelector('[data-go]').textContent]; });
  say(/氧化/.test(a[0]) && a[1] === '做 3 道', `停在“${a[0]}”，按钮写“${a[1]}”`, JSON.stringify(a));
  await p.locator('.scr:not([hidden]) [data-go]').click(); await p.waitForTimeout(1200);
  const c = await chapters(p), w = c.find(y => y[0] === 'wrong-go-c7'); say(w && w[1].length === 1 && w[1][0] === 7 && w[2] === 3, '做的三道都在第 7 章', JSON.stringify(c));
  await p.evaluate(() => App.go('quiz-wrong')); await p.waitForTimeout(900);
  const d = await p.evaluate(() => document.querySelector('.scr:not([hidden]) [data-go]').textContent); say(d === '做 5 道', `不带章号的还是全部，按钮写“${d}”`, d);
  await p.locator('.scr:not([hidden]) [data-c="6"]').click(); await p.waitForTimeout(300);
  const f = await p.evaluate(() => document.querySelector('.scr:not([hidden]) [data-go]').textContent); say(f === '做 2 道', `点第 6 章，按钮变成“${f}”`, f);
  await p.evaluate(() => App.go('home')); await p.waitForTimeout(900);
  say(!x.errs.length, '没有报错', x.errs[0]); await x.b.close(); console.log(bad + ' 处不对'); process.exit(bad ? 1 : 0);
})();
