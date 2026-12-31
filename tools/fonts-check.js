/* node tools/fonts-check.js [w=390] [jobs=4] [only=正则]
   打开每个地址，把用楷体排的字（网页里的和画布上写的）收集起来，和 fonts.css 里首包（kai-a）、互动图那一包（kai-c）的范围比。
   少了的字会让浏览器再下一份一兆多的 kai-b，这里列出是哪一屏的哪几个字，同时添进 tools/fonts-extra.txt，下次跑 fonts.py 就带上了。用户自己打的字不算。有缺就以 1 退出。 */
const { open } = require('../dev/lib.js'), fs = require('fs'), vm = require('vm'), path = require('path');
const o = { base: 'http://127.0.0.1:8800/', w: 390, h: 844, jobs: 4 };
process.argv.slice(2).forEach(a => { const i = a.indexOf('='); o[a.slice(0, i)] = a.slice(i + 1); });
const css = fs.readFileSync(path.join(__dirname, '../web/assets/fonts.css'), 'utf8'), A = new Set();
for (const m of css.matchAll(/kai-[ac]-700[^}]*unicode-range:([^}]*)\}/g)) m[1].split(',').forEach(r => { const [x, y] = r.replace('U+', '').split('-').map(h => parseInt(h, 16)); for (let i = x; i <= (y || x); i++) A.add(i); });
const box = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../docs/data/graph.js'), 'utf8'), box); const G = box.window.GRAPH;
let list = ['home', 'lab', 'titr', 'sleuth', 'rig', 'rig-cell', 'rig-syringe', 'rig-clock', 'rig-spectro', 'rig-funnel', 'book', 'map', 'search', 'sheet', 'audit', 'quiz', 'quiz-due', 'quiz-wrong', 'quiz-mine', 'quiz-mock', 'quiz-map', 'solve', 'ask', 'ask-photo', 'asks', 'el', 'model', 'why', 'why-pick', 'why-up', 'why-wire'];
for (let i = 0; i < 13; i++) list.push('quiz-c' + i);
G.sections.forEach(s => list.push(s.id, 'why-' + s.nodes[0], 'why-' + s.nodes[s.nodes.length - 1], 'quiz-' + s.id));
G.w.forEach(w => list.push('rig-w-' + w[0]));
for (const f of fs.readdirSync(path.join(__dirname, '../src/exps'))) if (/^[^_].*json$/.test(f)) JSON.parse(fs.readFileSync(path.join(__dirname, '../src/exps', f), 'utf8')).forEach((x, i) => { if (i % 8 === 0) list.push('lab-x-' + x.id); });
['H', 'Fe', 'Cu', 'Xe', 'Po', 'Cs', 'Rn', 'U', 'Og', 'Lr'].forEach(e => list.push('el-' + e));
if (o.only) list = list.filter(h => new RegExp(o.only).test(h));
const hook = () => { window.__cv = new Set(); for (const k of ['fillText', 'strokeText']) { const f = CanvasRenderingContext2D.prototype[k]; CanvasRenderingContext2D.prototype[k] = function (t) { if (/HxKai/.test(this.font)) for (const c of String(t)) window.__cv.add(c); return f.apply(this, arguments); }; } };
const grab = () => {
  const S = new Set(window.__cv), tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; window.__cv.clear();
  while ((n = tw.nextNode())) { const p = n.parentElement; if (!p || !n.textContent.trim() || p.closest('script,style,textarea,.katex')) continue; if (/^"?HxKai/.test(getComputedStyle(p).fontFamily)) for (const c of n.textContent) S.add(c); }
  document.querySelectorAll('input,textarea').forEach(e => { if (/^"?HxKai/.test(getComputedStyle(e).fontFamily)) for (const c of e.placeholder) S.add(c); }); return [...S].join('');
};
(async () => {
  const t0 = Date.now(), miss = new Map(), used = new Set(); let k = 0;
  await Promise.all([...Array(+o.jobs)].map(async () => {
    const x = await open(o.base + '#home', { w: +o.w, h: +o.h, stub: `(${hook})()` });
    while (k < list.length) {
      const h = list[k++]; await x.p.evaluate(h => new Promise(r => { const f = () => { removeEventListener('screen', f); r(); }; addEventListener('screen', f); if (location.hash === '#' + h) return f(); location.hash = h; setTimeout(r, 6000); }), h).catch(() => { });
      await x.p.waitForTimeout(260); const s = await x.p.evaluate(grab).catch(() => ''); for (const c of s) { const u = c.codePointAt(0); used.add(c); if (u >= 0x4e00 && u <= 0x9fff && !A.has(u)) { if (!miss.has(c)) miss.set(c, []); miss.get(c).push(h); } }
    } await x.b.close();
  }));
  for (const [c, a] of miss) console.log(`缺 ${c}  ${a.slice(0, 4).join(' ')}${a.length > 4 ? ` 等 ${a.length} 屏` : ''}`);
  if (miss.size) { const x = path.join(__dirname, 'fonts-extra.txt'), had = fs.existsSync(x) ? fs.readFileSync(x, 'utf8').trim() : ''; fs.writeFileSync(x, [...new Set([...had, ...miss.keys()])].sort().join('') + '\n'); }
  console.log(`${list.length} 屏，楷体用到 ${[...used].filter(c => c >= '\u4e00' && c <= '\u9fff').length} 个汉字，首包 ${A.size} 个字符，缺 ${miss.size} 个，${Math.round((Date.now() - t0) / 1000)} 秒`); process.exit(miss.size ? 1 : 0);
})();
