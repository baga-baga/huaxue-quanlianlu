/* 6.4 沉淀滴定曲线（精确解）和沉淀滴定、重量分析的练手 */
const KSP6 = { Cl: 1.77e-10, Br: 5.35e-13, I: 8.52e-17 }, KCRO4 = 1.12e-12, CRO4 = 5e-3;

W('c6-titration-curve', function (el, Plot) {
  const V0 = 20.0, NAME = { Cl: 'Cl⁻', Br: 'Br⁻', I: 'I⁻' }, SALT = { Cl: 'AgCl', Br: 'AgBr', I: 'AgI' };
  // [Ag+] from [X−] − [Ag+] = D and [Ag+][X−] = Ksp, written so that neither branch loses digits
  const ag = (X, c, V) => {
    const K = KSP6[X], D = c * (V0 - V) / (V0 + V), r = Math.sqrt(D * D + 4 * K);
    return D >= 0 ? 2 * K / (D + r) : (r - D) / 2;
  };
  const pAg = (X, c, V) => -Math.log10(ag(X, c, V));
  const pMohr = -Math.log10(Math.sqrt(KCRO4 / CRO4));   // Ag2CrO4 starts to form at this pAg
  let X = 'Cl', lgc = -1;
  // the curves stop at 40 mL; the extra width on the right holds the axis name (at 1 mol/L the curve used to run through it),
  // the extra height on top keeps the I⁻ label off the axis name pAg
  const narrow = (el.clientWidth || 800) < 520;
  const p = Plot.make(el, { x: [narrow ? -6.5 : -5.5, narrow ? 49 : 48], y: [narrow ? -1.9 : -1.6, 18.8], height: 380, xlabel: narrow ? 'V / mL' : 'V(AgNO₃) / mL', ylabel: 'pAg', xstep: 5, ystep: 2,
    axesOpts: { xfmt: v => v > 40.5 ? '' : String(Math.round(v)), yfmt: v => v > 16.5 ? '' : String(Math.round(v)) } });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  ctl.select({ label: '被滴定的离子', value: X, options: [['Cl', 'Cl⁻'], ['Br', 'Br⁻'], ['I', 'I⁻']] }, v => { X = v; p.redraw(); });
  const sc = ctl.slider({ label: '两种溶液的浓度', min: -3, max: 0, step: 0.05, value: lgc, fmt: v => { const c = Math.pow(10, v); return (c >= 0.1 ? c.toFixed(2) : c.toPrecision(2)) + ' mol·L⁻¹'; } }, v => { lgc = v; p.redraw(); });
  [0, -1, -2].forEach(v => ctl.button(Math.pow(10, v) + ' mol·L⁻¹', () => { lgc = v; sc.set(v); p.redraw(); }));
  p.draw = g => {
    const c = Math.pow(10, lgc), lo = pAg(X, c, 20.02), hi = pAg(X, c, 19.98), sp = pAg(X, c, 20);
    g.band(lo, hi, { fill: g.c.accent, alpha: 0.16 });
    g.text(21.5, hi, '突跃 ' + lo.toFixed(2) + '～' + hi.toFixed(2), { color: g.c.accent, dy: g.W < 520 ? -26 : -10, size: 12 });
    // the other two halides at the same concentration, for comparison
    ['Cl', 'Br', 'I'].forEach(Y => {
      if (Y === X) return;
      g.fn(V => pAg(Y, c, V), { color: g.c.muted, width: 1.3, dash: [5, 4], from: 0.001, to: 40 });
      g.text(0.6, pAg(Y, c, 0.6), NAME[Y], { color: g.c.muted, dy: -9, size: 12 });
    });
    g.hline(pMohr, { color: g.c.orange, width: 1.8, dash: true });
    g.text(g.x1 - 0.5, pMohr, '莫尔法：Ag₂CrO₄ 开始出现', { color: g.c.orange, align: 'right', dy: -10, size: 12 });
    g.fn(V => pAg(X, c, V), { color: g.c.accent, width: 3, from: 0.001, to: 40 });
    g.text(0.6, pAg(X, c, 0.6), NAME[X], { color: g.c.accent, dy: -10, size: 12.5, bold: true });
    g.dot(20, sp, { hollow: true, color: g.c.ink, r: 5 });
    // Mohr end point: where pAg reaches pMohr
    const a = Math.pow(10, -pMohr), D = KSP6[X] / a - a, Vep = V0 * (c - D) / (c + D), err = (Vep - V0) / V0 * 100;
    const inJump = pMohr <= hi && pMohr >= lo, pK = -Math.log10(KSP6[X]);
    const es = (err >= 0 ? '+' : '−') + (Math.abs(err) >= 0.1 ? Math.abs(err).toFixed(2) : Math.abs(err).toFixed(4)) + '%';
    out.html(['AgNO₃ 滴定 20.00 mL ' + NAME[X] + '，两者都是 ' + (+c.toPrecision(3)) + ' mol·L⁻¹，', { tex: 'K_{\\mathrm{sp}}(\\mathrm{' + SALT[X] + '})=' + Plot.sciTex(KSP6[X]) }, '。',
      '滴到 99.9% 时 pAg = ' + hi.toFixed(2) + '，100.1% 时 ' + lo.toFixed(2) + '，突跃 ' + (+hi.toFixed(2) - +lo.toFixed(2)).toFixed(2) + ' 个单位；计量点（空心点）pAg = ½pKsp = ' + (pK / 2).toFixed(2) + '。', '\n',
      '莫尔法取 ', { tex: 'c(\\mathrm{CrO_4^{2-}})=5\\times10^{-3}\\,\\mathrm{mol\\cdot L^{-1}}' }, '，铬酸银在 pAg = ' + pMohr.toFixed(2) + ' 开始出现，' + (inJump ? '落在突跃之内' : '落在突跃之外') + '，由此带来的终点误差 ' + es + '（没算看清颜色要多加的那一点）。' + (X === 'I' ? '不过 AgI 强烈吸附 I⁻，终点看不清，实际不用莫尔法测 I⁻。' : '')]);
  };
  p.redraw();
});

W('c6-drill-analysis', function (el, Plot) {
  const M = { Fe: 55.845, Fe2O3: 159.69, Fe3O4: 231.54, Cl: 35.453, AgCl: 143.32, S: 32.06, SO3: 80.06, Ba: 137.33, BaSO4: 233.39, P2O5: 141.94, Mg2P2O7: 222.55, MgO: 40.30, Mg: 24.31, Al: 26.98, Al2O3: 101.96, Br: 79.90, NaCl: 58.44 };
  const T = { Fe: 'Fe', Fe2O3: 'Fe_2O_3', Fe3O4: 'Fe_3O_4', Cl: 'Cl', AgCl: 'AgCl', S: 'S', SO3: 'SO_3', Ba: 'Ba', BaSO4: 'BaSO_4', P2O5: 'P_2O_5', Mg2P2O7: 'Mg_2P_2O_7', MgO: 'MgO', Mg: 'Mg', Al: 'Al', Al2O3: 'Al_2O_3', Br: 'Br', NaCl: 'NaCl' };
  const t = k => '\\mathrm{' + T[k] + '}';
  // molar masses are shown with as many decimals as they carry (55.845 and 35.453 keep three)
  const fm = k => M[k].toFixed(Math.abs(M[k] * 100 - Math.round(M[k] * 100)) > 1e-6 ? 3 : 2);
  // analyte, weighing form, a, b: a analyte units hold as many atoms of the element as b weighing-form units
  const PAIRS = [['Fe', 'Fe2O3', 2, 1], ['Fe3O4', 'Fe2O3', 2, 3], ['Cl', 'AgCl', 1, 1], ['S', 'BaSO4', 1, 1], ['SO3', 'BaSO4', 1, 1], ['Ba', 'BaSO4', 1, 1], ['P2O5', 'Mg2P2O7', 1, 1], ['MgO', 'Mg2P2O7', 2, 1], ['Mg', 'Mg2P2O7', 2, 1], ['Al', 'Al2O3', 2, 1]];
  const U = '\\,\\mathrm{mol\\cdot L^{-1}}', mL = v => v.toFixed(2) + '\\,\\mathrm{mL}', g4 = v => v.toFixed(4) + '\\,\\mathrm g';
  const r4 = v => Math.round(v * 1e4) / 1e4; // four decimals, the way these numbers are printed (toFixed(4)); four significant figures left a hidden fifth decimal on values below 0.1
  const Ftex = (A, B, a, b) => '\\dfrac{' + (a > 1 ? a : '') + 'M(' + t(A) + ')}{' + (b > 1 ? b : '') + 'M(' + t(B) + ')}';
  const Mgiven = ks => ks.map(k => ({ tex: 'M(' + t(k) + ')=' + fm(k) })).reduce((acc, x, i) => acc.concat(i ? ['，', x] : [x]), []);
  Plot.drill(el, () => {
    const kind = Plot.pick(['factor', 'grav', 'mohr', 'volhard']);
    if (kind === 'factor' || kind === 'grav') {
      const [A, B, a, b] = Plot.pick(PAIRS), F = a * M[A] / (b * M[B]);
      if (kind === 'factor') {
        return { q: ['重量分析中称量形式是 ', { tex: t(B) }, '，要以 ', { tex: t(A) }, ' 表示结果。求换算因数 F。'].concat(Mgiven([A, B])).concat(['。']), ans: F, tol: 0.002, unit: '',
          sol: ['分子、分母里所含被测元素的原子数要相等：' + a + ' 个 ', { tex: t(A) }, ' 与 ' + b + ' 个 ', { tex: t(B) }, ' 相当。', '\n', { tex: 'F=' + Ftex(A, B, a, b) + '=\\dfrac{' + (a > 1 ? a + '\\times' : '') + fm(A) + '}{' + (b > 1 ? b + '\\times' : '') + fm(B) + '}=' + F.toFixed(4) }, '。'] };
      }
      const ms = r4(0.3 + Math.random() * 0.4), w = 0.15 + Math.random() * 0.55, mw = r4(w * ms / F), ans = mw * F / ms * 100;
      return { q: ['称取试样 ', { tex: g4(ms) }, '，经沉淀、过滤、洗涤、灼烧后得到 ', { tex: t(B) }, ' ', { tex: g4(mw) }, '。求试样中 ', { tex: t(A) }, ' 的质量分数（%）。'].concat(Mgiven([A, B])).concat(['。']), ans, tol: 0.003, unit: '%',
        sol: ['先求换算因数：', { tex: 'F=' + Ftex(A, B, a, b) + '=' + F.toFixed(4) }, '。', '\n', { tex: 'w(' + t(A) + ')=\\dfrac{' + mw.toFixed(4) + '\\times' + F.toFixed(4) + '}{' + ms.toFixed(4) + '}=' + ans.toFixed(2) + '\\%' }, '。'] };
    }
    if (kind === 'mohr') {
      const c = r4(0.09 + Math.random() * 0.02);
      if (Math.random() < 0.4) {
        const m = r4(0.11 + Math.random() * 0.05), V = Math.round(m / M.NaCl / c * 1e5) / 100, ans = m / M.NaCl / (V / 1000);
        return { q: ['称取基准物质 NaCl ', { tex: g4(m) }, '，溶于水，以 ', { tex: '\\mathrm{K_2CrO_4}' }, ' 为指示剂，用 ', { tex: '\\mathrm{AgNO_3}' }, ' 溶液滴定到砖红色出现，消耗 ', { tex: mL(V) }, '。求 ', { tex: 'c(\\mathrm{AgNO_3})' }, '。', { tex: 'M(\\mathrm{NaCl})=58.44' }, '。'], ans, tol: 0.003, unit: 'mol·L⁻¹',
          sol: [{ tex: '\\mathrm{Ag^+}' }, ' 与 ', { tex: '\\mathrm{Cl^-}' }, ' 按 1∶1 反应，', { tex: 'n(\\mathrm{AgNO_3})=n(\\mathrm{NaCl})' }, '。', '\n', { tex: 'c=\\dfrac{' + m.toFixed(4) + '}{58.44\\times' + V.toFixed(2) + '\\times10^{-3}}=' + ans.toFixed(4) + U }, '。'] };
      }
      const ms = r4(0.15 + Math.random() * 0.15), w = 0.2 + Math.random() * 0.3, V = Math.round(w * ms / M.Cl / c * 1e5) / 100, ans = c * V / 1000 * M.Cl / ms * 100;
      return { q: ['称取含氯试样 ', { tex: g4(ms) }, '，溶于水，调到中性，以 ', { tex: '\\mathrm{K_2CrO_4}' }, ' 为指示剂，用 ', { tex: c.toFixed(4) + U }, ' 的 ', { tex: '\\mathrm{AgNO_3}' }, ' 溶液滴定，消耗 ', { tex: mL(V) }, '。求氯的质量分数（%），', { tex: 'M(\\mathrm{Cl})=' + fm('Cl') }, '。'], ans, tol: 0.003, unit: '%',
        sol: ['直接滴定，', { tex: 'n(\\mathrm{Cl^-})=n(\\mathrm{AgNO_3})' }, '。', '\n', { tex: 'w(\\mathrm{Cl})=\\dfrac{' + c.toFixed(4) + '\\times' + V.toFixed(2) + '\\times10^{-3}\\times' + fm('Cl') + '}{' + ms.toFixed(4) + '}=' + ans.toFixed(2) + '\\%' }, '。'] };
    }
    const X = Plot.pick(['Cl', 'Br']), c1 = r4(0.09 + Math.random() * 0.02), c2 = r4(0.09 + Math.random() * 0.02), V1 = Plot.pick([25.00, 30.00, 40.00]);
    const V2 = Math.round((3 + Math.random() * 10) * 100) / 100, n = c1 * V1 / 1000 - c2 * V2 / 1000;
    const w = 0.15 + Math.random() * 0.45, ms = r4(n * M[X] / w), ans = n * M[X] / ms * 100;
    return { q: ['称取含' + (X === 'Cl' ? '氯' : '溴') + '试样 ', { tex: g4(ms) }, '，溶于稀硝酸，加入 ', { tex: c1.toFixed(4) + U }, ' 的 ', { tex: '\\mathrm{AgNO_3}' }, ' 标准溶液 ', { tex: mL(V1) }, (X === 'Cl' ? '，滤去 AgCl 沉淀（或加硝基苯保护）' : ''), '，以铁铵矾为指示剂，用 ', { tex: c2.toFixed(4) + U }, ' 的 ', { tex: '\\mathrm{NH_4SCN}' }, ' 溶液返滴定剩余的 ', { tex: '\\mathrm{Ag^+}' }, '，消耗 ', { tex: mL(V2) }, '。求' + (X === 'Cl' ? '氯' : '溴') + '的质量分数（%），', { tex: 'M(' + t(X) + ')=' + fm(X) }, '。'], ans, tol: 0.003, unit: '%',
      sol: ['加入的 ', { tex: '\\mathrm{Ag^+}' }, ' 一部分沉淀了卤离子，其余被 ', { tex: '\\mathrm{SCN^-}' }, ' 按 1∶1 滴定：', '\n', { tex: 'n(\\mathrm{' + X + '^-})=' + c1.toFixed(4) + '\\times' + V1.toFixed(2) + '\\times10^{-3}-' + c2.toFixed(4) + '\\times' + V2.toFixed(2) + '\\times10^{-3}=' + Plot.sciTex(n, 4) + '\\,\\mathrm{mol}' }, '，', '\n', { tex: 'w=\\dfrac{' + Plot.sciTex(n, 4) + '\\times' + fm(X) + '}{' + ms.toFixed(4) + '}=' + ans.toFixed(2) + '\\%' }, '。'] };
  });
});
