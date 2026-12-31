/* node tools/cards-test.js [w] [dark]   先开着 node dev/live.js
   把 546 张站卡一张张打开、从头翻到尾，列出比卡片宽的表格、独立公式和行内公式。有超宽的就以 1 退出。 */
const { open } = require('../dev/lib.js'); const fs = require('fs'); const w = +process.argv[2] || 360, dark = process.argv[3] === 'dark';
(async () => {
  const box = {}; new Function('window', fs.readFileSync(require('path').join(__dirname, '../docs/data/graph.js'), 'utf8'))(box); const ids = Object.keys(box.GRAPH.nodes); let i = 0; const bad = [], how = {}; let tb = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { const x = await open('http://127.0.0.1:8800/#home', { w, h: 780, dpr: 1, touch: true, dark }); await x.p.waitForTimeout(800);
    while (i < ids.length) { const id = ids[i++]; const r = await x.p.evaluate(async id => { const zz = ms => new Promise(r => setTimeout(r, ms)); App.closeAll && App.closeAll(); await zz(20); App.peek(id); let b; for (let k = 0; k < 60; k++) { await zz(25); b = [...document.querySelectorAll('.peek .body')].pop(); if (b && b.querySelector('.prose')) break; } if (!b) return ['no card']; const H = b.scrollHeight; for (let y = 0; y <= H; y += 300) { b.scrollTop = y; await zz(45); } await zz(90);
        const out = []; if (b.scrollWidth > b.clientWidth + 1) out.push('body ' + b.scrollWidth + '/' + b.clientWidth); b.querySelectorAll('.tbl').forEach(t => { if (t.scrollWidth > t.clientWidth + 3) out.push('tbl ' + t.scrollWidth + '/' + t.clientWidth + ' ' + t.className); }); b.querySelectorAll('.katex-display').forEach(t => { if (t.scrollWidth > t.clientWidth + 1) out.push('tex ' + t.scrollWidth + '/' + t.clientWidth); });
        const lim = b.getBoundingClientRect().right - 8; b.querySelectorAll('p > .katex, li > .katex').forEach(k => { const r = Math.max(...[...k.querySelectorAll('.base')].map(e => e.getBoundingClientRect().right)); if (r > lim) out.push('inline ' + Math.round(r - lim) + ' ' + (k.querySelector('annotation') || k).textContent.slice(0, 60)); });
        return { out, t: [...b.querySelectorAll('.tbl')].map(t => t.className) }; }, id);
      if (r.out && r.out.length) bad.push(id + ' ' + r.out.join(' | ')); (r.t || []).forEach(c => { tb++; how[c] = (how[c] || 0) + 1; }); }
    if (x.errs.length) console.log('errors', x.errs.slice(0, 3)); await x.b.close(); }));
  console.log(`宽 ${w}${dark ? ' 深色' : ''}，${ids.length} 张站卡，表 ${tb} 张 ${JSON.stringify(how)}；超宽 ${bad.length} 张`); process.exitCode = bad.length ? 1 : 0; bad.forEach(b => console.log('  ' + b.slice(0, 260)));
})();
