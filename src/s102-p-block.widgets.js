W('c10-amphoteric', function (el, Plot) {
  // lg s vs pH for amphoteric hydroxides: s = Ksp/[OH]^n + Ksp*beta4*[OH]^(4-n); constants as in the text
  const D = {
    al: { name: 'Al(OH)₃', ion: 'Al³⁺', cx: '[Al(OH)₄]⁻', lgKsp: Math.log10(1.3e-33), lb: 33.03, n: 3 },
    zn: { name: 'Zn(OH)₂', ion: 'Zn²⁺', cx: '[Zn(OH)₄]²⁻', lgKsp: Math.log10(1.2e-17), lb: 17.66, n: 2 },
    cr: { name: 'Cr(OH)₃', ion: 'Cr³⁺', cx: '[Cr(OH)₄]⁻', lgKsp: Math.log10(6.3e-31), lb: 29.9, n: 3 }
  };
  let key = 'al', lc0 = -2;
  const lgM = (d, pH) => d.lgKsp + d.n * (14 - pH);
  const lgC = (d, pH) => d.lgKsp + d.lb - (4 - d.n) * (14 - pH);
  const lgS = (d, pH) => { const a = lgM(d, pH), b = lgC(d, pH), m = Math.max(a, b); return m + Math.log10(Math.pow(10, a - m) + Math.pow(10, b - m)); };
  const sci = v => { const e = Math.floor(Math.log10(v) + 1e-9), m = v / Math.pow(10, e); const sup = String(e).replace('-', '⁻').replace(/\d/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]); return (Math.abs(m - 1) < 0.005 ? '' : m.toFixed(1) + '×') + '10' + sup; };
  const narrow = (el.clientWidth || 800) < 520;
  // room on the right for the axis name "pH" beyond pH 14, where the curves stop (they used to run on through it); narrow: room on the left for the tick numbers
  const p = Plot.make(el, { x: narrow ? [-1.9, 15.8] : [-0.8, 15.2], y: [-13, 1.6], height: 320, xlabel: 'pH', ylabel: 'lg c', xstep: 2, ystep: 2 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  ctl.select({ label: '氢氧化物', options: Object.keys(D).map(k => [k, D[k].name]), value: key }, v => { key = v; p.redraw(); });
  ctl.slider({ label: '金属总浓度 c₀', min: -4, max: -1, step: 0.1, value: lc0, fmt: v => sci(Math.pow(10, v)) + ' mol/L' }, v => { lc0 = v; p.redraw(); });
  p.draw = g => {
    const d = D[key], n = d.n, lgK = d.lgKsp + d.lb, small = g.W < 520;
    const pStart = 14 + (d.lgKsp - lc0) / n, pDone = 14 + (d.lgKsp + 5) / n;
    const pRe = 14 + (-5 - lgK) / (4 - n), pFull = 14 + (lc0 - lgK) / (4 - n);
    const ohMin = Math.pow(n / ((4 - n) * Math.pow(10, d.lb)), 0.25), pMin = 14 + Math.log10(ohMin), sMin = Math.pow(10, lgS(d, pMin));
    g.vband(pStart, pFull, { fill: g.c.green, alpha: 0.13 });
    // both level lines start at the y axis, so they do not strike through the tick numbers left of it (c₀ = 10⁻² sat on "−2")
    g.line(0, -5, g.x1, -5, { color: g.c.muted, width: 1.3, dash: true });
    g.line(0, lc0, g.x1, lc0, { color: g.c.red, width: 2 });
    g.fn(x => lgM(d, x), { color: g.c.blue, width: 1.6, dash: true, from: 0, to: 14 });
    g.fn(x => lgC(d, x), { color: g.c.orange, width: 1.6, dash: true, from: 0, to: 14 });
    g.fn(x => lgS(d, x), { color: g.c.ink, width: 2.6, from: 0, to: 14 });
    // branch labels beside the dashed lines (lifted a little so the lines do not run through them), inside the view
    const yl = Math.log10(sMin) - 1.3, xi = 14 + (d.lgKsp - yl) / n, xc = 14 + (yl - lgK) / (4 - n);
    g.text(xi, yl, d.ion, { color: g.c.blue, align: 'left', dx: 10, dy: -4, size: small ? 12 : 13.5 });
    g.text(xc, yl, d.cx, { color: g.c.orange, align: 'right', dx: -8, dy: -10, size: small ? 12 : 13.5 });
    g.text(g.x1 - 0.2, lc0, 'c₀', { color: g.c.red, align: 'right', dy: -11, size: small ? 12 : 13.5 });
    g.text(g.x1 - 0.2, -5, '10⁻⁵', { color: g.c.muted, align: 'right', dy: -11, size: small ? 11.5 : 12.5 });
    g.text((pStart + pFull) / 2, 0.75, '有沉淀', { color: g.c.green, align: 'center', size: small ? 12 : 13.5 });
    g.dot(pStart, lc0, { color: g.c.red, r: 5 });
    g.dot(pFull, lc0, { color: g.c.red, r: 5 });
    g.dot(pDone, -5, { color: g.c.blue, r: 4.5 });
    g.dot(pRe, -5, { color: g.c.orange, r: 4.5 });
    g.dot(pMin, Math.log10(sMin), { color: g.c.ink, r: 4 });
    out.html([d.name + '，c₀ = ' + sci(Math.pow(10, lc0)) + ' mol/L：开始沉淀 pH = ' + pStart.toFixed(2) + '，沉淀完全（' + d.ion + ' 降到 10⁻⁵）pH = ' + pDone.toFixed(2) +
      '；' + d.cx + ' 升到 10⁻⁵、沉淀开始明显回溶的 pH = ' + pRe.toFixed(2) + '，全部溶解 pH = ' + pFull.toFixed(2) + '。溶解度最低在 pH = ' + pMin.toFixed(2) + '，约 ' + sci(sMin) + ' mol/L。' +
      (pDone < pRe ? '沉淀完全的窗口是 pH ' + pDone.toFixed(2) + '～' + pRe.toFixed(2) + '。' : '')]);
  };
});
