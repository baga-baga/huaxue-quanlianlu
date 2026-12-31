W('c5-distribution', function (el, Plot) {
  const ACIDS = {
    hac: { name: '醋酸 HAc', pk: [4.75], sp: ['HAc', 'Ac⁻'] },
    h2co3: { name: '碳酸 H₂CO₃', pk: [6.37, 10.25], sp: ['H₂CO₃', 'HCO₃⁻', 'CO₃²⁻'] },
    h3po4: { name: '磷酸 H₃PO₄', pk: [2.12, 7.21, 12.66], sp: ['H₃PO₄', 'H₂PO₄⁻', 'HPO₄²⁻', 'PO₄³⁻'] },
    h2c2o4: { name: '草酸 H₂C₂O₄', pk: [1.23, 4.19], sp: ['H₂C₂O₄', 'HC₂O₄⁻', 'C₂O₄²⁻'] }
  };
  let key = 'h2co3', pH = 7.4;
  const narrow = (el.clientWidth || 800) < 520;
  const p = Plot.make(el, { x: [narrow ? -1.9 : -0.9, 14.6], y: [-0.17, 1.45], height: 340, xlabel: 'pH', ylabel: '分布系数 δ', xstep: 2, ystep: 0.2, axesOpts: { yfmt: v => v > 1.01 ? '' : String(+v.toFixed(1)) } });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  // fractions of the species H_nA, H_(n-1)A, …, A at a given pH
  const delta = (pk, x) => {
    const h = Math.pow(10, -x), n = pk.length, t = [];
    let term = Math.pow(h, n);
    t.push(term);
    for (let i = 0; i < n; i++) { term = term * Math.pow(10, -pk[i]) / h; t.push(term); }
    const s = t.reduce((a, b) => a + b, 0);
    return t.map(v => v / s);
  };
  ctl.select({ label: '酸', options: Object.keys(ACIDS).map(k => [k, ACIDS[k].name]), value: key }, v => { key = v; p.redraw(); });
  ctl.slider({ label: 'pH', min: 0, max: 14, step: 0.05, value: pH, fmt: v => v.toFixed(2) }, v => { pH = v; p.redraw(); });
  const f3 = v => v >= 0.0995 ? v.toFixed(3) : v >= 0.001 ? v.toPrecision(2) : v < 1e-12 ? '0' : v.toExponential(1).replace(/e([-+])(\d+)/, (m, sg, dg) => '×10' + (sg === '-' ? '⁻' : '') + dg.replace(/\d/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]));
  p.draw = g => {
    const a = ACIDS[key], cols = [g.c.red, g.c.orange, g.c.green, g.c.blue], n = a.sp.length;
    const small = g.W < 520;
    let lastR = -1e9; // right edge (px) of the previous pKa label; a label that would run into it is pushed right
    a.pk.forEach((k, i) => {
      g.line(k, 0, k, 1.03, { color: g.c.muted, width: 1.4, dash: true });
      g.dot(k, 0.5, { color: g.c.ink2, r: 3.5, hollow: true });
      const lab = 'pKa' + (a.pk.length > 1 ? '₁₂₃'[i] : '') + ' ' + k.toFixed(2), w = 6.3 * lab.length;
      const align = k > 12 ? 'right' : k < 2 ? 'left' : 'center';
      let dx = k > 12 ? 30 : k < 2 ? -14 : 0;
      const left = g.X(k) + dx - (align === 'center' ? w / 2 : align === 'right' ? w : 0);
      if (left < lastR + 6) dx += lastR + 6 - left;
      lastR = Math.max(left, lastR + 6) + w;
      g.text(k, 1.075, lab, { align, dx, size: 12, color: g.c.ink2 });
    });
    for (let i = 0; i < n; i++) g.fn(x => delta(a.pk, x)[i], { color: cols[i], width: 2.6, from: 0, to: 14 });
    // legend along the top, one row below the axis name and clear of the 1.2 grid line
    const step = 14.4 / n, ly = 1.255;
    for (let i = 0; i < n; i++) {
      const x0 = 0.3 + i * step;
      g.line(x0, ly, x0 + (small ? 0.5 : 0.7), ly, { color: cols[i], width: 3.5 });
      g.text(x0 + (small ? 0.7 : 0.95), ly, a.sp[i], { color: cols[i], size: small ? 12 : 13.5 });
    }
    // the chosen pH
    g.line(pH, 0, pH, 1.02, { color: g.c.ink, width: 1.5 });
    const d = delta(a.pk, pH);
    d.forEach((v, i) => g.dot(pH, v, { color: cols[i], r: 4.5 }));
    let top = 0; d.forEach((v, i) => { if (v > d[top]) top = i; });
    const parts = ['pH = ' + pH.toFixed(2) + ' 时：'];
    d.forEach((v, i) => { parts.push('δ(' + a.sp[i] + ') = ' + f3(v) + (i < n - 1 ? '，' : '。')); });
    const tie = d.filter(v => Math.abs(v - d[top]) < 0.02).length > 1;
    parts.push(tie ? '这里有两种型体几乎各占一半，pH 正好在某一级 pKa 附近。' : '占优的型体是 ' + a.sp[top] + '。');
    out.html(parts);
  };
});

W('c5-drill-distribution', function (el, Plot) {
  const MONO = [
    { acid: '\\mathrm{HAc}', base: '\\mathrm{Ac^-}', ka: 1.76e-5 },
    { acid: '\\mathrm{HCOOH}', base: '\\mathrm{HCOO^-}', ka: 1.77e-4 },
    { acid: '\\mathrm{NH_4^+}', base: '\\mathrm{NH_3}', ka: 5.65e-10 },
    { acid: '\\mathrm{HCN}', base: '\\mathrm{CN^-}', ka: 4.93e-10 },
    { acid: '\\mathrm{HF}', base: '\\mathrm{F^-}', ka: 3.53e-4 }
  ];
  const DI = [
    { acid: '\\mathrm{H_2CO_3}', mid: '\\mathrm{HCO_3^-}', k1: 4.30e-7, k2: 5.61e-11 },
    { acid: '\\mathrm{H_2C_2O_4}', mid: '\\mathrm{HC_2O_4^-}', k1: 5.90e-2, k2: 6.40e-5 },
    { acid: '\\mathrm{H_2S}', mid: '\\mathrm{HS^-}', k1: 9.1e-8, k2: 1.1e-12 }
  ];
  const r2 = v => Math.round(v * 100) / 100;
  Plot.drill(el, () => {
    const kind = Plot.pick(['mono', 'mono', 'di', 'target']);
    if (kind === 'mono') {
      const a = Plot.pick(MONO), pka = -Math.log10(a.ka);
      const pH = r2(pka + (Math.random() * 3 - 1.5)), h = Math.pow(10, -pH);
      const askBase = Math.random() < 0.5, dA = h / (h + a.ka), dB = a.ka / (h + a.ka);
      const c = Plot.pick([0.050, 0.10, 0.20]);
      const ans = c * (askBase ? dB : dA);
      return {
        q: ['某溶液中 ', { tex: a.acid }, ' 与 ', { tex: a.base }, ' 的总浓度为 ', { tex: c.toFixed(c < 0.1 ? 3 : 2) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '，pH 为 ', { tex: pH.toFixed(2) }, '。已知 ', { tex: 'K_{\\mathrm a}(' + a.acid + ')=' + Plot.sciTex(a.ka) }, '。求 ', { tex: askBase ? a.base : a.acid }, ' 的平衡浓度。'],
        ans: ans, tol: 0.03, unit: 'mol·L⁻¹',
        sol: [{ tex: '[\\mathrm{H^+}]=10^{-' + pH.toFixed(2) + '}=' + Plot.sciTex(h) }, '。', '\n',
          askBase ? { tex: '\\delta=\\dfrac{K_{\\mathrm a}}{[\\mathrm{H^+}]+K_{\\mathrm a}}=\\dfrac{' + Plot.sciTex(a.ka) + '}{' + Plot.sciTex(h) + '+' + Plot.sciTex(a.ka) + '}=' + dB.toPrecision(3) }
            : { tex: '\\delta=\\dfrac{[\\mathrm{H^+}]}{[\\mathrm{H^+}]+K_{\\mathrm a}}=\\dfrac{' + Plot.sciTex(h) + '}{' + Plot.sciTex(h) + '+' + Plot.sciTex(a.ka) + '}=' + dA.toPrecision(3) },
          '，平衡浓度 ', { tex: '=c\\,\\delta=' + Plot.sciTex(ans) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。', '\n',
          'pH ' + (pH > pka ? '高于' : '低于') + ' pKa（' + pka.toFixed(2) + '），所以' + (pH > pka ? '碱型' : '酸型') + '占多数，拿这一点检查有没有把两个公式用反。']
      };
    }
    if (kind === 'di') {
      const a = Plot.pick(DI), p1 = -Math.log10(a.k1), p2 = -Math.log10(a.k2);
      const pH = r2(p1 - 1 + Math.random() * (p2 - p1 + 2)), h = Math.pow(10, -pH);
      const t0 = h * h, t1 = a.k1 * h, t2 = a.k1 * a.k2, D = t0 + t1 + t2;
      return {
        q: ['已知 ', { tex: a.acid }, ' 的 ', { tex: 'K_{\\mathrm{a1}}=' + Plot.sciTex(a.k1) + ',\\ K_{\\mathrm{a2}}=' + Plot.sciTex(a.k2) }, '。pH 为 ', { tex: pH.toFixed(2) }, ' 时，', { tex: a.mid }, ' 的分布系数是多少？'],
        ans: t1 / D, tol: 0.03, unit: '',
        sol: [{ tex: '[\\mathrm{H^+}]=' + Plot.sciTex(h) }, '。分母的三项依次是', '\n',
          { tex: '[\\mathrm{H^+}]^2=' + Plot.sciTex(t0) + ',\\quad K_{\\mathrm{a1}}[\\mathrm{H^+}]=' + Plot.sciTex(t1) + ',\\quad K_{\\mathrm{a1}}K_{\\mathrm{a2}}=' + Plot.sciTex(t2) }, '。', '\n',
          { tex: '\\delta_1=\\dfrac{K_{\\mathrm{a1}}[\\mathrm{H^+}]}{D}=\\dfrac{' + Plot.sciTex(t1) + '}{' + Plot.sciTex(D) + '}=' + (t1 / D).toPrecision(3) }, '。', '\n',
          '中间型体对应分母的中间一项。两个 pKa 是 ' + p1.toFixed(2) + ' 和 ' + p2.toFixed(2) + '，pH 落在它们之间时这一项最大。']
      };
    }
    const a = Plot.pick(MONO), pka = -Math.log10(a.ka), pct = Plot.pick([10, 20, 25, 75, 80, 90, 95, 99]);
    const ratio = pct / (100 - pct), ans = r2(pka) + Math.log10(ratio);
    return {
      q: ['已知 ', { tex: 'K_{\\mathrm a}(' + a.acid + ')=' + Plot.sciTex(a.ka) }, '。要使这对共轭酸碱中 ', { tex: a.base }, ' 占 ' + pct + '%，溶液的 pH 应为多少？'],
      ans: ans, abs: 0.02, unit: '',
      sol: [{ tex: a.base }, ' 占 ' + pct + '%，', { tex: a.acid }, ' 占 ' + (100 - pct) + '%，两者之比为 ', { tex: ratio.toPrecision(3) }, '。', '\n',
        { tex: '\\dfrac{[\\text{碱型}]}{[\\text{酸型}]}=10^{\\,\\mathrm{pH}-\\mathrm pK_{\\mathrm a}}' }, '，所以 ',
        { tex: '\\mathrm{pH}=\\mathrm pK_{\\mathrm a}+\\lg ' + ratio.toPrecision(3) + '=' + pka.toFixed(2) + (Math.log10(ratio) >= 0 ? '+' : '-') + Math.abs(Math.log10(ratio)).toFixed(2) + '=' + ans.toFixed(2) }, '。']
    };
  });
});
