const lg9 = Math.log10;
const sci9 = v => { let e = Math.floor(lg9(v)), m = v / Math.pow(10, e); if (+m.toFixed(2) >= 10) { e++; m /= 10; } return m.toFixed(2) + '×10' + String(e).replace(/[-0-9]/g, d => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(d)]); };   // 1.10×10⁴ in the readout
const pct = v => (v < 1e-4 ? '< 0.01' : v * 100 >= 10 ? (v * 100).toFixed(1) : (v * 100).toPrecision(2)) + '%';

W('c9-lambert-beer', function (el, Plot) {
  let c = 1.79, b = 1, lgE = lg9(1.1e4); // c in 10⁻⁵ mol/L, b in cm
  const BMAX = 5, CMAX = 20, ACAP = 2.25;   // the A line is drawn up to ACAP; the strip above it holds the legend
  const narrow = (el.clientWidth || 800) < 520;   // narrow: more room on the left, so the y tick numbers sit outside the axis and off the curves
  // the x-axis names are written under the tick numbers (xlab below): beside the axis they were struck through by the curves and sat on the last tick numbers
  const top = Plot.make(el, { x: [narrow ? -0.75 : -0.35, BMAX + 0.2], y: [-0.26, 1.22], height: 270, xlabel: '', ylabel: 'I / I₀', xstep: 1, ystep: 0.2, axesOpts: { yfmt: v => v > 1.01 ? '' : String(+v.toFixed(1)) } });
  const bot = Plot.make(el, { x: [narrow ? -2.6 : -1.3, CMAX + 0.6], y: [-0.5, 2.8], height: 270, xlabel: '', ylabel: 'A 或 T', xstep: 2, ystep: 0.5, axesOpts: { yfmt: v => v > ACAP ? '' : String(+v.toFixed(1)) } });
  const xlab = (g, s) => g._label(s, g.W - 6, g.Y(0) + 22, 'right', 'top', true);
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  const eps = () => Math.pow(10, lgE);
  const A = cc => eps() * b * cc * 1e-5;
  const redraw = () => { top.redraw(); bot.redraw(); };
  const sc = ctl.slider({ label: '浓度 c', min: 0.1, max: CMAX, step: 0.01, value: c, fmt: v => v.toFixed(2) + '×10⁻⁵ mol·L⁻¹' }, v => { c = v; redraw(); });
  const sb = ctl.slider({ label: '液层厚度 b', min: 0.5, max: BMAX, step: 0.5, value: b, fmt: v => v.toFixed(1) + ' cm' }, v => { b = v; redraw(); });
  const se = ctl.slider({ label: '摩尔吸光系数 ε', min: 3, max: 5, step: 0.01, value: lgE, fmt: v => { const e = Math.pow(10, v); return (e / Math.pow(10, Math.floor(v))).toFixed(2) + '×10' + ['³', '⁴', '⁵'][Math.floor(v) - 3] + ' L·mol⁻¹·cm⁻¹'; } }, v => { lgE = v; redraw(); });
  ctl.button('例 1：邻二氮菲亚铁，1.00 mg/L 铁', () => { c = 1.79; b = 1; lgE = lg9(1.1e4); sc.set(c); sb.set(b); se.set(lgE); redraw(); });
  top.draw = g => {
    const k = eps() * c * 1e-5; // per cm, base 10
    const f = x => Math.pow(10, -k * x);
    xlab(g, '深入溶液的距离 x / cm');
    g.rect(0, 0, b, 1.07, { fill: g.c.accent, alpha: 0.07, stroke: g.c.muted, width: 1 });
    // cuvette label: at the bottom, or high up when the curve has already dropped to the bottom there; left-aligned when the cuvette is narrower than the word
    const tight = b / g.px < 48;
    g.text(tight ? 0 : b / 2, f(b / 2) < 0.22 ? 0.8 : 0.04, '比色皿', { align: tight ? 'left' : 'center', dx: tight ? 4 : 0, dy: -2, color: g.c.muted });
    g.fn(f, { color: g.c.muted, width: 1.5, dash: true, from: b, to: BMAX });
    g.fn(f, { color: g.c.blue, width: 3, from: 0, to: b });
    const T = f(b);
    g.dot(b, T, { color: g.c.red, r: 5.5, label: (T < 1e-4 ? 'T ' : 'T = ') + pct(T), align: b > 3.5 ? 'right' : 'left', dx: b > 3.5 ? -8 : 8, dy: T < 0.15 ? -34 : -12 });
    const xh = lg9(2) / k; // halving distance
    if (xh < BMAX) { g.line(xh, 0, xh, 0.5, { color: g.c.green, width: 1.2, dash: true }); g.line(0, 0.5, xh, 0.5, { color: g.c.green, width: 1.2, dash: true }); }
  };
  bot.draw = g => {
    const k = eps() * b * 1e-5;
    xlab(g, 'c / (10⁻⁵ mol·L⁻¹)');
    g.fn(x => k * x, { color: g.c.blue, width: 3, from: 0, to: Math.min(CMAX, ACAP / k) });
    g.fn(x => Math.pow(10, -k * x), { color: g.c.red, width: 3, from: 0, to: CMAX });
    const a = A(c), T = Math.pow(10, -a);
    g.line(c, 0, c, ACAP, { color: g.c.muted, width: 1.4, dash: true });
    if (a <= ACAP) g.dot(c, a, { color: g.c.blue, r: 5 });
    g.dot(c, T, { color: g.c.red, r: 5 });
    g.text(CMAX, 2.64, '蓝线：吸光度 A', { align: 'right', color: g.c.blue });
    g.text(CMAX, 2.43, '红线：透光率 T（以小数计）', { align: 'right', color: g.c.red });
    const xh = lg9(2) / (eps() * c * 1e-5);
    out.html(['A = εbc = ' + sci9(eps()) + ' × ' + b.toFixed(1) + ' × ' + sci9(c * 1e-5) + ' = ' + a.toFixed(3) + '，T = 10', { tex: '^{-A}' }, (T < 1e-4 ? ' ' : ' = ') + pct(T) + '。',
      xh < BMAX ? '上图绿色虚线：每深入 ' + xh.toFixed(2) + ' cm，光强减半，每一层吸收的比例相同。' : '溶液很稀，光强减半要走 ' + xh.toFixed(1) + ' cm，超出了图的范围。',
      a > 0.8 ? '吸光度已超过 0.8，读数误差会变大，可以换薄一点的比色皿或稀释。' : a < 0.2 ? '吸光度不到 0.2，读数误差偏大，可以换厚一点的比色皿。' : '']);
  };
});

W('c9-photometric-error', function (el, Plot) {
  let dT = 0.5, A = 0.6; // dT in percent
  const narrow = (el.clientWidth || 800) < 520;   // narrow: room on the left so the y tick numbers sit outside the axis, off the steep left branch
  const p = Plot.make(el, { x: [narrow ? -0.27 : -0.12, 2.05], y: [-0.5, 5], height: 340, xlabel: '吸光度 A', ylabel: '相对误差 |Δc/c| / %', xstep: 0.2 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  const err = a => 0.4343 * dT / (Math.pow(10, -a) * a); // percent
  const fit = () => { const top = Math.max(err(0.2), err(0.8)) * 2.6; p.setView(null, [-top * 0.1, top]); };
  ctl.slider({ label: '透光率读数误差 ΔT', min: 0.1, max: 2, step: 0.05, value: dT, fmt: v => '±' + v.toFixed(2) + '%' }, v => { dT = v; fit(); });
  ctl.slider({ label: '当前吸光度 A', min: 0.05, max: 2, step: 0.01, value: A, fmt: v => v.toFixed(2) }, v => { A = v; p.redraw(); });
  p.draw = g => {
    g.vband(0.2, 0.8, { fill: g.c.green, alpha: 0.13 });
    const amin = Math.log10(Math.E), emin = err(amin), cut = 0.9 * g.y1;
    // the left branch stops at 0.9 of the height: higher up it ran straight through the y-axis name
    g.fn(a => { const v = err(a); return a < amin && v > cut ? NaN : v; }, { color: g.c.blue, width: 3, from: 0.03, to: 2.0 });
    g.dot(amin, emin, { color: g.c.red, r: 5.5, label: '最小 ' + emin.toFixed(2) + '%（A = 0.434）', dy: 18 });
    const e = err(A);
    if (e < (A < amin ? cut : g.y1)) g.dot(A, e, { color: g.c.ink, r: 5 });
    else {   // off the top: hollow marker at the top, its label in the free space between the two branches (beside the marker it ran off the canvas or across the curve)
      g.dot(A, A < amin ? cut : g.y1 * 0.95, { color: g.c.ink, r: 5, hollow: true });
      g.text(g.W < 520 ? 0.17 : 0.12, cut, '当前 ' + e.toFixed(1) + '%（在图框以上）', { align: 'left' });
    }
    g.text(0.5, g.y1 * 0.06, 'A = 0.2～0.8', { align: 'center', dy: -4, color: g.c.green });
    const T = Math.pow(10, -A);
    out.html(['A = ' + A.toFixed(2) + ' 时 T = ' + (T * 100).toFixed(1) + '%，', { tex: '\\left|\\dfrac{\\Delta c}{c}\\right|=\\dfrac{0.434\\,\\Delta T}{T\\,A}' }, ' = ' + e.toFixed(2) + '%，是最小值的 ' + (e / emin).toFixed(2) + ' 倍。',
      '最小值等于 e·ΔT = ' + (Math.E * dT).toFixed(2) + '%。']);
  };
  fit();
});

W('c9-drill-beer', function (el, Plot) {
  const sig = (v, n) => +v.toPrecision(n || 3);
  const epsTex = e => Plot.sciTex(e, 2) + '\\,\\mathrm{L\\cdot mol^{-1}\\cdot cm^{-1}}';
  Plot.drill(el, () => {
    const kind = Plot.pick(['A', 'T', 'c', 'TtoA', 'eps', 'curve', 'err']);
    const eps = sig(Plot.pick([2.5, 4.0, 1.1, 6.3, 1.4, 3.2]) * Math.pow(10, Plot.pick([3, 4, 4])), 2);
    const b = Plot.pick([0.5, 1, 1, 2, 3]);
    if (kind === 'A' || kind === 'T') {
      const A0 = 0.1 + Math.random() * 1.1, c = sig(A0 / (eps * b), 2), A = eps * b * c, T = Math.pow(10, -A);
      const base = ['某有色物质的摩尔吸光系数 ', { tex: '\\varepsilon=' + epsTex(eps) }, '，溶液浓度 ', { tex: 'c=' + Plot.sciTex(c, 2) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '，用 ', { tex: b + '\\,\\mathrm{cm}' }, ' 比色皿测定。'];
      if (kind === 'A') return { q: base.concat(['求吸光度 A。']), ans: A, tol: 0.015, unit: '',
        sol: [{ tex: 'A=\\varepsilon bc=' + Plot.sciTex(eps, 2) + '\\times' + b + '\\times' + Plot.sciTex(c, 2) + '=' + A.toFixed(3) }, '。'] };
      return { q: base.concat(['求透光率 T（按百分数填）。']), ans: T * 100, tol: 0.02, unit: '%',
        sol: ['先求 ', { tex: 'A=\\varepsilon bc=' + A.toFixed(3) }, '，再由 ', { tex: 'T=10^{-A}=10^{-' + A.toFixed(3) + '}=' + T.toFixed(3) }, '，即 ' + (T * 100).toFixed(1) + '%。'] };
    }
    if (kind === 'c') {
      const A = +(0.15 + Math.random() * 0.75).toFixed(3), c = A / (eps * b);
      return { q: ['某溶液在 ', { tex: b + '\\,\\mathrm{cm}' }, ' 比色皿中测得 ', { tex: 'A=' + A.toFixed(3) }, '，该物质的 ', { tex: '\\varepsilon=' + epsTex(eps) }, '。求它的浓度（mol·L⁻¹）。'], ans: c, tol: 0.02, unit: 'mol·L⁻¹',
        sol: [{ tex: 'c=\\dfrac{A}{\\varepsilon b}=\\dfrac{' + A.toFixed(3) + '}{' + Plot.sciTex(eps, 2) + '\\times' + b + '}=' + Plot.sciTex(c) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。'] };
    }
    if (kind === 'TtoA') {
      const T = Plot.pick([85.0, 72.4, 63.1, 50.0, 41.7, 36.8, 25.0, 15.8, 10.0, 5.0]), A = -lg9(T / 100);
      return { q: ['测得某溶液的透光率为 ' + T.toFixed(1) + '%，求它的吸光度。'], ans: A, tol: 0.01, unit: '',
        sol: [{ tex: 'A=-\\lg T=-\\lg ' + (T / 100).toFixed(3) + '=' + A.toFixed(3) }, '。', '\n', '顺带看一眼：液层加倍，A 加倍为 ' + (2 * A).toFixed(3) + '，T 变成原来的平方，即 ' + ((T / 100) ** 2 * 100).toFixed(1) + '%。'] };
    }
    if (kind === 'eps') {
      const M = Plot.pick([[55.85, '铁'], [63.55, '铜'], [58.69, '镍'], [54.94, '锰']]), e = sig(Plot.pick([1.1, 1.9, 2.4, 3.6, 4.5]) * 1e4, 2);
      const rho = +((0.2 + Math.random() * 0.7) / (e * b) * M[0] * 1000).toFixed(2) || 0.10, c = rho * 1e-3 / M[0], A = +(e * b * c).toFixed(3), epsAns = A / (b * c);
      return { q: ['某' + M[1] + '的显色溶液含' + M[1] + ' ', { tex: rho.toFixed(2) + '\\,\\mathrm{mg\\cdot L^{-1}}' }, '，用 ', { tex: b + '\\,\\mathrm{cm}' }, ' 比色皿测得 ', { tex: 'A=' + A.toFixed(3) }, '。求该有色化合物的摩尔吸光系数（以' + M[1] + '计，摩尔质量 ' + M[0] + ' g·mol⁻¹）。'], ans: epsAns, tol: 0.02, unit: 'L·mol⁻¹·cm⁻¹',
        sol: ['先换算浓度：', { tex: 'c=\\dfrac{' + rho.toFixed(2) + '\\times10^{-3}}{' + M[0] + '}=' + Plot.sciTex(c) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。', '\n', { tex: '\\varepsilon=\\dfrac{A}{bc}=\\dfrac{' + A.toFixed(3) + '}{' + b + '\\times' + Plot.sciTex(c) + '}=' + Plot.sciTex(epsAns) + '\\,\\mathrm{L\\cdot mol^{-1}\\cdot cm^{-1}}' }, '。'] };
    }
    if (kind === 'err') { // |Δc/c| = 0.434ΔT/(T·A), ΔT fixed
      const A = Plot.pick([0.10, 0.15, 0.25, 0.434, 0.60, 0.90, 1.20, 1.50]), dT = Plot.pick([0.2, 0.5, 1.0]), T = Math.pow(10, -A), e = 0.4343 * dT / (T * A);
      return { q: ['某分光光度计透光率的读数误差为 ', { tex: '\\Delta T=' + dT.toFixed(1) + '\\%' }, '，在 ', { tex: 'A=' + A.toFixed(3) }, ' 处读数。求浓度相对误差的绝对值（按百分数填）。'], ans: e, tol: 0.02, unit: '%',
        sol: [{ tex: 'T=10^{-' + A.toFixed(3) + '}=' + T.toFixed(4) }, '，', { tex: '\\left|\\dfrac{\\Delta c}{c}\\right|=\\dfrac{0.434\\,\\Delta T}{T\\,A}=\\dfrac{0.434\\times' + dT.toFixed(1) + '\\%}{' + T.toFixed(4) + '\\times' + A.toFixed(3) + '}=' + e.toFixed(2) + '\\%' }, '。', '\n', '最小值在 A = 0.434 处，等于 e·ΔT = ' + (Math.E * dT).toFixed(2) + '%，这里是它的 ' + (e / (Math.E * dT)).toFixed(2) + ' 倍。'] };
    }
    // calibration line with intercept, sample diluted
    const k = sig(0.15 + Math.random() * 0.2, 4), a0 = +(Math.random() * 0.008 - 0.002).toFixed(4);
    const Ax = +(0.2 + Math.random() * 0.6).toFixed(3), Vx = Plot.pick([5.00, 10.00, 20.00, 25.00]), V = 50.00, cDil = (Ax - a0) / k, c0 = cDil * V / Vx;
    return { q: ['某标准曲线经最小二乘拟合为 ', { tex: 'A=' + a0.toFixed(4) + '+' + k.toFixed(4) + '\\,\\rho' }, '（ρ 以 mg·L⁻¹ 计）。取水样 ', { tex: Vx.toFixed(2) + '\\,\\mathrm{mL}' }, ' 于 50 mL 容量瓶中显色、定容，测得 ', { tex: 'A=' + Ax.toFixed(3) }, '。求原水样中待测组分的质量浓度（mg·L⁻¹）。'], ans: c0, tol: 0.02, unit: 'mg·L⁻¹',
      sol: ['由直线方程，容量瓶中 ', { tex: '\\rho=\\dfrac{' + Ax.toFixed(3) + (a0 < 0 ? '+' + (-a0).toFixed(4) : '-' + a0.toFixed(4)) + '}{' + k.toFixed(4) + '}=' + cDil.toFixed(3) + '\\,\\mathrm{mg\\cdot L^{-1}}' }, '。', '\n', '水样被稀释了 ' + (V / Vx).toFixed(1) + ' 倍，原水样 ', { tex: '\\rho=' + cDil.toFixed(3) + '\\times\\dfrac{50.00}{' + Vx.toFixed(2) + '}=' + c0.toFixed(3) + '\\,\\mathrm{mg\\cdot L^{-1}}' }, '。'] };
  });
});
