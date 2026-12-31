/* 6.3 分步沉淀：两种离子的混合液里滴加 AgNO3，各离子浓度的对数随加入量的变化 */
W('c6-fractional', function (el, Plot) {
  const PAIRS = {
    icl: { name: 'I⁻ 和 Cl⁻', a: 'I⁻', b: 'Cl⁻', at: '\\mathrm{I^-}', bt: '\\mathrm{Cl^-}', K1: 8.52e-17, K2: 1.77e-10, n2: 1 },
    brcl: { name: 'Br⁻ 和 Cl⁻', a: 'Br⁻', b: 'Cl⁻', at: '\\mathrm{Br^-}', bt: '\\mathrm{Cl^-}', K1: 5.35e-13, K2: 1.77e-10, n2: 1 },
    clcro: { name: 'Cl⁻ 和 CrO₄²⁻', a: 'Cl⁻', b: 'CrO₄²⁻', at: '\\mathrm{Cl^-}', bt: '\\mathrm{CrO_4^{2-}}', K1: 1.77e-10, K2: 1.12e-12, n2: 2 }
  };
  const XMAX = 3.3, Y0 = 18;       // plotted y = lg c + 18: the lowest curve (about 10⁻¹⁵·²) stays clear of the axis name above the x axis
  let key = 'icl', lgc0 = -2, xa = 1.2;
  const neg = v => { const r = Math.round(v); return r === 0 ? '0' : '−' + Math.abs(r); };
  const p = Plot.make(el, { x: [-0.17 * XMAX, 1.03 * XMAX], y: [-2.2, 19.6], height: 380, axes: false, xstep: 0.5, ystep: 2 });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  // free [Ag+] when a mol/L of AgNO3 has been added (volume change ignored)
  const state = (P, c0, a) => {
    const first = g => Math.min(c0, P.K1 / g), second = g => Math.min(c0, P.n2 === 1 ? P.K2 / g : P.K2 / (g * g));
    let lo = -22, hi = 1;
    for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2, g = Math.pow(10, m); if (g + (c0 - first(g)) + P.n2 * (c0 - second(g)) > a) hi = m; else lo = m; }
    const g = Math.pow(10, (lo + hi) / 2);
    return { g, c1: first(g), c2: second(g) };
  };
  ctl.select({ label: '离子对', value: key, options: Object.keys(PAIRS).map(k => [k, PAIRS[k].name]) }, v => { key = v; p.redraw(); });
  ctl.slider({ label: '起始浓度（两种相同）', min: -3, max: -1, step: 0.1, value: lgc0, fmt: v => (+Math.pow(10, v).toPrecision(2)) + ' mol·L⁻¹' }, v => { lgc0 = v; p.redraw(); });
  ctl.slider({ label: 'AgNO₃ 加入量 n/n₀', min: 0.02, max: XMAX, step: 0.01, value: xa, fmt: v => v.toFixed(2) }, v => { xa = v; p.redraw(); });
  p.draw = g => {
    const P = PAIRS[key], c0 = Math.pow(10, lgc0);
    // axes drawn by hand so that the crossing is labelled 0 (it is x = 0 but lg c = −18, not an origin)
    const L = g._label; g._label = function (s) { const a = Array.prototype.slice.call(arguments); if (s === 'O') a[0] = '0'; return L.apply(g, a); };
    const small = g.W < 520;
    g.axes({ xlabel: small ? 'n/n₀' : 'n(AgNO₃) / n₀', ylabel: 'lg c', yfmt: v => neg(v - Y0) }); g._label = L;
    const Y = c => Math.log10(c) + Y0;
    g.hline(Y(1e-5), { color: g.c.muted, dash: true, width: 1.5 });
    // at the left end, where every curve is still far above the line (at the right end the second ion drops through it)
    g.text(0.05, Y(1e-5), small ? '10⁻⁵ 沉淀完全' : '10⁻⁵：算作沉淀完全', { color: g.c.muted, dy: -9, size: small ? 11 : 12 });
    g.fn(x => Y(state(P, c0, x * c0).g), { color: g.c.muted, width: 1.5, dash: true, from: 0.01, to: XMAX });
    g.fn(x => Y(state(P, c0, x * c0).c2), { color: g.c.orange, width: 3, from: 0, to: XMAX });
    g.fn(x => Y(state(P, c0, x * c0).c1), { color: g.c.accent, width: 3, from: 0, to: XMAX });
    // the moment the second precipitate starts
    const g2 = P.n2 === 1 ? P.K2 / c0 : Math.sqrt(P.K2 / c0), left = P.K1 / g2, xs = (g2 + c0 - left) / c0;
    // both vertical markers run from the axis up to just under the legend row, so they cross neither the tick numbers nor the legend
    g.line(xs, 0, xs, 18.2, { color: g.c.red, dash: true, width: 1 });
    g.dot(xs, Y(left), { color: g.c.red, r: 5 });
    g.text(xs, 0.9, '此刻 ' + P.b + ' 开始沉淀', { color: g.c.red, dx: 7, size: 12 });
    const s = state(P, c0, xa * c0);
    // under the axis name at the right end the slider's line starts above the name instead of at the axis
    const underName = g.X(xa) > g.W - (small ? 46 : 112);
    g.line(xa, underName ? g.IY(g.Y(0) - 26) : 0, xa, 18.2, { color: g.c.muted, dash: true, width: 1 });
    g.dot(xa, Y(s.c1), { color: g.c.accent, r: 4 }); g.dot(xa, Y(s.c2), { color: g.c.orange, r: 4 });
    const lx = [0.45, 1.15, 2.05];
    g.text(lx[0], 19, '━ ' + P.a, { color: g.c.accent, size: 12, bold: true });
    g.text(lx[1], 19, '━ ' + P.b, { color: g.c.orange, size: 12, bold: true });
    g.text(lx[2], 19, '┅ 游离 Ag⁺', { color: g.c.muted, size: 12 });
    const U = '\\,\\mathrm{mol\\cdot L^{-1}}', ok = left <= 1e-5;
    out.html(['加到 n/n₀ = ' + xa.toFixed(2) + ' 时：', { tex: 'c(' + P.at + ')=' + Plot.sciTex(s.c1, 2) }, '，', { tex: 'c(' + P.bt + ')=' + Plot.sciTex(s.c2, 2) }, '，游离 ', { tex: 'c(\\mathrm{Ag^+})=' + Plot.sciTex(s.g, 2) + U }, '。', '\n',
      P.b + ' 开始沉淀的时刻，' + P.a + ' 还剩 ', { tex: Plot.sciTex(left, 2) + U }, '，' + (left / c0 * 100 >= 0.01 ? '是起始量的 ' + (left / c0 * 100).toPrecision(2) + '%' : '不到起始量的万分之一') + '。' + (ok ? '它已低于 10⁻⁵，按约定两种离子可以分开。' + (left / c0 > 1e-3 ? '不过起始浓度本身就低，残留的比例不算小。' : '') : '它还高于 10⁻⁵，分不干净。')]);
  };
  p.redraw();
});

/* 6.3 随机练手：离子积、同离子效应、氢氧化物的 pH、硫化物的酸度、分步沉淀 */
W('c6-drill-precip', function (el, Plot) {
  const KSP = 'K_{\\mathrm{sp}}', U = '\\,\\mathrm{mol\\cdot L^{-1}}', S = Plot.sciTex;
  const cTex = c => S(c, 2) + U;
  Plot.drill(el, () => {
    const kind = Plot.pick(['mix', 'common', 'hyd', 'sulf', 'frac']);
    if (kind === 'mix') {
      const sys = Plot.pick([
        { a: '\\mathrm{AgNO_3}', b: '\\mathrm{NaCl}', ia: '\\mathrm{Ag^+}', ib: '\\mathrm{Cl^-}', salt: '\\mathrm{AgCl}', K: 1.77e-10, n: 1 },
        { a: '\\mathrm{BaCl_2}', b: '\\mathrm{Na_2SO_4}', ia: '\\mathrm{Ba^{2+}}', ib: '\\mathrm{SO_4^{2-}}', salt: '\\mathrm{BaSO_4}', K: 1.08e-10, n: 1 },
        { a: '\\mathrm{Pb(NO_3)_2}', b: '\\mathrm{KI}', ia: '\\mathrm{Pb^{2+}}', ib: '\\mathrm{I^-}', salt: '\\mathrm{PbI_2}', K: 9.8e-9, n: 2 }]);
      const V1 = Plot.pick([10, 20, 25, 50]), V2 = Plot.pick([10, 20, 30, 50]), mk = () => Plot.pick([1, 2, 5]) * Math.pow(10, -Plot.pick(sys.n === 2 ? [2, 3] : [3, 4, 5]));
      const c1 = mk(), c2 = mk(), ca = c1 * V1 / (V1 + V2), cb = c2 * V2 / (V1 + V2), Q = ca * Math.pow(cb, sys.n);
      return { q: [{ tex: V1 + '\\,\\mathrm{mL}' }, ' ', { tex: cTex(c1) }, ' 的 ', { tex: sys.a }, ' 溶液与 ', { tex: V2 + '\\,\\mathrm{mL}' }, ' ', { tex: cTex(c2) }, ' 的 ', { tex: sys.b }, ' 溶液混合。求混合后 ', { tex: sys.salt }, ' 的离子积 ', { tex: 'Q' }, '，并判断有没有沉淀。', { tex: KSP + '(' + sys.salt + ')=' + S(sys.K) }, '。'], ans: Q, tol: 0.03, unit: '',
        sol: ['混合后总体积 ' + (V1 + V2) + ' mL：', { tex: 'c(' + sys.ia + ')=' + S(ca, 3) }, '，', { tex: 'c(' + sys.ib + ')=' + S(cb, 3) }, '。', '\n', { tex: 'Q=c(' + sys.ia + ')\\,c' + (sys.n === 2 ? '^2' : '') + '(' + sys.ib + ')=' + S(Q, 2) }, Q > sys.K ? '，大于 ' : '，小于 ', { tex: KSP }, Q > sys.K ? '，有沉淀生成。' : '，没有沉淀。', '\n', '离子积要用混合以后的浓度算。'] };
    }
    if (kind === 'common') {
      const c = Plot.pick([0.10, 0.050, 0.010, 0.0010]);
      const sys = Plot.pick([
        { salt: '\\mathrm{AgCl}', add: '\\mathrm{NaCl}', K: 1.77e-10, f: (K, c) => K / c, t: KSP + '/c' },
        { salt: '\\mathrm{BaSO_4}', add: '\\mathrm{Na_2SO_4}', K: 1.08e-10, f: (K, c) => K / c, t: KSP + '/c' },
        { salt: '\\mathrm{Ag_2CrO_4}', add: '\\mathrm{AgNO_3}', K: 1.12e-12, f: (K, c) => K / (c * c), t: KSP + '/c^2' },
        { salt: '\\mathrm{Ag_2CrO_4}', add: '\\mathrm{K_2CrO_4}', K: 1.12e-12, f: (K, c) => 0.5 * Math.sqrt(K / c), t: '\\tfrac12\\sqrt{' + KSP + '/c}' }]);
      const s = sys.f(sys.K, c);
      return { q: ['求 ', { tex: sys.salt }, ' 在 ', { tex: cTex(c) }, ' 的 ', { tex: sys.add }, ' 溶液中的溶解度。', { tex: KSP + '(' + sys.salt + ')=' + S(sys.K) }, '。'], ans: s, tol: 0.03, unit: 'mol·L⁻¹',
        sol: ['共同离子的浓度远大于溶解度，可以把它看成就是 ', { tex: 'c' }, '。代入溶度积的表达式解出 ', { tex: 's' }, '：', '\n', { tex: 's\\approx ' + sys.t + '=' + S(s) + U }, '。', '\n', '结果远小于 ', { tex: 'c' }, '，近似成立。'] };
    }
    if (kind === 'hyd') {
      const m = Plot.pick([{ ion: '\\mathrm{Fe^{3+}}', salt: '\\mathrm{Fe(OH)_3}', K: 2.79e-39, n: 3 }, { ion: '\\mathrm{Mg^{2+}}', salt: '\\mathrm{Mg(OH)_2}', K: 5.61e-12, n: 2 }]);
      const done = Math.random() < 0.4, c = done ? 1.0e-5 : Plot.pick([0.10, 0.050, 0.010, 0.0010]);
      const oh = Math.pow(m.K / c, 1 / m.n), pH = 14 + Math.log10(oh);
      return { q: done ? ['要使溶液中的 ', { tex: m.ion }, ' 沉淀完全（残留浓度不超过 ', { tex: '1.0\\times10^{-5}' + U }, '），pH 至少要多大？', { tex: KSP + '(' + m.salt + ')=' + S(m.K) }, '。']
        : ['溶液中 ', { tex: 'c(' + m.ion + ')=' + cTex(c) }, '。pH 升到多少时开始出现 ', { tex: m.salt }, ' 沉淀？', { tex: KSP + '(' + m.salt + ')=' + S(m.K) }, '。'], ans: pH, abs: 0.02, unit: '',
        sol: [{ tex: '[\\mathrm{OH^-}]=\\sqrt[' + m.n + ']{\\dfrac{' + S(m.K) + '}{' + S(c, 2) + '}}=' + S(oh) }, '。', '\n', { tex: '\\mathrm{pH}=14.00+\\lg[\\mathrm{OH^-}]=' + pH.toFixed(2) }, '。'] };
    }
    if (kind === 'sulf') {
      const m = Plot.pick([{ ion: '\\mathrm{Zn^{2+}}', salt: '\\mathrm{ZnS}', K: 2.5e-22 }, { ion: '\\mathrm{Fe^{2+}}', salt: '\\mathrm{FeS}', K: 6.3e-18 }, { ion: '\\mathrm{Mn^{2+}}', salt: '\\mathrm{MnS}', K: 2.5e-13 }]);
      const done = Math.random() < 0.4, c = done ? 1.0e-5 : Plot.pick([0.10, 0.050, 0.010]), s2 = m.K / c, h = Math.sqrt(1.0e-20 / s2);
      return { q: (done ? ['往含 ', { tex: m.ion }, ' 的溶液里通硫化氢至饱和。要使 ', { tex: m.ion }, ' 沉淀完全，溶液的 ', { tex: '[\\mathrm{H^+}]' }, ' 最大不能超过多少？']
        : ['溶液中 ', { tex: 'c(' + m.ion + ')=' + cTex(c) }, '，通硫化氢至饱和。', { tex: '[\\mathrm{H^+}]' }, ' 至少要多大，才不会生成 ', { tex: m.salt }, ' 沉淀？']).concat([{ tex: KSP + '(' + m.salt + ')=' + S(m.K, 2) }, '，饱和溶液中 ', { tex: '[\\mathrm{H^+}]^2[\\mathrm{S^{2-}}]=1.0\\times10^{-20}' }, '。']), ans: h, tol: 0.03, unit: 'mol·L⁻¹',
        sol: [done ? '沉淀完全时 ' : '刚好不沉淀时 ', { tex: '[\\mathrm{S^{2-}}]=\\dfrac{' + S(m.K, 2) + '}{' + S(c, 2) + '}=' + S(s2, 2) }, '。', '\n', { tex: '[\\mathrm{H^+}]=\\sqrt{\\dfrac{1.0\\times10^{-20}}{' + S(s2, 2) + '}}=' + S(h, 2) + U }, '。', '\n', done ? '酸度比这个值高，硫离子不够，沉淀不完全。' : '酸度比这个值低，硫离子浓度升高，就会出现沉淀。'] };
    }
    const x = Plot.pick([{ ion: '\\mathrm{I^-}', salt: '\\mathrm{AgI}', K: 8.52e-17 }, { ion: '\\mathrm{Br^-}', salt: '\\mathrm{AgBr}', K: 5.35e-13 }]);
    const c = Plot.pick([0.10, 0.050, 0.010, 0.0010]), ag = 1.77e-10 / c, left = x.K / ag;
    return { q: ['溶液中含 ', { tex: x.ion }, ' 和 ', { tex: '\\mathrm{Cl^-}' }, '，其中 ', { tex: 'c(\\mathrm{Cl^-})=' + cTex(c) }, '。逐滴加入硝酸银，', { tex: x.salt }, ' 先沉淀。求 ', { tex: '\\mathrm{AgCl}' }, ' 开始沉淀时溶液中 ', { tex: x.ion }, ' 的浓度。', { tex: KSP + '(' + x.salt + ')=' + S(x.K) }, '，', { tex: KSP + '(\\mathrm{AgCl})=1.77\\times10^{-10}' }, '。'], ans: left, tol: 0.03, unit: 'mol·L⁻¹',
      sol: ['氯化银开始沉淀时 ', { tex: '[\\mathrm{Ag^+}]=\\dfrac{1.77\\times10^{-10}}{' + S(c, 2) + '}=' + S(ag) }, '。', '\n', '此时 ', { tex: '[' + x.ion + ']=\\dfrac{' + S(x.K) + '}{' + S(ag) + '}=' + S(left) + U }, '。', '\n', left <= 1e-5 ? '低于 10⁻⁵，这种离子已经沉淀完全，两者可以分开。' : '高于 10⁻⁵，这种离子还没沉淀完全，两者分不干净。'] };
  });
});
