// 全书扫一遍，记下 360 宽时每张表、每条公式的摆法
const { open, BASE, W, goSec, toEnd } = require('./util.js'), fs = require('fs'), path = require('path'), vm = require('vm');
const box = { window: {} }; vm.runInNewContext(fs.readFileSync(__dirname + '/../../docs/data/graph.js', 'utf8'), box); const L = box.window.GRAPH.sections.map(s => s.id), out = {};
const w = +(process.argv[2] || 360);
(async () => {
  await Promise.all([0, 1, 2].map(async () => {
    const x = await open(BASE + '#home', { w, h: 760, touch: true });
    for (let id; (id = L.shift());) {
      try {
      await goSec(x.p, id);
      await x.p.evaluate(() => document.querySelectorAll('#s-book [aria-expanded="false"].cov').forEach(b => b.click()));
      await toEnd(x.p, 500, 24);
      out[id] = await x.p.evaluate(() => {
        const doc = [...document.querySelectorAll('#s-book .doc')].find(d => d.offsetParent), at = e => (e.closest('.node[id]') || e.closest('[id]') || {}).id || '';
        const T = [...doc.querySelectorAll('.tbl')].map((e, i) => ({ i, at: at(e), cls: e.className, h: Math.round(e.getBoundingClientRect().height), rows0: e._t0 ? e._t0.rows.length : e.querySelector('table').rows.length, cols0: (e._t0 || e.querySelector('table')).rows[0].cells.length, links: e.querySelectorAll('a').length, aria: e.getAttribute('aria-label'), n: e.querySelectorAll('tr,.tc').length, sw: e.scrollWidth, cw: e.clientWidth, ab: e.querySelectorAll('.katex').length ? [...e.querySelectorAll('annotation')].filter(a => a.textContent.includes('allowbreak')).length : 0, node: !!e.closest('.nb'), ex: !!e.closest('.ex-a') }));
        const F = [...doc.querySelectorAll('.katex-display')].filter(e => e.offsetParent).map((e, i) => ({ i, at: at(e), cls: e.className, one: !!e._one, fs: e.style.fontSize, k: e.querySelectorAll(':scope > .katex').length }));
        const I = [...doc.querySelectorAll('.katex')].filter(k => !k.parentElement.closest('.katex-display') && !k.closest('.katex-display') && !k.closest('td,th,.tcs')).filter(k => /allowbreak/.test((k.querySelector('annotation') || {}).textContent)).map(k => ({ at: at(k), s: k.querySelector('annotation').textContent }));
        return { T, F, I };
      });
      } catch (e) { out[id] = { err: String(e) }; }
    }
    if (x.errs.length) console.log('ERRS', x.errs.slice(0, 5)); await x.b.close();
  }));
  fs.writeFileSync(path.join(W, `scan-${w}.json`), JSON.stringify(out, null, 1));
  const cnt = {}; for (const id in out) for (const t of out[id].T || []) { const k = ['cs', 'tp', 'pin', 'xs', 'sq', 'sm'].find(c => t.cls.split(' ').includes(c)) || 'ok'; cnt[k] = (cnt[k] || 0) + 1; }
  console.log(cnt); for (const id in out) { if (out[id].err) console.log(id, out[id].err); for (const t of out[id].T || []) if (/\b(cs|tp|pin)\b/.test(t.cls) || (t.n !== t.rows0)) console.log(id, t.i, t.at, t.cls, `${t.rows0}x${t.cols0}`, 'n', t.n, 'h', t.h, 'links', t.links, t.aria || '-', 'node', t.node, 'ex', t.ex); }
  for (const id in out) for (const k of out[id].I || []) console.log('INLINE', id, k.at, k.s.slice(0, 160));
})();
