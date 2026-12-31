W('c5-titration-curve', function (el, Plot) {
  const Kw = 1e-14, V0 = 20;
  const IND = [['甲基橙', 3.1, 4.4], ['甲基红', 4.4, 6.2], ['溴百里酚蓝', 6.2, 7.6], ['酚酞', 8.0, 10.0], ['百里酚酞', 9.4, 10.6]];
  const HAC = -Math.log10(1.76e-5); // 滑块停在 4.75 时按乙酸的 Ka = 1.76e-5 算，和正文的数字一致
  let kind = 'wa', pK = HAC, lgc = -1;
  const narrow = (el.clientWidth || 800) < 520;
  const p = Plot.make(el, { x: [narrow ? -8.5 : -3.4, narrow ? 59 : 55], y: [-1.7, 15.6], height: 360, xlabel: 'V / mL', ylabel: 'pH', xstep: 10, ystep: 2,
    axesOpts: { xfmt: x => x > 40.5 ? '' : String(Math.round(x)), yfmt: y => y > 14.5 ? '' : String(Math.round(y)) } });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  // 以被滴定物为酸的标度 x 来算（强酸滴定弱碱时 x 就是 pOH），a 是滴定分数
  const aOf = (x, c, K) => { const h = Math.pow(10, -x), D = h - Kw / h, d = K == null ? 1 : K / (h + K); return (c * d - D) / (c + D); };
  const solve = (a, c, K) => {
    let lo = -1, hi = -Math.log10((-c + Math.sqrt(c * c + 4 * Kw)) / 2) - 1e-9;
    for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; if (aOf(m, c, K) > a) hi = m; else lo = m; }
    return (lo + hi) / 2;
  };
  ctl.select({ label: '滴定类型', options: [['sa', '强碱滴定强酸'], ['wa', '强碱滴定弱酸'], ['wb', '强酸滴定弱碱']], value: kind }, v => { kind = v; p.redraw(); });
  ctl.slider({ label: 'pKa（弱碱为 pKb）', min: 1, max: 11, step: 0.25, value: 4.75, fmt: v => v.toFixed(2) }, v => { pK = Math.abs(v - 4.75) < 1e-9 ? HAC : v; p.redraw(); });
  ctl.slider({ label: '浓度 c', min: -3, max: 0, step: 0.5, value: lgc, fmt: v => Math.pow(10, v).toPrecision(2) + ' mol·L⁻¹' }, v => { lgc = v; p.redraw(); });
  p.draw = g => {
    const small = g.W < 520, c = Math.pow(10, lgc), K = kind === 'sa' ? null : Math.pow(10, -pK), flip = kind === 'wb';
    const y = x => flip ? 14 - x : x;
    const x0 = solve(0, c, K), x2 = solve(2, c, K);
    const jl = y(solve(0.999, c, K)), jh = y(solve(1.001, c, K)), sp = y(solve(1, c, K));
    const lo = Math.min(jl, jh), hi = Math.max(jl, jh), wide = hi - lo >= 0.4;
    g.poly([[0, lo], [44.6, lo], [44.6, hi], [0, hi]], { fill: g.c.accent, alpha: 0.16 });
    if (hi - lo < 0.12) g.line(0, (lo + hi) / 2, 44.6, (lo + hi) / 2, { color: g.c.accent, width: 1.2, alpha: 0.6 });
    g.line(20, -0.3, 20, 14.2, { color: g.c.muted, width: 1.2, dash: true });
    if (kind !== 'sa') {
      const r0 = solve(0, c, null), r2 = solve(2, c, null);
      g.curve(t => [V0 * aOf(t, c, null), y(t)], r0, r2, { color: g.c.muted, width: 1.6, dash: true, n: 500 });
    }
    g.curve(t => [V0 * aOf(t, c, K), y(t)], x0, x2, { color: g.c.accent, width: 3, n: 700 });
    g.dot(20, sp, { color: g.c.ink, r: 4.5 });
    g.text(21.2, sp + (wide ? 0 : flip ? 1.0 : -1.0), '计量点 ' + sp.toFixed(2), { size: small ? 11.5 : 13, color: g.c.ink });
    // on the side of the band the curve has not reached before the equivalence point; on a phone it is right-aligned so that it always ends short of V = 20
    g.text(small ? 19.3 : 1.2, flip ? lo - 0.62 : hi + 0.62, '突跃 ' + lo.toFixed(2) + '～' + hi.toFixed(2), { size: small ? 11 : 13, color: g.c.accent, align: small ? 'right' : 'left' });
    const fits = [];
    IND.forEach((d, i) => {
      const ok = wide && d[1] < hi && d[2] > lo, col = ok ? g.c.green : g.c.muted, xb = 42 + (i % 2) * 1.7;
      if (ok) fits.push(d[0]);
      g.line(xb, d[1], xb, d[2], { color: col, width: 6 });
      g.text(45.4, (d[1] + d[2]) / 2 + (i === 4 ? 0.45 : i === 3 ? -0.35 : 0), d[0], { size: small ? 11 : 12.5, color: ok ? g.c.green : g.c.ink2 });
    });
    if (kind !== 'sa') {
      const ly = 15.0, lx = small ? 7.5 : 8, gap = small ? 19 : 15;
      g.line(lx, ly, lx + 2.4, ly, { color: g.c.accent, width: 3 });
      g.text(lx + 3.1, ly, '当前滴定', { color: g.c.accent, size: small ? 11 : 13 });
      g.line(lx + gap, ly, lx + gap + 2.4, ly, { color: g.c.muted, width: 1.6, dash: true });
      g.text(lx + gap + 3.1, ly, flip ? '同浓度强碱' : '同浓度强酸', { color: g.c.ink2, size: small ? 11 : 13 });
    }
    const parts = ['滴定前 pH ' + y(x0).toFixed(2) + '，'];
    if (kind !== 'sa') parts.push('半中和点 pH ' + y(solve(0.5, c, K)).toFixed(2) + '，');
    parts.push('计量点 pH ' + sp.toFixed(2) + '。突跃 ' + lo.toFixed(2) + '～' + hi.toFixed(2) + '，宽 ' + (+hi.toFixed(2) - +lo.toFixed(2)).toFixed(2) + ' 个 pH 单位。');
    if (kind !== 'sa') {
      const v = c / 2 * K;
      parts.push({ tex: 'c_{\\mathrm{sp}}K_{\\mathrm{' + (flip ? 'b' : 'a') + '}}=' + Plot.sciTex(v, 2) + (v >= 1e-8 ? '\\ge' : '<') + '10^{-8}' });
      parts.push('。');
    }
    parts.push(wide ? (fits.length ? '变色范围与突跃有重叠的指示剂：' + fits.join('、') + '。' : '图中这几种指示剂的变色范围都不在突跃内。') : '突跃不足 0.4 个 pH 单位，容不下目视终点 ±0.2 的出入，用指示剂滴不准。');
    out.html(parts);
  };
  p.redraw();
});
