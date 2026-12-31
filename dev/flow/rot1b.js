// 1a 全书版：三个浏览器分着跑，把 \allowbreak 的多少另外数，其余差别照列
const { open, BASE, W, goSec, toEnd, sleep } = require('./util.js'), { state } = require('./state.js'), fs = require('fs'), vm = require('vm');
const box = { window: {} }; vm.runInNewContext(fs.readFileSync(__dirname + '/../../docs/data/graph.js', 'utf8'), box); const L = box.window.GRAPH.sections.map(s => s.id).filter(s => new RegExp(process.argv[2] || '.').test(s)), dark = process.argv[3] === 'dark';
const V = { p: { width: 360, height: 760 }, l: { width: 760, height: 360 } }, norm = s => String(s).replace(/(\\allowbreak )+/g, '\\allowbreak ');
const uncov = p => p.evaluate(() => document.querySelectorAll('#s-book [aria-expanded="false"].cov').forEach(b => b.click()));
const N = {}; const add = (k, n = 1) => { N[k] = (N[k] || 0) + n; };
const diff = (a, b, name, id) => { const o = []; for (const g of ['T', 'F', 'I']) { if (a[g].length !== b[g].length) { o.push(`${name} ${g} 数目 ${a[g].length} → ${b[g].length}`); continue; } a[g].forEach((x, i) => { const y = b[g][i]; for (const k in x) if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) { if ((k === 'h' || k === 'sw' || k === 'w') && Math.abs(x[k] - y[k]) < 2) continue; if (k === 'ann' && norm(x[k]) === norm(y[k])) { add(name + ' 只多了 allowbreak'); continue; } if (k === 'ann' && norm(x[k]).replace(/\\allowbreak /g, '') === norm(y[k]).replace(/\\allowbreak /g, '')) { add(name + ' 多出 allowbreak'); continue; } o.push(`${name} ${g}${i} ${x.at} ${k}: ${String(x[k]).slice(0, 170)}  ⇒  ${String(y[k]).slice(0, 170)}`); } }); } return o; };
(async () => {
  await Promise.all([0, 1, 2].map(async () => {
    for (let id; (id = L.shift());) { try {
      const a = await open(BASE + '#' + id, { w: 360, h: 760, touch: true, dark }); await goSec(a.p, id); await uncov(a.p); await toEnd(a.p); const p1 = await a.p.evaluate(state);
      await a.p.setViewportSize(V.l); await sleep(2200); await toEnd(a.p, 250); const l1 = await a.p.evaluate(state), pw = await a.p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      await a.p.setViewportSize(V.p); await sleep(2200); await toEnd(a.p); const p2 = await a.p.evaluate(state), errs = a.errs.slice(); await a.b.close();
      const b = await open(BASE + '#' + id, { w: 760, h: 360, touch: true, dark }); await goSec(b.p, id); await uncov(b.p); await toEnd(b.p, 250); const l0 = await b.p.evaluate(state); await b.b.close();
      const o = [...diff(p1, p2, '竖横竖'), ...diff(l0, l1, '横')]; add('节'); if (o.length || errs.length || pw > 0) { console.log(`== ${id} 差别 ${o.length} 报错 ${errs.length} 撑宽 ${pw}`, errs.slice(0, 3)); o.slice(0, 12).forEach(x => console.log('  ' + x)); }
    } catch (e) { console.log(id, 'ERR', String(e).slice(0, 200)); } }
  }));
  console.log(N);
})();
