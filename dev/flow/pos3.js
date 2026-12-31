// 2. 停在换过摆法的表中间：去首页再退回来、点标签回来、刷新整页，还在不在同一行
const { open, BASE, W, goSec, toEnd, sleep } = require('./util.js'), { install } = require('./anchor2.js'), fs = require('fs');
const S = JSON.parse(fs.readFileSync(W + '/scan-360.json')), only = new RegExp(process.argv[2] || '.'), dark = process.argv[3] === 'dark', ks = (process.argv[4] || '.15,.5,.85').split(',').map(Number);
const todo = []; for (const id in S) if (only.test(id)) { const t = (S[id].T || []).filter(t => /\b(cs|tp)\b/.test(t.cls) || t.n !== t.rows0); if (t.length) todo.push([id, t.map(t => t.i)]); }
const out = []; const R = { back: [], tab: [], load: [] };
(async () => {
  await Promise.all([0, 1, 2].map(async () => {
    for (let j; (j = todo.shift());) { const [id] = j; try {
      const a = await open(BASE + '#' + id, { w: 360, h: 760, touch: true, dark }); await a.p.evaluate(install); await goSec(a.p, id); await toEnd(a.p);
      const n = await a.p.evaluate(() => [...document.querySelectorAll('#s-book .tbl')].filter(t => t.offsetParent).map((t, i) => t._t0 ? i : -1).filter(i => i >= 0));
      for (const ti of n) for (const k of ks) {
        const put = async () => { await a.p.evaluate(([ti, k]) => { const t = [...document.querySelectorAll('#s-book .tbl')].filter(t => t.offsetParent)[ti]; for (let q = 0; q < 2; q++) { const r = t.getBoundingClientRect(); scrollTo(0, Math.round(r.top + scrollY + r.height * k - 110)); } }, [ti, k]); await sleep(500); await a.p.evaluate(([ti, k]) => { const t = [...document.querySelectorAll('#s-book .tbl')].filter(t => t.offsetParent)[ti], r = t.getBoundingClientRect(); scrollTo(0, Math.round(r.top + scrollY + r.height * k - 110)); }, [ti, k]); await sleep(1100); };
        await put(); const m = await a.p.evaluate(() => { window.__mark(); return window.__info(); }), kind = await a.p.evaluate(ti => { const t = [...document.querySelectorAll('#s-book .tbl')].filter(t => t.offsetParent)[ti]; return (t.classList.contains('cs') ? '摊开' : t.classList.contains('tp') ? '对调' : '折叠') + ` ${t._t0.rows.length}x${t._t0.rows[0].cells.length}`; }, ti); if (!m) { out.push(`${id} 表${ti} ${k} 没取到字`); continue; }
        // 去首页，再退回来
        await a.p.evaluate(() => document.querySelector('.tabs a[data-tab="home"]').click()); await sleep(500); await a.p.evaluate(() => history.back()); await sleep(1900); const b1 = await a.p.evaluate(() => window.__find());
        await put(); await a.p.evaluate(() => { window.__mark(); }); const m2 = await a.p.evaluate(() => window.__info());
        await a.p.evaluate(() => document.querySelector('.tabs a[data-tab="home"]').click()); await sleep(500); await a.p.evaluate(() => document.querySelector('.tabs a[data-tab="book"]').click()); await sleep(1900); const b2 = await a.p.evaluate(() => window.__find());
        await put(); await a.p.evaluate(() => { window.__mark(); }); const m3 = await a.p.evaluate(() => { return window.__save(); });
        await a.p.reload({ waitUntil: 'load' }); await a.p.evaluate(install); await a.p.waitForFunction(() => [...document.querySelectorAll('#s-book .doc')].some(d => d.offsetParent && d.dataset.ready === '1'), null, { timeout: 60000 }); await sleep(2300);
        const b3 = await a.p.evaluate(m => window.__find(m), m3); const T3 = await a.p.evaluate(ti => { const t = [...document.querySelectorAll('#s-book .tbl')].filter(t => t.offsetParent)[ti]; return !!t._t0; }, ti);
        const d1 = b1 && b1.y != null ? b1.y - m.y : null, d2 = b2 && b2.y != null ? b2.y - m2.y : null, d3 = b3 && b3.y != null ? b3.y - m3.y : null; R.back.push(d1); R.tab.push(d2); R.load.push(d3);
        out.push(`${[d1, d2, d3].some(d => d == null || Math.abs(d) > 45) ? '跑了' : '  好'} ${id} 表${ti} ${kind} ${k} 停在“${m.head.slice(0, 12)}｜${(m.t || "").slice(0, 14)}”：退回来差 ${d1}，点标签回来差 ${d2}，刷新差 ${d3}${T3 ? '' : '（刷新后表还没换摆法）'} ${b3 && b3.by}`);
        console.log(out[out.length - 1]);
      }
      if (a.errs.length) console.log(id, '报错', a.errs.slice(0, 4)); await a.b.close();
    } catch (e) { console.log(id, 'ERR', String(e).slice(0, 300)); } }
  }));
  for (const k in R) { const v = R[k].map(d => d == null ? 9999 : Math.abs(d)); console.log(k, '共', v.length, '差 >45:', v.filter(d => d > 45).length, '差 >380:', v.filter(d => d > 380).length, '最大', Math.max(...v)); }
})();
