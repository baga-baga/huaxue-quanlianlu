/* node tools/smoke.js [base=http://127.0.0.1:8800/] [w=360] [dark=1] [only=正则] [jobs=4]
   Opens every address of the site in one long session per worker: all sections, one station and one heading per section, and every
   screen. Reports page errors, sideways overflow, formulas that were not typeset, empty screens, and slow screens. Exit code 1 if anything is wrong. */
const { open } = require('../dev/lib.js'); const fs = require('fs'), vm = require('vm'), path = require('path');
const o = { base: 'http://127.0.0.1:8800/', w: 360, h: 760, jobs: 4 }; process.argv.slice(2).forEach(a => { const i = a.indexOf('='); o[a.slice(0, i)] = a.slice(i + 1); });
const box = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../docs/data/graph.js'), 'utf8'), box); const G = box.window.GRAPH;
const list = ['home', 'lab', 'titr', 'sleuth', 'rig', 'rig-cell', 'rig-syringe', 'rig-clock', 'rig-spectro', 'rig-funnel', 'book', 'map', 'search', 'sheet', 'audit', 'quiz', 'quiz-due', 'quiz-wrong', 'quiz-mine', 'quiz-mock', 'quiz-map', 'solve', 'ask', 'ask-photo', 'asks', 'el', 'el-Fe', 'el-Cu', 'model', 'why-thm-nernst', 'why-def-amount', 'nonsense-address', 'lab-x-nothing', 'quiz-c5', 'quiz-n-thm-nernst'];
G.sections.forEach((s, i) => { list.push(s.id, s.nodes[i % s.nodes.length]); if (i % 4 === 0) list.push(s.id.split('-')[0] + '-' + s.id.split('-').slice(1).join('-') + '-h1', 'quiz-' + s.id, 'audit/' + s.id); });
G.w.forEach((w, i) => { if (i % 5 === 0) list.push('rig-w-' + w[0]); });
const todo = list.filter(h => !o.only || new RegExp(o.only).test(h)), bad = [], slow = [];
const look = () => {
  const el = document.querySelector('.scr:not([hidden])'), W = innerWidth, out = {}; if (!el) return { empty: 'no screen' };
  if (document.documentElement.scrollWidth > W + 1) { const e = [...el.querySelectorAll('*')].find(e => e.getBoundingClientRect().right > W + 2 && getComputedStyle(e).position !== 'fixed'); out.side = document.documentElement.scrollWidth + ' ' + (e ? e.tagName + '.' + (e.className.baseVal === undefined ? e.className : '') : ''); }
  if (el.textContent.trim().length < 12 && !el.querySelector('canvas,svg,img')) out.empty = 'almost no content'; if (/没有加载下来|打开时出了错/.test(el.textContent)) out.empty = el.textContent.trim().slice(0, 40);
  const raw = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while (n = tw.nextNode()) { const p = n.parentElement; if (p.closest('.katex,script,style,textarea,.nomath,[hidden]')) continue; if (/\$[^$]{1,200}\$|\\(?:frac|ch|st|ph|mathrm|times)\b/.test(n.textContent) && p.getClientRects().length) { const r = p.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) raw.push(n.textContent.trim().slice(0, 50)); } } if (raw.length) out.raw = raw.slice(0, 2);
  const err = el.querySelectorAll('.katex-error'); if (err.length) out.katex = err[0].textContent.slice(0, 60); return Object.keys(out).length ? out : null;
};
(async () => {
  const t0 = Date.now(); let k = 0;
  await Promise.all([...Array(+o.jobs)].map(async () => {
    const x = await open(o.base + '#home', { w: +o.w, h: +o.h, dark: !!o.dark });
    while (k < todo.length) {
      const h = todo[k++], e0 = x.errs.length, t = Date.now();
      const ok = await x.p.evaluate(h => new Promise(r => { const f = () => { removeEventListener('screen', f); r(true); }; addEventListener('screen', f); if (location.hash === '#' + h) return f(); location.hash = h; setTimeout(() => r(false), 9000); }), h).catch(e => 'crash ' + e.message);
      const d = Date.now() - t; await x.p.waitForTimeout(450); const r = await x.p.evaluate(look).catch(e => ({ crash: e.message })), er = x.errs.slice(e0);
      if (ok !== true || r || er.length) bad.push([h, ok === true ? '' : 'never finished', r, er.slice(0, 2)]); if (d > 1500) slow.push([h, d]);
    } await x.b.close();
  }));
  bad.forEach(b => console.log('BAD', b[0], b[1], b[2] ? JSON.stringify(b[2]) : '', b[3].join(' || ').slice(0, 300))); if (slow.length) console.log('slow:', slow.map(s => s.join(' ')).join(', '));
  console.log(`${todo.length} addresses at ${o.w}px${o.dark ? ' dark' : ''}: ${bad.length} with problems, ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(bad.length ? 1 : 0);
})();
