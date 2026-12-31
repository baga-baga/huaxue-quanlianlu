W('g-valley', function (el, Plot) {
  let RT = 8.314e-3 * 298.15; // kJ/mol; the two example buttons set the temperature that goes with their K°
  let xi = 0.6, lgP = Math.log10(2), lgK = Math.log10(0.116);
  const p = Plot.make(el, { x: [-0.05, 1.05], y: [-1, 8], height: 350, xlabel: '反应进度 ξ / mol', ylabel: 'G − G(起点) / kJ', xstep: 0.2 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  // G of the mixture made from 1 mol N2O4, relative to pure N2O4 at the same total pressure, in kJ
  const G = (x, P, K) => {
    const n = 1 + x, a = (1 - x) / n, b = 2 * x / n;
    let g = 0;
    if (x < 1) g += (1 - x) * Math.log(a * P);
    if (x > 0) g += 2 * x * (-Math.log(K) / 2 + Math.log(b * P));
    return RT * (g - Math.log(P));
  };
  const cur = () => ({ P: Math.pow(10, lgP), K: Math.pow(10, lgK) });
  const fit = () => {
    const { P, K } = cur();
    let lo = 0, hi = 0;
    for (let i = 0; i <= 200; i++) { const v = G(i / 200, P, K); if (v < lo) lo = v; if (v > hi) hi = v; }
    const pad = Math.max((hi - lo) * 0.14, 0.4);
    p.setView(null, [lo - pad, hi + pad]);
  };
  ctl.slider({ label: '反应进度 ξ', min: 0.01, max: 0.99, step: 0.01, value: xi, fmt: v => v.toFixed(2) + ' mol' }, v => { xi = v; p.redraw(); });
  const sP = ctl.slider({ label: '总压', min: -1, max: 1, step: 0.01, value: lgP, fmt: v => (100 * Math.pow(10, v)).toFixed(v < 0 ? 1 : 0) + ' kPa' }, v => { lgP = v; fit(); });
  const sK = ctl.slider({ label: 'K°', min: -3, max: 2, step: 0.01, value: lgK, fmt: v => { const k = Math.pow(10, v); return k >= 100 ? k.toFixed(0) : k >= 1 ? k.toFixed(1) : k.toPrecision(2); } }, v => { lgK = v; fit(); });
  ctl.button('例 2-10：298 K、200 kPa', () => { RT = 8.314e-3 * 298.15; lgP = Math.log10(2); lgK = Math.log10(0.116); sP.set(lgP); sK.set(lgK); fit(); });
  ctl.button('例 2-14：325 K、101.3 kPa', () => { RT = 8.314e-3 * 325; lgP = Math.log10(1.013); lgK = Math.log10(1.365); sP.set(lgP); sK.set(lgK); fit(); });
  p.draw = g => {
    const { P, K } = cur();
    const f = x => G(x, P, K);
    const xe = Math.sqrt(K / (4 * P + K));
    g.fn(f, { color: g.c.accent, width: 3, from: 0.0005, to: 0.9995 });
    // equilibrium
    // dashed guide through the valley, broken where it would run through an axis title
    const vx = p.toPx(xe, 0)[0], o = p.toPx(0, 0), AY = Math.min(Math.max(o[1], 0), p.H), yOf = py => p.y[1] - py / p.H * (p.y[1] - p.y[0]);
    const cuts = [];
    if (vx < o[0] + 135) cuts.push([0, 24]);
    if (vx > p.W - 128) cuts.push(AY > 30 ? [AY - 26, AY - 4] : [AY + 4, AY + 26]);
    cuts.sort((a, b) => a[0] - b[0]).concat([[p.H, p.H]]).reduce((from, c) => { if (c[0] > from) g.line(xe, yOf(from), xe, yOf(c[0]), { color: g.c.muted, width: 1.4, dash: true }); return Math.max(from, c[1]); }, 0);
    // the label goes on the side where ξ is: there the tangent rises away from it. If that side has no room it goes on the other side and the tangent stops at the valley.
    const roomL = vx - o[0] > 100, roomR = vx + 96 < p.W, right = xi >= xe ? (roomR || !roomL) : !roomL;
    g.dot(xe, f(xe), { color: g.c.green, r: 5, label: '谷底：平衡', dy: 18, align: right ? 'left' : 'right', dx: right ? 8 : -8 });
    // tangent at xi
    const n = 1 + xi, a = (1 - xi) / n, b = 2 * xi / n;
    const Q = (b * P) * (b * P) / (a * P);
    const slope = RT * Math.log(Q / K);
    const y0 = f(xi), h = 0.13;
    const t0 = !right && xi > xe ? Math.max(xi - h, xe) : xi - h, t1 = right && xi < xe ? Math.min(xi + h, xe) : xi + h;
    g.line(t0, y0 + slope * (t0 - xi), t1, y0 + slope * (t1 - xi), { color: g.c.red, width: 2 });
    g.dot(xi, y0, { color: g.c.red, r: 5 });
    // which way the system rolls
    const dir = xi < xe - 0.004 ? 1 : xi > xe + 0.004 ? -1 : 0;
    const step = dir * Math.min(0.09, Math.abs(xe - xi));   // the arrow never overshoots the valley
    if (dir) g.arrow(xi, y0, xi + step, f(Math.min(0.999, Math.max(0.001, xi + step))), { color: g.c.ink, width: 2 });
    const way = dir > 0 ? 'Q < K°，切线向下倾，反应正向进行。' : dir < 0 ? 'Q > K°，切线向上倾，反应逆向进行。' : 'Q = K°，切线水平，系统停在这里。';
    out.html(['此刻 Q = ' + (Q >= 100 ? Q.toFixed(0) : Q.toPrecision(3)) + '，K° = ' + (K >= 100 ? K.toFixed(0) : K.toPrecision(3)) + '。切线斜率 ', { tex: '\\Delta_{\\mathrm r}G_{\\mathrm m}=RT\\ln(Q/K^{\\ominus})' }, ' = ' + (slope >= 0 ? '+' : '−') + Math.abs(slope).toFixed(2) + ' kJ·mol⁻¹。' + way + ' 谷底在 ξ = ' + xe.toFixed(3) + ' mol，也就是平衡转化率 ' + (xe * 100).toFixed(1) + '%。']);
  };
  fit();
});

W('drill-k', function (el, Plot) {
  const Rg = 8.314;
  Plot.drill(el, () => {
    const T = Plot.pick([298.15, 298.15, 350, 400, 500, 800]);
    if (Math.random() < 0.5) {
      const dG = Math.round((Math.random() * 120 - 60) * 10) / 10 || 5.2, K = Math.exp(-dG * 1000 / (Rg * T));
      return {
        q: [{ tex: T + '\\,\\mathrm K' }, ' 时某反应的 ', { tex: '\\Delta_{\\mathrm r}G_{\\mathrm m}^{\\ominus}=' + dG.toFixed(1) + '\\,\\mathrm{kJ\\cdot mol^{-1}}' }, '。求这个温度下的 ', { tex: 'K^{\\ominus}' }, '。'],
        ans: K, tol: 0.06, unit: '',
        sol: [{ tex: '\\ln K^{\\ominus}=-\\dfrac{\\Delta_{\\mathrm r}G_{\\mathrm m}^{\\ominus}}{RT}=-\\dfrac{' + dG.toFixed(1) + '\\times10^{3}}{8.314\\times' + T + '}=' + (-dG * 1000 / (Rg * T)).toFixed(2) }, '，所以 ', { tex: 'K^{\\ominus}=' + Plot.sciTex(K) }, '。', '\n', '差几个千焦，平衡常数就差几倍到几十倍，所以这类题允许 6% 的出入。']
      };
    }
    const lg = Math.round((Math.random() * 16 - 8) * 10) / 10 || 1.5, K = Math.pow(10, lg), dG = -Rg * T * Math.log(K) / 1000;
    return {
      q: [{ tex: T + '\\,\\mathrm K' }, ' 时某反应的 ', { tex: 'K^{\\ominus}=' + Plot.sciTex(K) }, '。求这个温度下的 ', { tex: '\\Delta_{\\mathrm r}G_{\\mathrm m}^{\\ominus}' }, '。'],
      ans: dG, abs: Math.max(0.02 * Math.abs(dG), 0.3), unit: 'kJ·mol⁻¹',
      sol: [{ tex: '\\Delta_{\\mathrm r}G_{\\mathrm m}^{\\ominus}=-RT\\ln K^{\\ominus}=-8.314\\times' + T + '\\times\\ln(' + Plot.sciTex(K) + ')=' + (dG * 1000).toFixed(0) + '\\,\\mathrm{J\\cdot mol^{-1}}=' + dG.toFixed(1) + '\\,\\mathrm{kJ\\cdot mol^{-1}}' }, '。', '\n', K > 1 ? 'K° 大于 1，ΔrGm° 为负。' : 'K° 小于 1，ΔrGm° 为正。', '符号和这句话对不上，就是负号丢了。']
    };
  });
});
