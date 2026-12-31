const K7 = 0.0592;
const f3 = v => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3);

W('c7-e-ph', function (el, Plot) {
  const ph = () => (Plot.ph ? Plot.ph() : 'φ');   // 电极电势的记号，跟着设置写 φ 或 E
  const OX = [
    { key: 'mn', name: 'MnO₄⁻/Mn²⁺', E0: 1.51, m: 8, n: 5, col: 'violet', dash: [13, 4], at: [.95, 1.62], ld: [.92, 1.60, .55] },
    { key: 'cr', name: 'Cr₂O₇²⁻/Cr³⁺', E0: 1.33, m: 14, n: 6, col: 'orange', dash: [11, 5], at: [3.75, .885], ld: [3.68, .885, 3.3] },
    { key: 'mno2', name: 'MnO₂/Mn²⁺', E0: 1.23, m: 4, n: 2, col: 'teal', dash: [3, 4], at: [2.15, .80], al: 'right', ld: [2.2, .83, 2.6] }
  ];
  const HAL = [
    { name: 'Cl₂/Cl⁻', red: 'Cl⁻', E0: 1.358, col: 'green' },
    { name: 'Br₂/Br⁻', red: 'Br⁻', E0: 1.066, col: 'red' },
    { name: 'I₂/I⁻', red: 'I⁻', E0: 0.5355, col: 'blue' }
  ];
  let sel = 'mn', pH = 3;
  const E = (o, x) => o.E0 - K7 * o.m / o.n * x;
  // the lines stop at pH 7; the strip to the right of it holds the names of the three halogen couples, clear of every line
  const narrow = (el.clientWidth || 800) < 520;
  const p = Plot.make(el, { x: [narrow ? -1.1 : -0.95, narrow ? 8.8 : 8.2], y: [-0.16, 1.78], height: 370, xlabel: 'pH', ylabel: ph() + ' / V', xstep: 1, ystep: 0.25,
    axesOpts: { xfmt: v => v > 7.5 ? '' : String(Math.round(v)) } });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  ctl.select({ label: '氧化剂', options: OX.map(o => [o.key, o.name]), value: sel }, v => { sel = v; p.redraw(); });
  ctl.slider({ label: 'pH', min: 0, max: 7, step: 0.05, value: pH, fmt: v => v.toFixed(2) }, v => { pH = v; p.redraw(); });
  p.draw = g => {
    const cur = OX.find(o => o.key === sel);
    HAL.forEach(h => {
      g.line(0, h.E0, 7, h.E0, { color: g.c[h.col], width: 2 });
      g.text(7, h.E0, h.name, { dx: 7, color: g.c[h.col], size: g.W < 520 ? 12 : 13.5 });
    });
    OX.forEach(o => { if (o !== cur) g.line(0, E(o, 0), 7, E(o, 7), { color: g.c[o.col], width: 1.8, dash: o.dash }); });
    g.line(0, E(cur, 0), 7, E(cur, 7), { color: g.c[cur.col], width: 3.5 });
    // each name stands beside its own line, tied to it by a short lead; the spots keep clear of the other lines and of the pH marks
    OX.forEach(o => { const [x, y, x1] = o.ld; g.line(x, y, x1, E(o, x1), { color: g.c[o.col], width: 1, dash: false }); g.text(o.at[0], o.at[1], o.name, { color: g.c[o.col], size: g.W < 520 ? 13 : 14, align: o.al || 'left' }); });
    HAL.forEach(h => {
      const x = (cur.E0 - h.E0) / (K7 * cur.m / cur.n);
      if (x > 0 && x < 7) g.dot(x, h.E0, { hollow: true, color: g.c[cur.col], label: 'pH ' + x.toFixed(2), dx: 8, dy: -14, labelColor: g.c.ink });
    });
    const e = E(cur, pH);
    g.line(pH, 0, pH, e, { color: g.c.muted, width: 1.4, dash: true }); // drop line from the point to the pH axis only
    g.dot(pH, e, { color: g.c[cur.col], r: 5.5 });
    const can = HAL.filter(h => e > h.E0).map(h => h.red), cannot = HAL.filter(h => e <= h.E0).map(h => h.red);
    out.html(['pH = ' + pH.toFixed(2) + ' 时，' + ph() + '(' + cur.name + ') = ' + cur.E0 + ' − ' + (K7 * cur.m / cur.n).toFixed(4) + ' × ' + pH.toFixed(2) + ' = ' + f3(e) + ' V。',
      can.length ? '它高于 ' + can.join('、') + ' 所在电对的水平线，按电势能氧化 ' + can.join('、') + '。' : '它低于三条水平线，按电势三种卤离子都氧化不了。',
      cannot.length && can.length ? '它低于 ' + cannot.join('、') + ' 所在电对的水平线，氧化不了 ' + cannot.join('、') + '。' : '']);
  };
});

W('c7-drill-nernst', function (el, Plot) {
  const lg = Math.log10;
  const cT = c => (c >= 1 ? c.toFixed(1) : c >= 0.01 ? c.toPrecision(2) : Plot.sciTex(c));
  Plot.drill(el, () => {
    const kind = Plot.pick(['metal', 'metal', 'ratio', 'ratio', 'acid', 'acid', 'ksp', 'gas']);
    if (kind === 'metal') {
      const M = Plot.pick([['Zn^{2+}', 'Zn', -0.763, 2], ['Cu^{2+}', 'Cu', 0.337, 2], ['Ag^+', 'Ag', 0.7996, 1], ['Pb^{2+}', 'Pb', -0.126, 2], ['Fe^{2+}', 'Fe', -0.440, 2]]);
      const c = Plot.pick([0.50, 0.20, 0.050, 0.010, 0.0010]), n = M[3], e = M[2] + K7 / n * lg(c), E0s = M[2] === -0.440 ? '-0.440' : String(M[2]);
      return { q: ['298 K 时，', { tex: 'c(\\mathrm{' + M[0] + '})=' + cT(c) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。求 ', { tex: '\\ph(\\mathrm{' + M[0] + '/' + M[1] + '})' }, '。已知 ', { tex: '\\ph^{\\ominus}=' + E0s + '\\,\\mathrm V' }, '。'], ans: e, abs: 0.003, unit: 'V',
        sol: ['金属是纯固体，对数里只有离子的浓度，', { tex: 'n=' + n }, '。', '\n', { tex: '\\ph=' + E0s + '+\\dfrac{0.0592}{' + n + '}\\lg ' + cT(c) + '=' + E0s + (K7 / n * lg(c) < 0 ? '' : '+') + (K7 / n * lg(c)).toFixed(4) + '=' + f3(e) + '\\,\\mathrm V' }] };
    }
    if (kind === 'ratio') {
      const P = Plot.pick([['Fe^{3+}', 'Fe^{2+}', 0.771, 1], ['Sn^{4+}', 'Sn^{2+}', 0.154, 2], ['Ce^{4+}', 'Ce^{3+}', 1.61, 1]]);
      const cs = [1.0, 0.10, 0.010, 0.0010], co = Plot.pick(cs), cr = Plot.pick(cs.filter(x => x !== co)), n = P[3], e = P[2] + K7 / n * lg(co / cr);
      return { q: ['298 K 时，溶液中 ', { tex: 'c(\\mathrm{' + P[0] + '})=' + cT(co) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '，', { tex: 'c(\\mathrm{' + P[1] + '})=' + cT(cr) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。求 ', { tex: '\\ph(\\mathrm{' + P[0] + '/' + P[1] + '})' }, '。已知 ', { tex: '\\ph^{\\ominus}=' + P[2] + '\\,\\mathrm V' }, '。'], ans: e, abs: 0.003, unit: 'V',
        sol: ['氧化型在分子，还原型在分母，', { tex: 'n=' + n }, '。', '\n', { tex: '\\ph=' + P[2] + '+\\dfrac{0.0592}{' + n + '}\\lg\\dfrac{' + cT(co) + '}{' + cT(cr) + '}=' + f3(e) + '\\,\\mathrm V' }] };
    }
    if (kind === 'acid') {
      const P = Plot.pick([['MnO_4^-', 'Mn^{2+}', 1.51, 8, 5], ['Cr_2O_7^{2-}', 'Cr^{3+}', 1.33, 14, 6], ['MnO_2', 'Mn^{2+}', 1.23, 4, 2]]);
      const pH = Plot.pick([1, 2, 3]) + Plot.pick([0, 0.5]), e = P[2] - K7 * P[3] / P[4] * pH;
      return { q: ['298 K 时，溶液的 pH = ' + pH.toFixed(2) + '，电对 ', { tex: '\\mathrm{' + P[0] + '/' + P[1] + '}' }, ' 中其余物质都处于标准态。求它的电极电势。已知 ', { tex: '\\ph^{\\ominus}=' + P[2] + '\\,\\mathrm V' }, '，半反应中有 ' + P[3] + ' 个 ', { tex: '\\mathrm{H^+}' }, '，转移 ' + P[4] + ' 个电子。'], ans: e, abs: 0.004, unit: 'V',
        sol: [{ tex: '\\ph=\\ph^{\\ominus}-0.0592\\times\\dfrac{' + P[3] + '}{' + P[4] + '}\\times\\mathrm{pH}=' + P[2] + '-' + (K7 * P[3] / P[4]).toFixed(4) + '\\times' + pH.toFixed(2) + '=' + f3(e) + '\\,\\mathrm V' }, '\n', '氢离子的个数是对数里的指数，除以电子数以后成了 pH 前面的系数。'] };
    }
    if (kind === 'ksp') {
      const S = Plot.pick([['AgCl', 'Cl^-', 1.77e-10], ['AgBr', 'Br^-', 5.35e-13], ['AgI', 'I^-', 8.52e-17]]);
      const c = Plot.pick([1.0, 0.10, 0.010]), e = 0.7996 + K7 * lg(S[2] / c);
      return { q: ['298 K 时，银电极插在有 ', { tex: '\\mathrm{' + S[0] + '}' }, ' 固体的溶液里，', { tex: 'c(\\mathrm{' + S[1] + '})=' + cT(c) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。求银电极的电极电势。已知 ', { tex: '\\ph^{\\ominus}(\\mathrm{Ag^+/Ag})=0.7996\\,\\mathrm V' }, '，', { tex: 'K_{\\mathrm{sp}}^{\\ominus}(\\mathrm{' + S[0] + '})=' + Plot.sciTex(S[2]) }, '。'], ans: e, abs: 0.004, unit: 'V',
        sol: ['银离子的浓度由溶度积控制：', { tex: 'c(\\mathrm{Ag^+})=\\dfrac{K_{\\mathrm{sp}}^{\\ominus}}{c(\\mathrm{' + S[1] + '})}=' + Plot.sciTex(S[2] / c) }, '。', '\n', { tex: '\\ph=0.7996+0.0592\\lg(' + Plot.sciTex(S[2] / c) + ')=' + f3(e) + '\\,\\mathrm V' }] };
    }
    const c = Plot.pick([0.010, 0.10, 2.0, 6.0]), e = 1.358 - K7 * lg(c);
    return { q: ['298 K 时，氯气的分压为 100 kPa，', { tex: 'c(\\mathrm{Cl^-})=' + cT(c) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。求 ', { tex: '\\ph(\\mathrm{Cl_2/Cl^-})' }, '。已知 ', { tex: '\\ph^{\\ominus}=1.358\\,\\mathrm V' }, '。'], ans: e, abs: 0.003, unit: 'V',
      sol: ['半反应 ', { tex: '\\mathrm{Cl_2}+2\\mathrm e^-\\rightleftharpoons2\\mathrm{Cl^-}' }, '，氯气的分压等于标准压力，分子是 1；氯离子在还原型一侧，浓度要平方。', '\n', { tex: '\\ph=1.358+\\dfrac{0.0592}{2}\\lg\\dfrac{1}{(' + cT(c) + ')^2}=' + f3(e) + '\\,\\mathrm V' }] };
  });
});
