/* 7.7 氧化还原滴定曲线：精确解（两个电对电势相等 + 电子守恒），以及计量点电势、突跃、滴定计算的练手 */
const S7 = 0.0592;
const ox = (E, E0, n) => 1 / (1 + Math.pow(10, -n * (E - E0) / S7));   // fraction of a couple in the oxidized form at potential E

W('c7-titration-curve', function (el, Plot) {
  const ph = () => (Plot.ph ? Plot.ph() : 'φ');   // 电极电势的记号，跟着设置写 φ 或 E
  // couple 1 = titrant, couple 2 = analyte (Fe2+ in every system here)
  const SYS = {
    ce: { name: 'Ce⁴⁺ 滴定 Fe²⁺（1 mol·L⁻¹ H₂SO₄）', t: 'Ce⁴⁺', c1: 'Ce⁴⁺/Ce³⁺', E1: 1.44, n1: 1, c2: 'Fe³⁺/Fe²⁺', E2: 0.68 },
    mn: { name: 'MnO₄⁻ 滴定 Fe²⁺（c(H⁺) = 1 mol·L⁻¹）', t: 'MnO₄⁻', c1: 'MnO₄⁻/Mn²⁺', E1: 1.45, n1: 5, c2: 'Fe³⁺/Fe²⁺', E2: 0.68 },
    cr: { name: 'Cr₂O₇²⁻ 滴定 Fe²⁺（1 mol·L⁻¹ HCl）', t: 'Cr₂O₇²⁻', c1: 'Cr₂O₇²⁻/Cr³⁺', E1: 1.00, n1: 6, c2: 'Fe³⁺/Fe²⁺', E2: 0.70, cr: true },
    crp: { name: 'Cr₂O₇²⁻ 滴定 Fe²⁺（HCl，加 H₃PO₄）', t: 'Cr₂O₇²⁻', c1: 'Cr₂O₇²⁻/Cr³⁺', E1: 1.00, n1: 6, c2: 'Fe³⁺/Fe²⁺', E2: 0.51, cr: true }
  };
  const IND = {
    none: { name: '不加' },
    mb: { name: '亚甲基蓝（0.53 V）', E: 0.53, n: 2, col: '蓝色 / 无色' },
    dps: { name: '二苯胺磺酸钠（0.84 V）', E: 0.84, n: 2, col: '紫红 / 无色' },
    phen: { name: '邻二氮菲–亚铁（1.06 V）', E: 1.06, n: 1, col: '浅蓝 / 红' }
  };
  const N2 = 2.0, V0 = 20.0;   // dichromate systems: 20.00 mL of 0.1000 mol/L Fe2+, K2Cr2O7 0.1000/6 mol/L
  // fraction of the titrant still oxidized at potential E when the titration fraction is a
  const ox1 = (P, E, a) => {
    if (!P.cr) return ox(E, P.E1, P.n1);
    const N1 = a * N2 / 6, Vt = V0 * (1 + a), k = 4 * N1 * Math.pow(10, 6 * (E - P.E1) / S7) / Vt;
    if (!(k > 0)) return 0;
    if (!isFinite(k)) return 1;
    return 2 * k / ((2 * k + 1) + Math.sqrt(4 * k + 1));   // smaller root of k(1−y)² = y
  };
  // exact potential: Fe oxidized fraction = a × (fraction of titrant reduced)
  const Eof = (P, a) => {
    let lo = P.E2 - 1.2, hi = P.E1 + 1.2;
    for (let i = 0; i < 64; i++) { const m = (lo + hi) / 2; if (ox(m, P.E2, 1) - a * (1 - ox1(P, m, a)) > 0) hi = m; else lo = m; }
    return (lo + hi) / 2;
  };
  const aOf = (P, E) => {   // titration fraction at which the potential reaches E (null if not reached by 200 %, the end of the plot)
    if (Eof(P, 2) < E) return null;
    let lo = 0, hi = 2;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (Eof(P, m) > E) hi = m; else lo = m; }
    return (lo + hi) / 2;
  };
  let key = 'ce', ind = 'none', pct = 50, cache = {};
  const curve = P => {
    if (cache[key]) return cache[key];
    const pts = [], A = [];
    for (let i = 1; i <= 400; i++) A.push(i * 0.005);
    for (let k = -6; k <= -1.5; k += 0.25) { A.push(1 - Math.pow(10, k)); A.push(1 + Math.pow(10, k)); }
    A.push(1); A.sort((x, y) => x - y);
    A.forEach(a => pts.push([a * 100, Eof(P, a)]));
    return (cache[key] = { pts, lo: Eof(P, 0.999), hi: Eof(P, 1.001), sp: Eof(P, 1) });
  };
  // the x axis lies on the bottom edge (E starts at 0.2), so the engine puts the tick numbers and the axis name on the same row
  // and the name lands on 200 (on 150 on a phone); the name is drawn by hand one row higher instead
  const p = Plot.make(el, { x: [-30, 212], y: [0.2, 1.62], height: 380, xlabel: '', ylabel: ph() + ' / V', xstep: 50, ystep: 0.2 });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  ctl.select({ label: '滴定体系', value: key, options: Object.keys(SYS).map(k => [k, SYS[k].name]) }, v => { key = v; p.redraw(); });
  const sl = ctl.slider({ label: '滴定百分数', min: 1, max: 200, step: 0.1, value: pct, fmt: v => v.toFixed(1) + '%' }, v => { pct = v; p.redraw(); });
  [99.9, 100, 100.1].forEach(v => ctl.button(v + '%', () => { pct = v; sl.set(v); p.redraw(); }));
  ctl.select({ label: '指示剂', value: ind, options: Object.keys(IND).map(k => [k, IND[k].name]) }, v => { ind = v; p.redraw(); });
  const f2 = v => v.toFixed(2), f3 = v => v.toFixed(3);
  p.draw = g => {
    const P = SYS[key], C = curve(P), a = pct / 100, E = Eof(P, a);
    g._label('滴定百分数 / %', g.W - 6, g.H - 24, 'right', 'bottom', true);
    // the jump: potentials at 99.9 % and 100.1 %
    g.band(C.lo, C.hi, { fill: g.c.accent, alpha: 0.13 });
    g.text(203, C.hi, '突跃', { color: g.c.accent, align: 'right', dy: 11, size: 12 }); // just under the top edge of the band: no indicator range reaches there
    // the two conditional potentials
    g.hline(P.E2, { color: g.c.muted, width: 1, dash: [3, 4] });
    g.text(203, P.E2, ph() + '°′(' + P.c2 + ') ' + f2(P.E2), { color: g.c.muted, align: 'right', dy: 11, size: 11.5 });
    g.hline(P.E1, { color: g.c.muted, width: 1, dash: [3, 4] });
    g.text(2, P.E1, ph() + '°′(' + P.c1 + ') ' + f2(P.E1), { color: g.c.muted, dy: -10, size: 11.5 });
    // indicator range
    const I = IND[ind];
    let inJump = false;
    if (I.E) {
      inJump = I.E >= C.lo && I.E <= C.hi;
      const col = inJump ? g.c.green : g.c.red, w = S7 / I.n;
      g.rect(0, I.E - w, 200, 2 * w, { fill: col, alpha: 0.32 });
      g.text(125, I.E + w, I.name.split('（')[0], { color: col, dy: -9, size: 12 });
    }
    g.poly(C.pts, { close: false, stroke: g.c.accent, width: 3 });
    g.dot(100, C.sp, { hollow: true, color: g.c.ink, r: 5.5 });
    g.dot(pct, E, { color: g.c.ink, r: 5.5 });
    // readout: which couple is used for this point
    const parts = [];
    if (Math.abs(pct - 100) < 1e-9) {
      if (P.cr) parts.push('化学计量点。铬电对是不对称电对（半反应里 Cr³⁺ 的系数是 2），加权平均式要带浓度项：', { tex: '\\ph_{\\mathrm{sp}}=\\dfrac{6\\times' + f2(P.E1) + '+' + f2(P.E2) + '}{7}+\\dfrac{0.0592}{7}\\lg\\dfrac{1}{2c(\\mathrm{Cr^{3+}})}=' + f3((6 * P.E1 + P.E2) / 7 + S7 / 7 * Math.log10(1 / (2 * (N2 / 3) / (2 * V0)))) + '\\,\\mathrm V' }, '（', { tex: 'c(\\mathrm{Cr^{3+}})=0.01667' }, ' mol·L⁻¹）；按物料平衡和电子守恒精确解出的是 ' + f3(C.sp) + ' V。');
      else parts.push('化学计量点：两个电对的浓度比都写不出来，用 ', { tex: '\\ph_{\\mathrm{sp}}=\\dfrac{n_1\\ph^{\\ominus\\prime}_1+n_2\\ph^{\\ominus\\prime}_2}{n_1+n_2}=\\dfrac{' + (P.n1 === 1 ? '' : P.n1 + '\\times') + f2(P.E1) + '+' + f2(P.E2) + '}{' + (P.n1 + 1) + '}=' + f3(C.sp) + '\\,\\mathrm V' }, '。');
    } else if (a < 1) {
      const r = a / (1 - a), Ef = P.E2 + S7 * Math.log10(r);
      parts.push('计量点前：加入的 ' + P.t + ' 几乎全部反应，用 ' + P.c2 + ' 电对计算：', { tex: '\\ph=' + f2(P.E2) + '+0.0592\\lg\\dfrac{' + pct.toFixed(1) + '}{' + (100 - pct).toFixed(1) + '}=' + f3(Ef) + '\\,\\mathrm V' }, '。');
    } else if (!P.cr) {
      const Ef = P.E1 + S7 / P.n1 * Math.log10(a - 1);
      parts.push('计量点后：Fe²⁺ 几乎全部反应，用 ' + P.c1 + ' 电对计算：', { tex: '\\ph=' + f2(P.E1) + '+' + (P.n1 === 1 ? '0.0592' : '\\dfrac{0.0592}{' + P.n1 + '}') + '\\lg\\dfrac{' + (pct - 100).toFixed(1) + '}{100}=' + f3(Ef) + '\\,\\mathrm V' }, '。');
    } else {
      const Vt = V0 * (1 + a), cOx = (a - 1) * N2 / 6 / Vt, cRed = 2 * N2 / 6 / Vt, Ef = P.E1 + S7 / 6 * Math.log10(cOx / (cRed * cRed));
      parts.push('计量点后：Fe²⁺ 几乎全部反应，用 ' + P.c1 + ' 电对计算。此时 ', { tex: 'c(\\mathrm{Cr_2O_7^{2-}})=' + Plot.sciTex(cOx, 3) + '' }, '，', { tex: 'c(\\mathrm{Cr^{3+}})=' + Plot.sciTex(cRed, 3) }, ' mol·L⁻¹，', { tex: '\\ph=' + f2(P.E1) + '+\\dfrac{0.0592}{6}\\lg\\dfrac{c(\\mathrm{Cr_2O_7^{2-}})}{c^2(\\mathrm{Cr^{3+}})}=' + f3(Ef) + '\\,\\mathrm V' }, '，它与浓度有关。');
    }
    parts.push(' 突跃 ' + f3(C.lo) + '～' + f3(C.hi) + ' V，计量点 ' + f3(C.sp) + ' V' + (P.cr ? '（20.00 mL 0.1000 mol·L⁻¹ Fe²⁺，K₂Cr₂O₇ 0.01667 mol·L⁻¹）。' : '，与浓度无关。'));
    if (I.E) {
      const ae = aOf(P, I.E), lo = I.E - S7 / I.n, hi = I.E + S7 / I.n;
      parts.push('\n', I.name.split('（')[0] + '：氧化型 / 还原型 ' + I.col + '，n = ' + I.n + '，变色范围 ' + f3(lo) + '～' + f3(hi) + ' V。');
      if (ae == null) parts.push('滴到 200% 电势也到不了它的变色点，它根本不变色。');
      else {
        const err = (ae - 1) * 100, es = Math.abs(err) < 0.0005 ? '0.000%' : (err > 0 ? '+' : '−') + (Math.abs(err) >= 1 ? Math.abs(err).toFixed(1) : Math.abs(err).toFixed(3)) + '%';
        parts.push(inJump ? '变色点落在突跃之内，' : (I.E < C.lo ? '变色点低于突跃下端，终点提前，' : '变色点高于突跃上端，终点拖后，'), '终点误差 ' + es + '。');
      }
    }
    out.html(parts);
  };
  p.redraw();
});

W('c7-drill-titration', function (el, Plot) {
  const U = '\\,\\mathrm{mol\\cdot L^{-1}}', V = '\\,\\mathrm V';
  const SYS = [
    { name: ['在 1 mol·L⁻¹ H₂SO₄ 中用 ', { tex: '\\mathrm{Ce^{4+}}' }, ' 滴定 ', { tex: '\\mathrm{Fe^{2+}}' }], c1: 'Ce^{4+}/Ce^{3+}', E1: 1.44, n1: 1, c2: 'Fe^{3+}/Fe^{2+}', E2: 0.68, n2: 1 },
    { name: ['在 1 mol·L⁻¹ HCl 中用 ', { tex: '\\mathrm{Ce^{4+}}' }, ' 滴定 ', { tex: '\\mathrm{Fe^{2+}}' }], c1: 'Ce^{4+}/Ce^{3+}', E1: 1.28, n1: 1, c2: 'Fe^{3+}/Fe^{2+}', E2: 0.70, n2: 1 },
    { name: ['在 ', { tex: 'c(\\mathrm{H^+})=1' + U }, ' 的硫酸溶液中用 ', { tex: '\\mathrm{KMnO_4}' }, ' 滴定 ', { tex: '\\mathrm{Fe^{2+}}' }], c1: 'MnO_4^-/Mn^{2+}', E1: 1.45, n1: 5, c2: 'Fe^{3+}/Fe^{2+}', E2: 0.68, n2: 1 },
    { name: ['在 1 mol·L⁻¹ HCl 中用 ', { tex: '\\mathrm{Fe^{3+}}' }, ' 滴定 ', { tex: '\\mathrm{Sn^{2+}}' }], c1: 'Fe^{3+}/Fe^{2+}', E1: 0.70, n1: 1, c2: 'Sn^{4+}/Sn^{2+}', E2: 0.14, n2: 2 }
  ];
  // a made-up pair of symmetric couples, far enough apart to titrate
  const fake = () => {
    const n1 = Plot.pick([1, 1, 2]), n2 = Plot.pick([1, 2]), E2 = Math.round((0.05 + Math.random() * 0.55) * 100) / 100;
    const E1 = Math.round((E2 + 0.45 + Math.random() * 0.55) * 100) / 100;
    return { name: ['某滴定剂（电对 1）滴定某还原剂（电对 2），两个半反应中氧化型、还原型的系数都是 1'], c1: '1', E1, n1, c2: '2', E2, n2 };
  };
  const nm = (c, i) => (c.length > 1 ? '(\\mathrm{' + c + '})' : '_' + i);
  const given = P => [{ tex: "\\ph^{\\ominus\\prime}" + nm(P.c1, 1) + '=' + P.E1.toFixed(2) + V + ',\\ n_1=' + P.n1 }, '，', { tex: "\\ph^{\\ominus\\prime}" + nm(P.c2, 2) + '=' + P.E2.toFixed(2) + V + ',\\ n_2=' + P.n2 }, '（下标 1 指滴定剂的电对，2 指被滴定物的电对）。'];
  const r4 = v => +v.toPrecision(4);
  Plot.drill(el, () => {
    const kind = Plot.pick(['sp', 'sp', 'jump', 'jump', 'calc', 'calc', 'calc']);
    if (kind === 'sp' || kind === 'jump') {
      const P = Math.random() < 0.6 ? Plot.pick(SYS) : fake();
      if (kind === 'sp') {
        const sp = (P.n1 * P.E1 + P.n2 * P.E2) / (P.n1 + P.n2);
        return { q: P.name.concat(['。', '\n']).concat(given(P)).concat(['求化学计量点的电势。']), ans: sp, abs: 0.006, unit: 'V',
          sol: [{ tex: "\\ph_{\\mathrm{sp}}=\\dfrac{n_1\\ph^{\\ominus\\prime}_1+n_2\\ph^{\\ominus\\prime}_2}{n_1+n_2}=\\dfrac{" + P.n1 + '\\times' + P.E1.toFixed(2) + '+' + P.n2 + '\\times' + P.E2.toFixed(2) + '}{' + (P.n1 + P.n2) + '}=' + sp.toFixed(3) + V }, '。', '\n', P.n1 === P.n2 ? '两个 n 相等，计量点正在两个条件电势的正中间。' : '计量点偏向 n 较大的那个电对，不在突跃的正中间。'] };
      }
      const low = Math.random() < 0.5, lo = P.E2 + 3 * 0.0592 / P.n2, hi = P.E1 - 3 * 0.0592 / P.n1;
      return { q: P.name.concat(['。', '\n']).concat(given(P)).concat(['求滴定突跃（滴定 99.9% 到 100.1%）的' + (low ? '下端' : '上端') + '电势。']), ans: low ? lo : hi, abs: 0.006, unit: 'V',
        sol: low ? ['滴定 99.9% 时用被滴定物的电对，', { tex: 'c(\\mathrm{Ox_2})/c(\\mathrm{Red_2})=999\\approx10^3' }, '：', { tex: '\\ph=\\ph^{\\ominus\\prime}_2+\\dfrac{3\\times0.0592}{n_2}=' + P.E2.toFixed(2) + '+\\dfrac{0.1776}{' + P.n2 + '}=' + lo.toFixed(3) + V }, '。', '\n', '突跃是 ' + lo.toFixed(2) + '～' + hi.toFixed(2) + ' V，两端都与浓度无关。']
          : ['滴定 100.1% 时用滴定剂的电对，', { tex: 'c(\\mathrm{Ox_1})/c(\\mathrm{Red_1})=10^{-3}' }, '：', { tex: '\\ph=\\ph^{\\ominus\\prime}_1-\\dfrac{3\\times0.0592}{n_1}=' + P.E1.toFixed(2) + '-\\dfrac{0.1776}{' + P.n1 + '}=' + hi.toFixed(3) + V }, '。', '\n', '突跃是 ' + lo.toFixed(2) + '～' + hi.toFixed(2) + ' V，两端都与浓度无关。'] };
    }
    const c = Plot.pick(['mnstd', 'mnfe', 'crfe', 'sstd', 'kio3', 'cu', 'cl', 'vc', 'ca', 'h2o2']);
    if (c === 'mnstd') {
      const m = r4(0.15 + Math.random() * 0.06), cT = 0.018 + Math.random() * 0.004, Vml = Math.round(0.4 * m / 134.00 / cT * 1e5) / 100, ans = 0.4 * m / 134.00 / (Vml / 1000);
      return { q: ['称取 ', { tex: m.toFixed(4) + '\\,\\mathrm g' }, ' 基准物质 ', { tex: '\\mathrm{Na_2C_2O_4}' }, '（', { tex: 'M=134.00' }, '），在热的硫酸溶液中用 ', { tex: '\\mathrm{KMnO_4}' }, ' 溶液滴定，消耗 ', { tex: Vml.toFixed(2) + '\\,\\mathrm{mL}' }, '。求 ', { tex: 'c(\\mathrm{KMnO_4})' }, '。'], ans, tol: 0.003, unit: 'mol·L⁻¹',
        sol: ['数电子：', { tex: '\\mathrm{MnO_4^-}' }, ' 得 5，', { tex: '\\mathrm{C_2O_4^{2-}}' }, ' 失 2，所以 ', { tex: '5n(\\mathrm{KMnO_4})=2n(\\mathrm{Na_2C_2O_4})' }, '。', '\n', { tex: 'c=\\dfrac25\\times\\dfrac{' + m.toFixed(4) + '}{134.00\\times' + Vml.toFixed(2) + '\\times10^{-3}}=' + ans.toFixed(5) + U }, '。'] };
    }
    if (c === 'mnfe' || c === 'crfe') {
      const mn = c === 'mnfe', z = mn ? 5 : 6, cT = mn ? r4(0.018 + Math.random() * 0.004) : r4(0.016 + Math.random() * 0.002), ms = r4(0.25 + Math.random() * 0.05), w = 0.4 + Math.random() * 0.2;
      const Vml = Math.round(w * ms / 55.85 / z / cT * 1e5) / 100, nFe = z * cT * Vml / 1000, ans = nFe * 55.85 / ms * 100;
      const T = mn ? '\\mathrm{KMnO_4}' : '\\mathrm{K_2Cr_2O_7}';
      return { q: ['称取铁矿试样 ', { tex: ms.toFixed(4) + '\\,\\mathrm g' }, '，溶解后把铁全部还原为 ', { tex: '\\mathrm{Fe^{2+}}' }, '，用 ', { tex: cT.toFixed(5) + U }, ' 的 ', { tex: T }, ' 溶液滴定，消耗 ', { tex: Vml.toFixed(2) + '\\,\\mathrm{mL}' }, '。求铁的质量分数（%），', { tex: 'M(\\mathrm{Fe})=55.85' }, '。'], ans, tol: 0.003, unit: '%',
        sol: ['数电子：', { tex: mn ? '\\mathrm{MnO_4^-}' : '\\mathrm{Cr_2O_7^{2-}}' }, ' 得 ' + z + '，', { tex: '\\mathrm{Fe^{2+}}' }, ' 失 1，', { tex: 'n(\\mathrm{Fe})=' + z + 'n(' + T + ')' }, '。', '\n', { tex: 'w(\\mathrm{Fe})=\\dfrac{' + z + '\\times' + cT.toFixed(5) + '\\times' + Vml.toFixed(2) + '\\times10^{-3}\\times55.85}{' + ms.toFixed(4) + '}=' + ans.toFixed(2) + '\\%' }, '。'] };
    }
    if (c === 'sstd') {
      const m = r4(1.15 + Math.random() * 0.15), cS = 0.095 + Math.random() * 0.01, nK = m / 294.18 / 10, Vml = Math.round(6 * nK / cS * 1e5) / 100, ans = 6 * nK / (Vml / 1000);
      return { q: ['称取 ', { tex: m.toFixed(4) + '\\,\\mathrm g' }, ' ', { tex: '\\mathrm{K_2Cr_2O_7}' }, '（', { tex: 'M=294.18' }, '）配成 ', { tex: '250.0\\,\\mathrm{mL}' }, ' 溶液，移取 ', { tex: '25.00\\,\\mathrm{mL}' }, '，酸化后加过量 KI，析出的碘用 ', { tex: '\\mathrm{Na_2S_2O_3}' }, ' 溶液滴定，消耗 ', { tex: Vml.toFixed(2) + '\\,\\mathrm{mL}' }, '。求 ', { tex: 'c(\\mathrm{Na_2S_2O_3})' }, '。'], ans, tol: 0.003, unit: 'mol·L⁻¹',
        sol: ['碘先变成 ', { tex: '\\mathrm{I_2}' }, ' 又变回 ', { tex: '\\mathrm{I^-}' }, '，不计。', { tex: '\\mathrm{Cr_2O_7^{2-}}' }, ' 得 6，', { tex: '\\mathrm{S_2O_3^{2-}}' }, ' 失 1，', { tex: 'n(\\mathrm{Na_2S_2O_3})=6n(\\mathrm{K_2Cr_2O_7})' }, '。', '\n', '移取的一份含 ', { tex: '\\mathrm{K_2Cr_2O_7}\\ ' + Plot.sciTex(nK, 5) + '\\,\\mathrm{mol}' }, '，', { tex: 'c=\\dfrac{6\\times' + Plot.sciTex(nK, 5) + '}{' + Vml.toFixed(2) + '\\times10^{-3}}=' + ans.toFixed(4) + U }, '。'] };
    }
    if (c === 'cu') {
      const cS = Math.round((0.095 + Math.random() * 0.01) * 1e4) / 1e4, ms = r4(0.25 + Math.random() * 0.05), w = 0.45 + Math.random() * 0.35, Vml = Math.round(w * ms / 63.55 / cS * 1e5) / 100, ans = cS * Vml / 1000 * 63.55 / ms * 100;
      return { q: ['称取铜合金试样 ', { tex: ms.toFixed(4) + '\\,\\mathrm g' }, '，溶解后调到 pH 3～4，加过量 KI，析出的碘用 ', { tex: cS.toFixed(4) + U }, ' 的 ', { tex: '\\mathrm{Na_2S_2O_3}' }, ' 溶液滴定，消耗 ', { tex: Vml.toFixed(2) + '\\,\\mathrm{mL}' }, '。求铜的质量分数（%），', { tex: 'M(\\mathrm{Cu})=63.55' }, '。'], ans, tol: 0.003, unit: '%',
        sol: [{ tex: '\\mathrm{Cu^{2+}}' }, ' 变成 ', { tex: '\\mathrm{CuI}' }, ' 得 1，', { tex: '\\mathrm{S_2O_3^{2-}}' }, ' 失 1，碘是中间物质，所以 ', { tex: 'n(\\mathrm{Cu})=n(\\mathrm{Na_2S_2O_3})' }, '。', '\n', { tex: 'w(\\mathrm{Cu})=\\dfrac{' + cS.toFixed(4) + '\\times' + Vml.toFixed(2) + '\\times10^{-3}\\times63.55}{' + ms.toFixed(4) + '}=' + ans.toFixed(2) + '\\%' }, '。'] };
    }
    if (c === 'kio3') {
      const m = r4(0.85 + Math.random() * 0.1), cS = 0.095 + Math.random() * 0.01, nK = m / 214.00 / 10, Vml = Math.round(6 * nK / cS * 1e5) / 100, ans = 6 * nK / (Vml / 1000);
      return { q: ['称取 ', { tex: m.toFixed(4) + '\\,\\mathrm g' }, ' 基准物质 ', { tex: '\\mathrm{KIO_3}' }, '（', { tex: 'M=214.00' }, '）配成 ', { tex: '250.0\\,\\mathrm{mL}' }, ' 溶液，移取 ', { tex: '25.00\\,\\mathrm{mL}' }, '，酸化后加过量 KI，析出的碘用 ', { tex: '\\mathrm{Na_2S_2O_3}' }, ' 溶液滴定，消耗 ', { tex: Vml.toFixed(2) + '\\,\\mathrm{mL}' }, '。求 ', { tex: 'c(\\mathrm{Na_2S_2O_3})' }, '。'], ans, tol: 0.003, unit: 'mol·L⁻¹',
        sol: [{ tex: '\\mathrm{IO_3^- + 5I^- + 6H^+ = 3I_2 + 3H_2O}' }, '，滴定后碘全部成为 ', { tex: '\\mathrm{I^-}' }, '。只数首尾：', { tex: '\\mathrm{IO_3^-}' }, ' 里的碘由 +5 变到 −1，得 6；', { tex: '\\mathrm{S_2O_3^{2-}}' }, ' 失 1，', { tex: 'n(\\mathrm{Na_2S_2O_3})=6n(\\mathrm{KIO_3})' }, '。', '\n', '移取的一份含 ', { tex: '\\mathrm{KIO_3}\\ ' + Plot.sciTex(nK, 5) + '\\,\\mathrm{mol}' }, '，', { tex: 'c=\\dfrac{6\\times' + Plot.sciTex(nK, 5) + '}{' + Vml.toFixed(2) + '\\times10^{-3}}=' + ans.toFixed(4) + U }, '。'] };
    }
    if (c === 'cl') {
      const cS = Math.round((0.095 + Math.random() * 0.01) * 1e4) / 1e4, ms = r4(2.2 + Math.random() * 0.6), w = 0.28 + Math.random() * 0.07, Vml = Math.round(2 * w * ms / 70.90 / 10 / cS * 1e5) / 100, ans = 0.5 * cS * Vml / 1000 * 70.90 * 10 / ms * 100;
      return { q: ['称取漂白粉试样 ', { tex: ms.toFixed(3) + '\\,\\mathrm g' }, '，加水研磨后配成 ', { tex: '250.0\\,\\mathrm{mL}' }, ' 悬浊液，摇匀后移取 ', { tex: '25.00\\,\\mathrm{mL}' }, '，酸化并加过量 KI，析出的碘用 ', { tex: cS.toFixed(4) + U }, ' 的 ', { tex: '\\mathrm{Na_2S_2O_3}' }, ' 溶液滴定，消耗 ', { tex: Vml.toFixed(2) + '\\,\\mathrm{mL}' }, '。求有效氯（以 ', { tex: '\\mathrm{Cl_2}' }, ' 的质量分数表示，%），', { tex: 'M(\\mathrm{Cl_2})=70.90' }, '。'], ans, tol: 0.003, unit: '%',
        sol: [{ tex: '\\mathrm{ClO^-}' }, ' 变成 ', { tex: '\\mathrm{Cl^-}' }, ' 得 2，折合 1 个 ', { tex: '\\mathrm{Cl_2}' }, '；', { tex: '\\mathrm{S_2O_3^{2-}}' }, ' 失 1，所以 ', { tex: 'n(\\mathrm{Cl_2})=\\tfrac12n(\\mathrm{Na_2S_2O_3})' }, '。只取了十分之一，要乘 10。', '\n', { tex: 'w=\\dfrac{\\tfrac12\\times' + cS.toFixed(4) + '\\times' + Vml.toFixed(2) + '\\times10^{-3}\\times70.90\\times10}{' + ms.toFixed(3) + '}=' + ans.toFixed(2) + '\\%' }, '。'] };
    }
    if (c === 'vc') {
      const cI = r4(0.048 + Math.random() * 0.004), ms = r4(0.2 + Math.random() * 0.05), w = 0.85 + Math.random() * 0.13, Vml = Math.round(w * ms / 176.12 / cI * 1e5) / 100, ans = cI * Vml / 1000 * 176.12 / ms * 100;
      return { q: ['称取维生素 C 试样 ', { tex: ms.toFixed(4) + '\\,\\mathrm g' }, '，用新煮沸并冷却的蒸馏水和稀醋酸溶解，加淀粉，立即用 ', { tex: cI.toFixed(5) + U }, ' 的 ', { tex: '\\mathrm{I_2}' }, ' 标准溶液滴定到蓝色，消耗 ', { tex: Vml.toFixed(2) + '\\,\\mathrm{mL}' }, '。求维生素 C（', { tex: '\\mathrm{C_6H_8O_6}' }, '，', { tex: 'M=176.12' }, '）的质量分数（%）。'], ans, tol: 0.003, unit: '%',
        sol: ['直接碘量法。', { tex: '\\mathrm{C_6H_8O_6}' }, ' 变成 ', { tex: '\\mathrm{C_6H_6O_6}' }, ' 失 2，', { tex: '\\mathrm{I_2}' }, ' 得 2，', { tex: 'n(\\mathrm{C_6H_8O_6})=n(\\mathrm{I_2})' }, '。', '\n', { tex: 'w=\\dfrac{' + cI.toFixed(5) + '\\times' + Vml.toFixed(2) + '\\times10^{-3}\\times176.12}{' + ms.toFixed(4) + '}=' + ans.toFixed(2) + '\\%' }, '。'] };
    }
    if (c === 'ca') {
      const cT = r4(0.018 + Math.random() * 0.004), Vml = Math.round((15 + Math.random() * 15) * 100) / 100, mg = 2.5 * cT * Vml * 40.08;
      return { q: ['某含钙试样溶解后，把其中的 ', { tex: '\\mathrm{Ca^{2+}}' }, ' 全部沉淀为 ', { tex: '\\mathrm{CaC_2O_4}' }, '，过滤洗净后溶于稀硫酸，用 ', { tex: cT.toFixed(5) + U }, ' 的 ', { tex: '\\mathrm{KMnO_4}' }, ' 溶液滴定，消耗 ', { tex: Vml.toFixed(2) + '\\,\\mathrm{mL}' }, '。求试样中钙的质量（mg），', { tex: 'M(\\mathrm{Ca})=40.08' }, '。'], ans: mg, tol: 0.003, unit: 'mg',
        sol: ['沉淀一步没有电子转移，', { tex: 'n(\\mathrm{Ca})=n(\\mathrm{C_2O_4^{2-}})' }, '；滴定一步 ', { tex: '\\mathrm{C_2O_4^{2-}}' }, ' 失 2，', { tex: '\\mathrm{MnO_4^-}' }, ' 得 5，', { tex: 'n(\\mathrm{Ca})=\\tfrac52n(\\mathrm{KMnO_4})' }, '。', '\n', { tex: 'm(\\mathrm{Ca})=\\tfrac52\\times' + cT.toFixed(5) + '\\times' + Vml.toFixed(2) + '\\times40.08=' + mg.toFixed(2) + '\\,\\mathrm{mg}' }, '（毫升乘 mol·L⁻¹ 得 mmol，再乘 g·mol⁻¹ 得 mg）。'] };
    }
    const cT = r4(0.018 + Math.random() * 0.004), Vs = Plot.pick([1.00, 2.00, 5.00]), Vml = Math.round((18 + Math.random() * 12) * 100) / 100;
    const ans = 2.5 * cT * Vml * 34.01 / Vs;
    return { q: ['移取 ', { tex: Vs.toFixed(2) + '\\,\\mathrm{mL}' }, ' 过氧化氢样品，用硫酸酸化，在室温下用 ', { tex: cT.toFixed(5) + U }, ' 的 ', { tex: '\\mathrm{KMnO_4}' }, ' 溶液滴定，消耗 ', { tex: Vml.toFixed(2) + '\\,\\mathrm{mL}' }, '。求样品中 ', { tex: '\\mathrm{H_2O_2}' }, ' 的质量浓度（g·L⁻¹），', { tex: 'M(\\mathrm{H_2O_2})=34.01' }, '。'], ans, tol: 0.003, unit: 'g·L⁻¹',
      sol: [{ tex: '\\mathrm{H_2O_2}' }, ' 中的氧由 −1 变为 0，每个分子失 2，', { tex: '\\mathrm{MnO_4^-}' }, ' 得 5，', { tex: 'n(\\mathrm{H_2O_2})=\\tfrac52n(\\mathrm{KMnO_4})' }, '。', '\n', { tex: '\\rho=\\dfrac{\\tfrac52\\times' + cT.toFixed(5) + '\\times' + Vml.toFixed(2) + '\\times34.01}{' + Vs.toFixed(2) + '}=' + ans.toFixed(2) + '\\,\\mathrm{g\\cdot L^{-1}}' }, '。'] };
  });
});
