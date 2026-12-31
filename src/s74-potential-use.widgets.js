const K7 = 0.0592, F7 = 96485;
const f3 = v => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3);
const sgn = v => (v < 0 ? '−' : '') + Math.abs(v);
const sg3 = v => (v < -5e-4 ? '−' : '') + Math.abs(v).toFixed(3);

W('c7-cell-explorer', function (el, Plot) {
  const ph = () => (Plot.ph ? Plot.ph() : 'φ');   // 电极电势的记号，跟着设置写 φ 或 E
  const M = [
    { k: 'Mg', ion: 'Mg²⁺', E0: -2.37, n: 2 }, { k: 'Al', ion: 'Al³⁺', E0: -1.66, n: 3 }, { k: 'Zn', ion: 'Zn²⁺', E0: -0.763, n: 2 },
    { k: 'Fe', ion: 'Fe²⁺', E0: -0.440, n: 2 }, { k: 'Sn', ion: 'Sn²⁺', E0: -0.136, n: 2 }, { k: 'Pb', ion: 'Pb²⁺', E0: -0.126, n: 2 },
    { k: 'Cu', ion: 'Cu²⁺', E0: 0.337, n: 2 }, { k: 'Ag', ion: 'Ag⁺', E0: 0.7996, n: 1 }
  ];
  const get = k => M.find(m => m.k === k);
  let a = 'Zn', b = 'Cu', la = 0, lb = 0;
  const p = Plot.make(el, { x: [-0.3, 1.02], y: [-1, 0.6], height: 350, xlabel: '', ylabel: ph() + ' / V', xstep: 10 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  const cfmt = v => { const c = Math.pow(10, v); return (c >= 0.1 ? c.toFixed(2) : c >= 0.001 ? c.toPrecision(2) : c.toExponential(1).replace(/e-(\d)$/, (m, d) => '×10⁻' + '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])) + ' mol·L⁻¹'; };
  const E = (m, l) => m.E0 + K7 / m.n * l;
  const fit = () => {
    const A = get(a), B = get(b), v = [A.E0, B.E0, E(A, la), E(B, lb)];
    const lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), sp = Math.max(hi - lo, 0.06);
    p.setView(null, [lo - 0.42 * sp, hi + 0.42 * sp]);
  };
  const opts = M.map(m => [m.k, m.ion + '/' + m.k]);
  const sa = ctl.select({ label: '左边电极', options: opts, value: a }, v => { a = v; fit(); });
  const sb = ctl.select({ label: '右边电极', options: opts, value: b }, v => { b = v; fit(); });
  const ra = ctl.slider({ label: '左边离子浓度', min: -4, max: 0, step: 0.05, value: la, fmt: cfmt }, v => { la = v; fit(); });
  const rb = ctl.slider({ label: '右边离子浓度', min: -4, max: 0, step: 0.05, value: lb, fmt: cfmt }, v => { lb = v; fit(); });
  const preset = (x, y, lx, ly) => () => { a = x; b = y; la = lx; lb = ly; sa.value = x; sb.value = y; ra.set(lx); rb.set(ly); fit(); };
  ctl.button('铜锌原电池', preset('Zn', 'Cu', 0, 0));
  ctl.button('铅和锡，标准态', preset('Sn', 'Pb', 0, 0));
  ctl.button('铅和锡，铅离子稀释', preset('Sn', 'Pb', 0, -1));
  const gcd = (x, y) => (y ? gcd(y, x % y) : x);
  const co = k => (k === 1 ? '' : k + ' ');
  p.draw = g => {
    const A = get(a), B = get(b), Ea = E(A, la), Eb = E(B, lb);
    const side = (m, e, x0, x1, col, isNeg, same) => {
      g.line(x0, m.E0, x1, m.E0, { color: g.c.muted, width: 1.3, dash: true });
      g.line(x0, e, x1, e, { color: col, width: 4 });
      // the label of the upper (positive) electrode sits above its line, where the dashed standard value also is:
      // when that dashed line would run through the label, lift the label just above it
      const off = (m.E0 - e) / g.py, lift = !isNeg && off > 3 && off < 27 ? off : 0;
      g.text((x0 + x1) / 2, e, m.ion + '/' + m.k + '  ' + sg3(e) + ' V', { align: 'center', dy: isNeg ? 16 : -14 - lift, color: col, size: g.W < 520 ? 12 : 13.5 });
      if (!same) g.text((x0 + x1) / 2, e, isNeg ? '负极' : '正极', { align: 'center', dy: isNeg ? 34 : -32 - lift, color: g.c.ink });
    };
    const same = Math.abs(Ea - Eb) < 5e-5;
    side(A, Ea, 0.08, 0.4, g.c.blue, Ea < Eb, same);
    side(B, Eb, 0.6, 0.92, g.c.red, Eb < Ea, same);
    if (!same) {
      const up = Ea < Eb;
      g.arrow(up ? 0.41 : 0.59, up ? Ea : Eb, up ? 0.59 : 0.41, up ? Eb : Ea, { color: g.c.accent, width: 2.5 });
      g.text(0.5, (Ea + Eb) / 2, 'e⁻', { align: 'center', dx: up ? -14 : 14, dy: -10, color: g.c.accent });
    }
    if (same) { out.html(['两个电极的电势相等，E = 0。此刻 Q = K°，电池反应处于平衡，外电路里没有电流。']); return; }
    const N = Ea < Eb ? A : B, P = Ea < Eb ? B : A, lN = Ea < Eb ? la : lb, lP = Ea < Eb ? lb : la;
    const n = N.n * P.n / gcd(N.n, P.n), kN = n / N.n, kP = n / P.n;
    const Ecell = Math.abs(Ea - Eb), dG = -n * F7 * Ecell / 1000, E0 = P.E0 - N.E0, lgK = n * E0 / K7, lgQ = kN * lN - kP * lP;
    const eq = N === P ? N.k + ' + ' + N.ion + '（浓）= ' + N.ion + '（稀）+ ' + N.k : co(kN) + N.k + ' + ' + co(kP) + P.ion + ' = ' + co(kN) + N.ion + ' + ' + co(kP) + P.k;
    out.html(['负极是' + (N === P ? '离子较稀的一边' : ' ' + N.k) + '，电势较低，发生氧化；正极是' + (N === P ? '离子较浓的一边' : ' ' + P.k) + '。电池反应：' + eq + '，n = ' + n + '。',
      'E = ' + ph() + '₊ − ' + ph() + '₋ = ' + sg3(Math.max(Ea, Eb)) + ' − (' + sg3(Math.min(Ea, Eb)) + ') = ' + Ecell.toFixed(3) + ' V，', { tex: '\\Delta_{\\mathrm r}G_{\\mathrm m}=-nFE' }, ' = ' + sgn(+dG.toFixed(1)) + ' kJ·mol⁻¹。',
      '这个反应的 lg K° = ' + sgn(+lgK.toFixed(2)) + '，此刻 lg Q = ' + sgn(+lgQ.toFixed(2)) + '，Q < K°，所以它正向自发。']);
  };
  fit();
});

W('c7-drill-k', function (el, Plot) {
  const lg = Math.log10;
  const RX = [
    ['\\mathrm{Zn+Cu^{2+}=Zn^{2+}+Cu}', 'Cu^{2+}/Cu', 0.337, 'Zn^{2+}/Zn', -0.763, 2],
    ['\\mathrm{Cu+2Ag^+=Cu^{2+}+2Ag}', 'Ag^+/Ag', 0.7996, 'Cu^{2+}/Cu', 0.337, 2],
    ['\\mathrm{Sn^{2+}+2Fe^{3+}=Sn^{4+}+2Fe^{2+}}', 'Fe^{3+}/Fe^{2+}', 0.771, 'Sn^{4+}/Sn^{2+}', 0.154, 2],
    ['\\mathrm{2Fe^{3+}+2I^-=2Fe^{2+}+I_2}', 'Fe^{3+}/Fe^{2+}', 0.771, 'I_2/I^-', 0.5355, 2],
    ['\\mathrm{Fe+Cu^{2+}=Fe^{2+}+Cu}', 'Cu^{2+}/Cu', 0.337, 'Fe^{2+}/Fe', -0.440, 2],
    ['\\mathrm{MnO_4^-+5Fe^{2+}+8H^+=Mn^{2+}+5Fe^{3+}+4H_2O}', 'MnO_4^-/Mn^{2+}', 1.51, 'Fe^{3+}/Fe^{2+}', 0.771, 5],
    ['\\mathrm{Cr_2O_7^{2-}+6Fe^{2+}+14H^+=2Cr^{3+}+6Fe^{3+}+7H_2O}', 'Cr_2O_7^{2-}/Cr^{3+}', 1.33, 'Fe^{3+}/Fe^{2+}', 0.771, 6],
    ['\\mathrm{Br_2+2I^-=2Br^-+I_2}', 'Br_2/Br^-', 1.066, 'I_2/I^-', 0.5355, 2]
  ];
  const given = r => ['已知 ', { tex: '\\ph^{\\ominus}(\\mathrm{' + r[1] + '})=' + r[2] + '\\,\\mathrm V' }, '，', { tex: '\\ph^{\\ominus}(\\mathrm{' + r[3] + '})=' + r[4] + '\\,\\mathrm V' }, '。'];
  // E° is carried with all its digits (0.7996 − 0.337 = 0.4626), so print the fourth decimal when there is one; printing 0.463 made the next line of the solution not reproduce
  const fE = v => v.toFixed(Math.abs(v * 1000 - Math.round(v * 1000)) > 1e-6 ? 4 : 3);
  const e0tex = r => 'E^{\\ominus}=' + r[2] + '-(' + r[4] + ')=' + fE(r[2] - r[4]) + '\\,\\mathrm V';
  Plot.drill(el, () => {
    const kind = Plot.pick(['lgk', 'lgk', 'dg', 'e', 'e', 'ksp']);
    if (kind === 'lgk' || kind === 'dg') {
      const r = Plot.pick(RX), E0 = r[2] - r[4], n = r[5];
      if (kind === 'lgk') {
        const v = n * E0 / K7;
        return { q: ['298 K 时，求反应 ', { tex: r[0] }, ' 的 ', { tex: '\\lg K^{\\ominus}' }, '。'].concat(given(r)), ans: v, abs: Math.max(0.06, 0.003 * Math.abs(v)), unit: '',
          sol: ['氧化剂所在的电对是 ', { tex: '\\mathrm{' + r[1] + '}' }, '，配平的总反应转移 ' + n + ' 个电子。', '\n', { tex: e0tex(r) }, '\n', { tex: '\\lg K^{\\ominus}=\\dfrac{nE^{\\ominus}}{0.0592}=\\dfrac{' + n + '\\times' + fE(E0) + '}{0.0592}=' + v.toFixed(2) }] };
      }
      const v = -n * F7 * E0 / 1000;
      return { q: ['298 K 时，求反应 ', { tex: r[0] }, ' 的 ', { tex: '\\Delta_{\\mathrm r}G_{\\mathrm m}^{\\ominus}' }, '。'].concat(given(r), ['法拉第常数取 ', { tex: '96485\\,\\mathrm{C\\cdot mol^{-1}}' }, '。']), ans: v, tol: 0.01, unit: 'kJ·mol⁻¹',
        sol: [{ tex: e0tex(r) }, '，', { tex: 'n=' + n }, '。', '\n', { tex: '\\Delta_{\\mathrm r}G_{\\mathrm m}^{\\ominus}=-nFE^{\\ominus}=-' + n + '\\times96485\\times' + fE(E0) + '=' + Math.round(v * 1000) + '\\,\\mathrm{J\\cdot mol^{-1}}=' + v.toFixed(1) + '\\,\\mathrm{kJ\\cdot mol^{-1}}' }, '\n', '库仑乘伏特得焦耳，最后别忘了除以 1000。'] };
    }
    if (kind === 'e') {
      const C = Plot.pick([
        ['Zn', 'Zn^{2+}', -0.763, 'Cu', 'Cu^{2+}', 0.337, 1, 1],
        ['Fe', 'Fe^{2+}', -0.440, 'Cu', 'Cu^{2+}', 0.337, 1, 1],
        ['Sn', 'Sn^{2+}', -0.136, 'Pb', 'Pb^{2+}', -0.126, 1, 1],
        ['Cu', 'Cu^{2+}', 0.337, 'Ag', 'Ag^+', 0.7996, 1, 2]
      ]);
      const cs = [1.0, 0.10, 0.010, 0.0010], c1 = Plot.pick(cs), c2 = Plot.pick(cs.filter(x => x !== c1));
      const cT = c => (c >= 1 ? c.toFixed(1) : c >= 0.01 ? c.toPrecision(2) : Plot.sciTex(c));
      const k = C[7], E0 = C[5] - C[2], lgQ = lg(c1) - k * lg(c2), e = E0 - K7 / 2 * lgQ;
      const rx = '\\mathrm{' + C[0] + '+' + (k === 1 ? '' : k) + C[4] + '=' + C[1] + '+' + (k === 1 ? '' : k) + C[3] + '}';
      return { q: ['298 K 时，反应 ', { tex: rx }, ' 中 ', { tex: 'c(\\mathrm{' + C[1] + '})=' + cT(c1) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '，', { tex: 'c(\\mathrm{' + C[4] + '})=' + cT(c2) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。求按这个方向计算的电动势（逆向自发时填负值）。已知 ', { tex: '\\ph^{\\ominus}(\\mathrm{' + C[4] + '/' + C[3] + '})=' + C[5] + '\\,\\mathrm V' }, '，', { tex: '\\ph^{\\ominus}(\\mathrm{' + C[1] + '/' + C[0] + '})=' + C[2] + '\\,\\mathrm V' }, '。'], ans: e, abs: 0.003, unit: 'V',
        sol: [{ tex: 'E^{\\ominus}=' + C[5] + '-(' + C[2] + ')=' + fE(E0) + '\\,\\mathrm V' }, '，', { tex: 'n=2' }, '，', { tex: 'Q=\\dfrac{c(\\mathrm{' + C[1] + '})}{c(\\mathrm{' + C[4] + '})' + (k === 2 ? '^2' : '') + '}' }, '，', { tex: '\\lg Q=' + lgQ.toFixed(2) }, '。', '\n', { tex: 'E=E^{\\ominus}-\\dfrac{0.0592}{2}\\lg Q=' + fE(E0) + '-0.0296\\times(' + lgQ.toFixed(2) + ')=' + f3(e) + '\\,\\mathrm V' }, '\n', e > 0 ? '电动势为正，反应按所写方向自发进行。' : '电动势为负，反应逆向自发进行。'] };
    }
    const S = Plot.pick([['AgCl', 0.2223], ['AgBr', 0.073], ['AgI', -0.152]]), v = (0.7996 - S[1]) / K7;
    return { q: ['298 K 时，', { tex: '\\ph^{\\ominus}(\\mathrm{' + S[0] + '/Ag})=' + S[1] + '\\,\\mathrm V' }, '，', { tex: '\\ph^{\\ominus}(\\mathrm{Ag^+/Ag})=0.7996\\,\\mathrm V' }, '。求 ', { tex: '\\mathrm{p}K_{\\mathrm{sp}}=-\\lg K_{\\mathrm{sp}}^{\\ominus}(\\mathrm{' + S[0] + '})' }, '。'], ans: v, abs: 0.06, unit: '',
      sol: ['以 ', { tex: '\\mathrm{' + S[0] + '/Ag}' }, ' 为正极、', { tex: '\\mathrm{Ag^+/Ag}' }, ' 为负极，电池反应就是 ', { tex: '\\mathrm{' + S[0] + '=Ag^++' + S[0].slice(2) + '^-}' }, '，', { tex: 'n=1' }, '。', '\n', { tex: '\\lg K_{\\mathrm{sp}}^{\\ominus}=\\dfrac{' + S[1] + '-0.7996}{0.0592}=' + (-v).toFixed(2) }, '，所以 ', { tex: '\\mathrm{p}K_{\\mathrm{sp}}=' + v.toFixed(2) }, '。'] };
  });
});
