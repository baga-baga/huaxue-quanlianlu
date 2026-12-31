// every template with its example data: open #solve-<id>, look at the steps
const { open } = require('../lib.js');
const w = +(process.argv[2] || 360), dark = process.argv[3] === 'dark';
(async () => {
  const x = await open('http://127.0.0.1:8800/#solve', { w, h: 760, dpr: 1, dark });
  await x.p.waitForTimeout(1000);
  const ids = await x.p.evaluate(() => Solve.list().map(t => [t.id, t.ch, t.t]));
  const out = [];
  for (const [id, ch, t] of ids) {
    const r = await x.p.evaluate(async id => {
      location.hash = 'solve-' + id; await new Promise(r => setTimeout(r, 160));
      const st = document.querySelector('#s-solve .st'); if (!st) return null;
      const f = getComputedStyle;
      // scroll through
      for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 30)); } await new Promise(r => setTimeout(r, 60));
      const D = [...st.querySelectorAll('.katex-display')], P = [...st.querySelectorAll('p')];
      return {
        hash: location.hash, n: P.length, sc: P.filter(p => p.classList.contains('sc')).map(p => p.textContent.slice(0, 0) + (p.querySelector('annotation') || {}).textContent), fs: P.filter(p => p.style.fontSize).length,
        disp: D.map(d => ({ cls: d.className.replace('katex-display', '').trim(), sw: d.scrollWidth, cw: d.clientWidth, fs: d.style.fontSize, tex: ((d._one || d).querySelector('annotation') || {}).textContent, br: d.querySelectorAll('br').length, inP: d.closest('p').className })),
        over: P.filter(p => p.scrollWidth > p.clientWidth + 2).length, pw: document.documentElement.scrollWidth
      };
    }, id);
    out.push([id, ch, t, r]);
  }
  require('fs').writeFileSync(__dirname + '/tpl-' + w + (dark ? 'd' : '') + '.json', JSON.stringify(out, null, 1));
  let nd = 0, nl = 0; for (const [id, ch, t, r] of out) { if (!r) { console.log('NULL', id); continue; } nd += r.disp.length; const long = r.disp.filter(d => d.cls || d.fs || d.sw > d.cw + 1); nl += long.length; if (r.sc.length || r.over || r.pw > w || long.length) console.log(ch, id, t, '| disp', r.disp.length, '| long', long.map(d => `[${d.cls || '-'} fs=${d.fs || '-'} ${d.sw}/${d.cw} br${d.br}]`).join(' '), '| sc', r.sc.length, 'over', r.over, 'pw', r.pw); }
  console.log('templates', out.length, 'display', nd, 'long', nl); console.log('errs', x.errs); await x.b.close();
})();
