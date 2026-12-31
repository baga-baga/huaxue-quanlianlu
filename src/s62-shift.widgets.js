/* 6.2 同离子效应：溶解度随共同离子浓度的变化（双对数坐标） */
W('c6-common-ion', function (el, Plot) {
  const SALTS = {
    agcl: { name: 'AgCl，外加 NaCl（共同离子 Cl⁻）', K: 1.77e-10, s0: Math.sqrt(1.77e-10), ip: (s, c) => s * (s + c), ap: (K, c) => K / c, apTex: 'K_{\\mathrm{sp}}/c' },
    baso4: { name: 'BaSO₄，外加 Na₂SO₄（共同离子 SO₄²⁻）', K: 1.08e-10, s0: Math.sqrt(1.08e-10), ip: (s, c) => s * (s + c), ap: (K, c) => K / c, apTex: 'K_{\\mathrm{sp}}/c' },
    cro4: { name: 'Ag₂CrO₄，外加 K₂CrO₄（共同离子 CrO₄²⁻）', K: 1.12e-12, s0: Math.pow(1.12e-12 / 4, 1 / 3), ip: (s, c) => 4 * s * s * (s + c), ap: (K, c) => 0.5 * Math.sqrt(K / c), apTex: '\\tfrac12\\sqrt{K_{\\mathrm{sp}}/c}' },
    ag: { name: 'Ag₂CrO₄，外加 AgNO₃（共同离子 Ag⁺）', K: 1.12e-12, s0: Math.pow(1.12e-12 / 4, 1 / 3), ip: (s, c) => s * (2 * s + c) * (2 * s + c), ap: (K, c) => K / (c * c), apTex: 'K_{\\mathrm{sp}}/c^2' }
  };
  // AgCl only: also count dissolved AgCl(aq) and [AgCl2]-, lg beta1 = 3.04, lg beta2 = 5.04.
  // [Cl-] = x solves the chloride balance (1 + K b2) x^2 - c x - K = 0; s = K/x + K b1 + K b2 x.
  const B1 = Math.pow(10, 3.04), B2 = Math.pow(10, 5.04);
  const sCx = c => { const K = SALTS.agcl.K, a = 1 + K * B2, x = (c + Math.sqrt(c * c + 4 * a * K)) / (2 * a); return K / x + K * B1 + K * B2 * x; };
  const X0 = 8, Y0 = 13;            // plotted x = lg c + 8, y = lg s + 13, so that both axes sit at the lower left
  let key = 'agcl', lgc = -2;
  const neg = v => { const r = Math.round(v); return r === 0 ? '0' : '−' + Math.abs(r); };
  // room to the right of lg c = 0 for the axis name, so the slider's vertical line never runs through it
  const narrow = (el.clientWidth || 800) < 520;
  const p = Plot.make(el, { x: [0.001, narrow ? 8.9 : 9.3], y: [-1.1, 10.2], height: 350, xlabel: narrow ? 'lg c' : 'lg c(共同离子)', ylabel: 'lg s', xstep: 1, ystep: 1,
    axesOpts: { xfmt: v => neg(v - X0), yfmt: v => neg(v - Y0) } });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  const solve = (S, c) => { let lo = -18, hi = -1; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (S.ip(Math.pow(10, m), c) > S.K) hi = m; else lo = m; } return Math.pow(10, (lo + hi) / 2); };
  ctl.select({ label: '沉淀', value: key, options: Object.keys(SALTS).map(k => [k, SALTS[k].name]) }, v => { key = v; p.redraw(); });
  ctl.slider({ label: '共同离子浓度 c', min: -7, max: 0, step: 0.05, value: lgc, fmt: v => { const c = Math.pow(10, v); return (c >= 0.001 ? String(+c.toPrecision(2)) : c.toExponential(1).replace(/e-(\d)$/, (m, d) => '×10⁻' + '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])) + ' mol·L⁻¹'; } }, v => { lgc = v; p.redraw(); });
  p.draw = g => {
    const S = SALTS[key], y0 = Math.log10(S.s0) + Y0;
    // the line starts right of the tick numbers (it used to strike through −5); the label sits where no curve comes above the line:
    // left of lg c = −0.4 (the violet line climbs back over it at about −0.2) and right of the slider's start at −2
    g.line(g.IX(28), y0, g.x1, y0, { color: g.c.muted, dash: true, width: 1.5 });
    g.text(7.6, y0, g.W < 520 ? '纯水中' : '纯水中的溶解度', { color: g.c.muted, dy: -9, size: 12, align: 'right' });
    // approximate formula, only where it stays below the pure-water value
    let from = 1; for (let x = 1; x <= 8; x += 0.01) { if (S.ap(S.K, Math.pow(10, x - X0)) <= S.s0) { from = x; break; } }
    g.fn(x => Math.log10(S.ap(S.K, Math.pow(10, x - X0))) + Y0, { color: g.c.orange, width: 2, dash: true, from: Math.max(1, from - 0.6), to: 8 });
    g.fn(x => Math.log10(solve(S, Math.pow(10, x - X0))) + Y0, { color: g.c.accent, width: 3, from: 1, to: 8 });
    if (key === 'agcl') {
      g.fn(x => Math.log10(sCx(Math.pow(10, x - X0))) + Y0, { color: g.c.violet, width: 2, from: 1, to: 8 });
      g.text(1.1, 2.25, '紫线：计入氯配合物', { color: g.c.violet, size: 12 });
    }
    const c = Math.pow(10, lgc), s = solve(S, c), a = S.ap(S.K, c);
    g.vline(lgc + X0, { color: g.c.muted, dash: true, width: 1 });
    g.dot(lgc + X0, Math.log10(s) + Y0, { color: g.c.red, r: 5 });
    g.text(1.1, 1.5, '实线：精确解', { color: g.c.accent, size: 12 });
    g.text(1.1, 0.75, '虚线：近似式', { color: g.c.orange, size: 12 });
    const dev = (a - s) / s * 100, fold = S.s0 / s;
    out.html(['此处 ', { tex: 's=' + Plot.sciTex(s) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '，纯水中是 ', { tex: Plot.sciTex(S.s0) }, '，降到了 ' + (fold >= 10 ? '1/' + Math.round(fold) : (100 / fold).toFixed(0) + '%') + '。近似式 ', { tex: 's\\approx ' + S.apTex + '=' + Plot.sciTex(a) }, '，' + (Math.abs(dev) < 0.5 ? '和精确解一致。' : '比精确解大 ' + (dev >= 100 ? Math.round(dev) : dev.toFixed(1)) + '%' + (dev > 5 ? '，这里不能用。' : '。'))].concat(key === 'agcl' ? ['计入 AgCl(aq) 和 [AgCl₂]⁻ 以后是 ', { tex: Plot.sciTex(sCx(c)) }, '。'] : []));
  };
  p.redraw();
});
