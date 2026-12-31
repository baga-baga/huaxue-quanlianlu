const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sci = v => {
  if (!isFinite(v) || v === 0) return String(v);
  const e = Math.floor(Math.log10(Math.abs(v)));
  if (e >= -2 && e < 4) return v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toPrecision(2);
  const m = v / Math.pow(10, e);
  return m.toFixed(1) + '×10' + String(e).split('').map(ch => SUP[ch]).join('');
};

W('boltzmann-dist', function (el, Plot) {
  const R = 8.314e-3; // kJ/(mol·K)
  let T = 300, Ea = 10;
  const EMAX = 40;
  const p = Plot.make(el, { x: [-5, EMAX + 0.8], y: [-0.062, 0.34], height: 330, xlabel: '', ylabel: '分布密度', xstep: 5, ystep: 0.05, axesOpts: { yfmt: y => y < 0 ? '' : String(+y.toFixed(6)) } });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  const dens = (E, t) => { const rt = R * t; return E <= 0 ? 0 : 2 / Math.sqrt(Math.PI) * Math.pow(rt, -1.5) * Math.sqrt(E) * Math.exp(-E / rt); };
  // fraction of molecules with energy above E: integrate the tail in x = E/RT with Simpson's rule
  const frac = (E, t) => {
    const x0 = E / (R * t), n = 2000, h = 40 / n;
    const f = x => Math.sqrt(x) * Math.exp(-(x - x0));
    let s = f(x0) + f(x0 + 40);
    for (let i = 1; i < n; i++) s += f(x0 + i * h) * (i % 2 ? 4 : 2);
    return 2 / Math.sqrt(Math.PI) * s * h / 3 * Math.exp(-x0);
  };
  ctl.slider({ label: '温度 T', min: 200, max: 1500, step: 10, value: T, fmt: v => v + ' K' }, v => { T = v; p.redraw(); });
  ctl.slider({ label: '能量门槛 Ea', min: 5, max: 40, step: 0.5, value: Ea, fmt: v => v + ' kJ·mol⁻¹' }, v => { Ea = v; p.redraw(); });
  p.draw = g => {
    g.fn(E => dens(E, 300), { color: g.c.muted, width: 1.5, dash: true, from: 0, to: EMAX });
    g.fillBetween(E => dens(E, T), 0, Ea, EMAX, { fill: g.c.red, alpha: 0.45 });
    g.fn(E => dens(E, T), { color: g.c.accent, width: 3, from: 0, to: EMAX });
    // axis title under the tick numbers: at the right end of the axis, where the engine puts it, the tails of the curves and the threshold line run through it
    const AY = p.toPx(0, 0)[1];
    if (g._label) g._label('分子的能量 / (kJ·mol⁻¹)', p.toPx(EMAX / 2, 0)[0], AY + 25, 'center', 'top', true); else g.text(EMAX / 2, 0, '分子的能量 / (kJ·mol⁻¹)', { align: 'center', dy: 33, color: g.c.muted, italic: true, size: 13 });
    // threshold line: starts at the axis (the tick numbers below stay readable) and is broken where it would cross the note on the dashed curve
    const ex = p.toPx(Ea, 0)[0], noteY = p.toPx(0, 0.27)[1], noteL = p.toPx(EMAX, 0)[0] - 6 - 150, yOf = py => p.y[1] - py / p.H * (p.y[1] - p.y[0]);
    const atTitle = ex < p.toPx(0, 0)[0] + 66;   // narrow screen, low threshold: the line would run through the title of the vertical axis
    const cuts = atTitle ? [[0, 24]] : ex > noteL ? [[noteY - 11, noteY + 11]] : [];
    cuts.concat([[AY, AY]]).reduce((from, c) => { if (c[0] > from) g.line(Ea, yOf(from), Ea, yOf(c[0]), { color: g.c.red, width: 1.4, dash: true }); return Math.max(from, c[1]); }, 0);
    g.text(Ea, 0.315, '门槛 Ea', { color: g.c.red, align: Ea > 30 ? 'right' : 'left', dx: Ea > 30 ? -6 : 6, dy: atTitle ? 20 : 0 });
    g.text(EMAX, 0.27, '虚线：300 K 时的分布', { color: g.c.muted, align: 'right', dx: -6 });
    const f = frac(Ea, T), f0 = frac(Ea, 300), b = Math.exp(-Ea / (R * T));
    out.html(['能量超过门槛的分子占 ' + sci(f) + '。玻耳兹曼因子 ', { tex: '\\mathrm e^{-E_{\\mathrm a}/RT}' }, ' = ' + sci(b) + '，两者只差一个几倍的系数。', T === 300 ? '把温度往上拖，看红色面积怎么涨。' : '同一个门槛在 300 K 时占 ' + sci(f0) + '，现在是它的 ' + sci(f / f0) + ' 倍。']);
  };
});

W('barrier', function (el, Plot) {
  const R = 8.314e-3;
  let Ea = 184.1, dH = 9, cut = 79.5, T = 503;
  const p = Plot.make(el, { x: [0, 1], y: [-40, 230], height: 360, axes: false, grid: false });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  const sm = u => u * u * (3 - 2 * u);
  const path = (top, s) => {
    if (s <= 0.22) return 0;
    if (s >= 0.78) return dH;
    const u = (s - 0.22) / 0.56;
    return u < 0.5 ? top * sm(2 * u) : top - (top - dH) * sm(2 * u - 1);
  };
  const lim = () => Math.max(0, Ea - Math.max(0, dH) - 8);
  const fit = () => { if (dH > Ea - 10) { dH = Math.floor(Ea - 10); sH.set(dH); } if (cut > lim()) { cut = lim(); sC.set(cut); } p.setView(null, [Math.min(0, dH) - 0.22 * (Ea - Math.min(0, dH)), Ea + 0.16 * (Ea - Math.min(0, dH))]); };
  const sE = ctl.slider({ label: '不加催化剂的 Ea(正)', min: 40, max: 300, step: 0.1, value: Ea, fmt: v => v.toFixed(1) + ' kJ·mol⁻¹' }, v => { Ea = v; fit(); });
  const sC = ctl.slider({ label: '催化剂把能垒降低', min: 0, max: 200, step: 0.5, value: cut, fmt: v => v.toFixed(1) + ' kJ·mol⁻¹' }, v => { cut = Math.min(v, lim()); fit(); });
  const sH = ctl.slider({ label: '反应焓变 ΔH', min: -150, max: 150, step: 1, value: dH, fmt: v => (v > 0 ? '+' : '') + v + ' kJ·mol⁻¹' }, v => { dH = v; fit(); });
  const sT = ctl.slider({ label: '温度 T', min: 250, max: 1000, step: 1, value: T, fmt: v => v + ' K' }, v => { T = v; p.redraw(); });
  ctl.button('碘化氢分解，金作催化剂，503 K', () => { Ea = 184.1; dH = 9; cut = 79.5; T = 503; sE.set(Ea); sH.set(dH); sC.set(cut); sT.set(T); fit(); });
  p.draw = g => {
    const top2 = Ea - cut, lo = Math.min(0, dH);
    const pk = Math.abs(p.toPx(0, 1)[1] - p.toPx(0, 0)[1]);   // pixels per kJ/mol
    const tight = Math.abs(dH) * pk < 24;   // the two end levels are less than a line of text apart
    const revPx = (Ea - dH) * pk;           // height of the reverse barrier on screen
    g.line(0.02, 0, 0.22, 0, { color: g.c.ink, width: 3 });
    g.line(0.78, dH, 0.98, dH, { color: g.c.ink, width: 3 });
    g.text(0.12, 0, '反应物', { align: 'center', dy: 18, color: g.c.ink });
    g.text(0.82, dH, '生成物', { align: 'center', dy: (dH < 0 && tight) || (dH > 0 && revPx < 60) ? 15 : -11, color: g.c.ink });   // under its line when the space above is taken
    g.line(0.22, 0, 0.98, 0, { color: g.c.muted, dash: true, width: 1 });
    g.fn(s => path(Ea, s), { color: g.c.ink, width: 2.5, from: 0.22, to: 0.78 });
    if (cut > 0) g.fn(s => path(top2, s), { color: g.c.accent, width: 3, from: 0.22, to: 0.78 });
    g.text(0.5, Ea, '活化配合物', { align: 'center', dy: -10, color: g.c.ink });
    // activation energies: forward on the left, reverse on the right
    g.line(0.3, Ea, 0.5, Ea, { color: g.c.muted, dash: true, width: 1 });
    g.line(0.5, Ea, 0.7, Ea, { color: g.c.muted, dash: true, width: 1 });
    g.arrow(0.3, 0, 0.3, Ea, { color: g.c.ink, width: 1.5 });
    g.text(0.3, Ea / 2, 'Ea(正) ' + Ea.toFixed(1), { align: 'right', dx: -6, color: g.c.ink });
    g.arrow(0.7, dH, 0.7, Ea, { color: g.c.ink, width: 1.5 });
    // beside the upper part of its arrow, clear of the ΔH arrow; above the top level when the arrow is too short to hold it
    g.text(0.7, revPx < 30 ? Ea : dH < 0 ? Ea / 2 : (Ea + dH) / 2, 'Ea(逆) ' + (Ea - dH).toFixed(1), { align: 'left', dx: 6, dy: revPx < 30 ? -10 : 0, color: g.c.ink });
    if (cut > 0) {
      g.arrow(0.39, 0, 0.39, top2, { color: g.c.accent, width: 1.5 });   // far enough apart for the label between them on a narrow screen
      g.arrow(0.61, dH, 0.61, top2, { color: g.c.accent, width: 1.5 });
      g.text(0.5, top2, '有催化剂', { align: 'center', dy: 16, color: g.c.accent });
    }
    if (dH !== 0) {
      // label to the right of its arrow; when the two levels are too close for it to fit between them, it goes under the lower one
      g.arrow(0.9, 0, 0.9, dH, { color: g.c.red, width: 1.5 });
      g.text(0.9, tight ? lo : dH / 2, 'ΔH', { dx: 7, dy: tight ? 13 : 0, color: g.c.red });
    }
    const times = Math.exp(cut / (R * T));
    out.html(cut > 0
      ? ['不加催化剂：Ea(正) = ' + Ea.toFixed(1) + '，Ea(逆) = ' + (Ea - dH).toFixed(1) + '。加催化剂：Ea(正) = ' + top2.toFixed(1) + '，Ea(逆) = ' + (top2 - dH).toFixed(1) + '，单位 kJ·mol⁻¹。两个方向都降了 ' + cut.toFixed(1) + '，ΔH 没有变。' + T + ' K 下正、逆反应的速率常数都变成原来的 ' + sci(times) + ' 倍，K° 不变。']
      : ['没有催化剂：Ea(正) = ' + Ea.toFixed(1) + '，Ea(逆) = ' + (Ea - dH).toFixed(1) + ' kJ·mol⁻¹，两者之差就是 ΔH。把第二个滑块往右拖，给反应另开一条路。']);
  };
  fit();
});

W('drill-kinetics', function (el, Plot) {
  const Rg = 8.314;
  Plot.drill(el, () => {
    const kind = Plot.pick(['half', 'left', 'ratio', 'ea']);
    if (kind === 'half') {
      const k = +(Math.pow(10, -4 + Math.random() * 3)).toPrecision(3), t = Math.LN2 / k;
      return { q: ['某一级反应的速率常数 ', { tex: 'k=' + Plot.sciTex(k) + '\\,\\mathrm{s^{-1}}' }, '。它的半衰期是多少？'], ans: t, tol: 0.02, unit: 's',
        sol: [{ tex: 't_{1/2}=\\dfrac{\\ln 2}{k}=\\dfrac{0.693}{' + Plot.sciTex(k) + '}=' + Plot.sciTex(t) + '\\,\\mathrm s' }, '。一级反应的半衰期与起始浓度无关。'] };
    }
    if (kind === 'left') {
      const th = Plot.pick([5, 8, 12, 20, 30, 45]), t = th * Plot.pick([0.5, 1.5, 2.5, 3, 4]), f = Math.pow(0.5, t / th) * 100;
      return { q: ['某一级反应的半衰期是 ', { tex: th + '\\,\\mathrm{min}' }, '。反应进行 ', { tex: t + '\\,\\mathrm{min}' }, ' 后，反应物还剩起始量的百分之几？'], ans: f, tol: 0.03, unit: '%',
        sol: ['经过的时间是 ', { tex: (t / th) + '' }, ' 个半衰期，剩下 ', { tex: '(1/2)^{' + (t / th) + '}=' + (f / 100).toPrecision(3) }, '，即 ' + f.toPrecision(3) + '%。', '\n', '也可以先求 ', { tex: 'k=\\ln2/t_{1/2}' }, '，再代 ', { tex: 'c/c_0=\\mathrm e^{-kt}' }, '，结果相同。'] };
    }
    const Ea = Math.round(40 + Math.random() * 110), T1 = Plot.pick([288, 298, 308, 320]), T2 = T1 + Plot.pick([10, 15, 20, 30, 40]);
    const ratio = Math.exp(Ea * 1000 / Rg * (1 / T1 - 1 / T2));
    if (kind === 'ratio') {
      return { q: ['某反应的活化能 ', { tex: 'E_{\\mathrm a}=' + Ea + '\\,\\mathrm{kJ\\cdot mol^{-1}}' }, '。温度从 ', { tex: T1 + '\\,\\mathrm K' }, ' 升到 ', { tex: T2 + '\\,\\mathrm K' }, '，速率常数变成原来的多少倍？'], ans: ratio, tol: 0.05, unit: '倍',
        sol: [{ tex: '\\ln\\dfrac{k_2}{k_1}=\\dfrac{E_{\\mathrm a}}{R}\\Bigl(\\dfrac1{T_1}-\\dfrac1{T_2}\\Bigr)=\\dfrac{' + Ea + '\\times10^{3}}{8.314}\\Bigl(\\dfrac1{' + T1 + '}-\\dfrac1{' + T2 + '}\\Bigr)=' + Math.log(ratio).toFixed(3) }, '，所以 ', { tex: 'k_2/k_1=' + Plot.sciTex(ratio) }, '。'] };
    }
    const r = +ratio.toPrecision(3), EaBack = Rg * Math.log(r) / (1 / T1 - 1 / T2) / 1000;
    return { q: ['某反应在 ', { tex: T2 + '\\,\\mathrm K' }, ' 时的速率常数是 ', { tex: T1 + '\\,\\mathrm K' }, ' 时的 ', { tex: r + '' }, ' 倍。求它的活化能。'], ans: EaBack, tol: 0.03, unit: 'kJ·mol⁻¹',
      sol: [{ tex: 'E_{\\mathrm a}=\\dfrac{R\\ln(k_2/k_1)}{1/T_1-1/T_2}=\\dfrac{8.314\\times\\ln ' + r + '}{1/' + T1 + '-1/' + T2 + '}=' + Plot.sciTex(EaBack * 1000, 4) + '\\,\\mathrm{J\\cdot mol^{-1}}\\approx' + EaBack.toFixed(1) + '\\,\\mathrm{kJ\\cdot mol^{-1}}' }, '。'] };
  });
});
