/* node tools/fit-test.js [w=360] [jobs=4] [only=正则] [base=http://127.0.0.1:8800/] [dark=1]
   一节一节翻到底，看长公式和宽表格在这个宽度上摆得对不对（web/assets/fit.js）：
   还有没有要横着划的、页面有没有被撑宽；公式拆行以后字有没有少（aligned 在 DOM 里按列排，只比字的多少）；表格对调、摊开以后，每个数还在不在原来的行名和列名下面。
   先开 node dev/live.js。要横划的超过 1 处（s104 的氨合离子表，十列都是数，钉住第一列，留着划）、或者有任何一处对不上，就以 1 退出。 */
const { open } = require('../dev/lib.js'), fs = require('fs'), path = require('path'), vm = require('vm');
const A = Object.fromEntries(process.argv.slice(2).map(x => x.split(/=(.*)/s))), w = +A.w || 360, jobs = +A.jobs || 4, base = A.base || 'http://127.0.0.1:8800/';
const box = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../docs/data/graph.js'), 'utf8'), box); const L = box.window.GRAPH.sections.map(s => s.id).filter(s => new RegExp(A.only || '.').test(s)), out = [];
const look = () => {
  const doc = [...document.querySelectorAll('#s-book [data-ready="1"]')].find(d => d.offsetParent), c = {}, left = [], bad = [], add = k => { c[k] = (c[k] || 0) + 1; };
  const txt = e => { const d = e.cloneNode(true); d.querySelectorAll('.katex-mathml').forEach(x => x.remove()); return d.textContent.replace(/[\s\u200b\u00a0]+/g, ''); }, at = e => (e.closest('.node[id]') || e.closest('[id]') || {}).id || '', cut = s => s.slice(0, 40);
  // 一张表摊成 “行名 | 列名 | 值” 的清单
  const cells = t => [...t.rows].map(r => [...r.cells].map(txt)), list = R => R.slice(1).flatMap(r => r.slice(1).map((v, j) => [r[0], R[0][j + 1], v].join(' | ')));
  doc.querySelectorAll('.katex-display').forEach(e => {
    if (!e.offsetParent) return; add('公式'); if (e.scrollWidth > e.clientWidth + 3) left.push(`公式 ${e.scrollWidth}/${e.clientWidth} ${at(e)} ${cut(txt(e))}`); if (!e._one) { if (e.style.fontSize) add('缩小'); return; } add('拆行');
    const a = txt(e._one).replace(/[,，;；]/g, ''), b = [...e.querySelectorAll(':scope > .katex')].map(txt).join('').replace(/[,，;；]/g, ''); if (a !== b && [...a].sort().join('') !== [...b].sort().join('')) bad.push(`公式的字变了 ${at(e)}\n      原 ${a.slice(0, 200)}\n      今 ${b.slice(0, 200)}`);
    if ((txt(e._one).match(/[,，;；]/g) || []).length - ([...e.querySelectorAll(':scope > .katex')].map(txt).join('').match(/[,，;；]/g) || []).length > [...e.querySelectorAll(':scope > .katex')].length) bad.push('标点少得多 ' + at(e)); });
  doc.querySelectorAll('.tbl').forEach(e => {
    if (!e.offsetParent) return; add('表'); if (e.scrollWidth > e.clientWidth + 3) left.push(`表 ${e.scrollWidth}/${e.clientWidth} ${at(e)} ${cut(txt(e))}`); else if (e.classList.contains('more')) bad.push('放得下却还标着“右边还有” ' + at(e)); const k = ['cs', 'tp', 'pin', 'xs', 'sq', 'sm'].find(k => e.classList.contains(k)) || 'ok'; add('表-' + k); if (!e._t0) return;
    const R = cells(e._t0), want = list(R).filter(x => !/\| $/.test(x)), q = e.firstElementChild; let got;
    if (q.className === 'tcs') got = [...q.children].flatMap(d => { const h = d.querySelector('.tch'), n = h.querySelector('.tcl'), name = txt(h).slice(n ? txt(n).length : 0); return [...d.querySelectorAll('.tcv')].map(p => { const l = p.querySelector('.tcl'), t = l ? txt(l) : ''; return [name, t, txt(p).slice(t.length)].join(' | '); }); });
    else if (e.classList.contains('tp')) { const N = cells(q); got = N.slice(1).flatMap(r => r.slice(1).map((v, j) => [N[0][j + 1], r[0], v].join(' | '))).filter(x => !/\| $/.test(x)); }
    else { add('表-fold'); const p = q.rows[0].cells.length, H = R[0].slice(0, p), W = []; for (let g = 0; g < R[0].length; g += p) R.slice(1).forEach(r => { const l = r.slice(g, g + p); if (l.join('')) W.push(l.join(' | ')); }); const N = cells(q); if (N[0].join() !== H.join()) bad.push('折起来的表，表头变了 ' + at(e)); const b = N.slice(1).map(r => r.join(' | ')); if (W.sort().join('\n') !== b.sort().join('\n')) bad.push('折起来的表，内容变了 ' + at(e)); return; }
    const a = want.sort(), b = got.sort(); if (a.join('\n') !== b.join('\n')) { const x = a.find(v => !b.includes(v)), y = b.find(v => !a.includes(v)); bad.push(`表里的数串了 ${at(e)}\n      原 ${x}\n      今 ${y}`); } });
  doc.querySelectorAll('.katex.wide').forEach(e => { if (e.offsetParent) left.push('行内 ' + at(e) + ' ' + cut(txt(e))); }); const p = document.documentElement.scrollWidth - innerWidth; if (p > 0) bad.push('页面被撑宽了 ' + p); const r = doc.querySelectorAll('.katex-error').length; if (r) bad.push('排不出来的公式 ' + r); return { c, left, bad };
};
(async () => {
  await Promise.all(Array.from({ length: jobs }, async () => {
    const x = await open(base + '#home', { w, h: 760, dpr: 1, touch: w < 900, dark: !!A.dark });
    for (let id; (id = L.shift());) {
      await x.p.evaluate(i => { location.hash = i; }, id); try { await x.p.waitForFunction(i => location.hash === '#' + i && [...document.querySelectorAll('#s-book [data-ready="1"]')].some(d => d.offsetParent), id, { timeout: 60000 }); } catch (e) { out.push([id, { c: {}, left: [], bad: ['没打开'] }]); continue; }
      await x.p.evaluate(() => document.querySelectorAll('#s-book [aria-expanded="false"].cov').forEach(b => b.click()));
      await x.p.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight + 1200; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 24)); } });
      await x.p.evaluate(async () => { const doc = [...document.querySelectorAll('#s-book [data-ready="1"]')].find(d => d.offsetParent); for (const e of [...doc.querySelectorAll('.katex-display,.tbl')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 3)) { e.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 160)); } });
      out.push([id, await x.p.evaluate(look)]);
    }
    if (x.errs.length) out.push(['页面', { c: {}, left: [], bad: x.errs.slice(0, 4) }]); await x.b.close();
  }));
  const T = {}; let left = 0, bad = 0; out.sort((a, b) => a[0] < b[0] ? -1 : 1).forEach(([id, r]) => { for (const k in r.c) T[k] = (T[k] || 0) + r.c[k]; r.left.forEach(l => { left++; console.log('  要横划', id, l); }); r.bad.forEach(l => { bad++; console.log('  不对  ', id, l); }); });
  console.log(`宽 ${w}${A.dark ? ' 深色' : ''}，${out.length} 节，${JSON.stringify(T)}；要横划 ${left}，不对 ${bad}`); process.exit(bad || left > 1 ? 1 : 0);
})();
