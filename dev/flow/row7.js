// 5c 真的选中表格里的一整行 → 小条带走的原文 → 照 ask.js 的 toSrc 挑出那一句 → App.bookAt：落到的是不是那一行
const { open, BASE, W, goSec, toEnd, sleep } = require('./util.js'), fs = require('fs');
const S = JSON.parse(fs.readFileSync(W + '/scan-360.json')), only = new RegExp(process.argv[2] || '.'), dark = process.argv[3] === 'dark', every = process.argv[4] === 'all';
const L = Object.keys(S).filter(id => only.test(id) && (S[id].T || []).some(t => every || /\b(cs|tp)\b/.test(t.cls) || t.n !== t.rows0)), N = { 行: 0, 不行: 0, 选不出: 0 }, bad = [];
(async () => {
  await Promise.all([0, 1, 2].map(async () => { for (let id; (id = L.shift());) { try {
    const a = await open(BASE + '#' + id, { w: 360, h: 760, touch: true, dark }); await goSec(a.p, id); await a.p.evaluate(() => document.querySelectorAll('#s-book .cov').forEach(b => b.click())); await toEnd(a.p); await sleep(400);
    await a.p.evaluate(() => { App.ask = s => { window.__asked = s; }; window.__f = []; new MutationObserver(L => L.forEach(m => { if (m.target.classList.contains('hit') && !(m.oldValue || '').includes('hit')) window.__f.push(m.target); })).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true }); });
    const R = await a.p.evaluate(every => { window.__R = []; [...document.querySelectorAll('#s-book .doc .tbl')].filter(t => t.offsetParent && (every || t._t0)).forEach((t, ti) => { [...t.querySelectorAll('tr,.tc')].forEach((r, i) => window.__R.push([t, i, ti])); }); return window.__R.length; }, every);
    for (let k = 0; k < R; k++) {
      const q = await a.p.evaluate(async k => { const fr = ms => new Promise(r => setTimeout(r, ms)); getSelection().removeAllRanges(); window.__asked = null; const [t, i] = window.__R[k], r = t.querySelectorAll('tr,.tc')[i]; r.scrollIntoView({ block: 'center' }); await fr(120); const r2 = t.querySelectorAll('tr,.tc')[i], g = document.createRange(); g.selectNodeContents(r2); getSelection().addRange(g); await fr(300); const p = document.querySelector('#s-book .pill'); if (!p || p.hidden) return null; p.click(); getSelection().removeAllRanges(); return window.__asked; }, k);
      if (!q) { N.选不出++; continue; } const s = q.quote.split(/\n+/).map(x => [x.replace(/\$[^$]*\$/g, '').trim().length, x]).sort((a, b) => b[0] - a[0])[0][1];
      await a.p.evaluate(() => { scrollTo(0, 0); window.__f.length = 0; }); await a.p.evaluate(([h, s]) => App.bookAt(h, s), [q.about, s]); await sleep(700);
      const v = await a.p.evaluate(k => { const [t, i] = window.__R[k], r = t.querySelectorAll('tr,.tc')[i], h = window.__f.filter(e => e.isConnected && !e.classList.contains('nt')), e = h[h.length - 1]; return { ok: e === r, same: !!e && !!e.closest('.tbl') && e.closest('.tbl') === t, e: e ? e.tagName + ' ' + e.textContent.replace(/\s+/g, ' ').slice(0, 40) : '没闪', y: Math.round(r.getBoundingClientRect().top), node: (t.closest('.node[id]') || {}).id || '小结', ti: window.__R[k][2], cls: t.className.replace('tbl ', '') }; }, k);
      N.行++; if (!v.ok) { N.不行++; bad.push(`${id} ${v.node} 表${v.ti} ${v.cls} “${q.quote.slice(0, 60)}” → 闪的是 ${v.e}${v.same ? '（同一张表里别的行）' : ''}，那一行在 y=${v.y}`); }
    }
    if (a.errs.length) console.log(id, '报错', a.errs.slice(0, 3)); await a.b.close(); } catch (e) { console.log(id, 'ERR', String(e).slice(0, 200)); } } }));
  console.log(JSON.stringify(N)); bad.forEach(x => console.log('  ' + x));
})();
