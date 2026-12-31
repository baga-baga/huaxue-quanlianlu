W('c5-ph-approx', function (el, Plot) {
  const Kw = 1e-14;
  let pKa = 4.75, pc = 1;
  const narrow = (el.clientWidth || 800) < 520;
  const p = Plot.make(el, { x: [narrow ? -1.3 : -0.6, 8.5], y: [-1.15, 11.8], height: 350, xlabel: '−lg c', ylabel: 'pH', xstep: 1, ystep: 1 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  // [H+] from the full cubic, by bisection on a logarithmic scale
  const exact = (c, Ka) => {
    let lo = 1e-7, hi = c + 1.1e-7;
    const f = h => h * h * h + Ka * h * h - (c * Ka + Kw) * h - Ka * Kw;
    for (let i = 0; i < 70; i++) { const m = Math.sqrt(lo * hi); if (f(m) > 0) hi = m; else lo = m; }
    return Math.sqrt(lo * hi);
  };
  const simple = (c, Ka) => Math.sqrt(c * Ka);
  const noWater = (c, Ka) => 2 * c * Ka / (Ka + Math.sqrt(Ka * Ka + 4 * c * Ka));
  const noDiss = (c, Ka) => Math.sqrt(c * Ka + Kw);
  const pHof = f => x => -Math.log10(f(Math.pow(10, -x), Math.pow(10, -pKa)));
  ctl.slider({ label: 'pKa', min: 1, max: 11, step: 0.05, value: pKa, fmt: v => v.toFixed(2) }, v => { pKa = v; p.redraw(); });
  ctl.slider({ label: '浓度 c', min: 0, max: 8, step: 0.05, value: pc, fmt: v => { const c = Math.pow(10, -v); return (c >= 0.01 ? c.toPrecision(2) : c.toExponential(1).replace('e-', '×10⁻').replace(/⁻(\d)/, (m, d) => '⁻' + '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])) + ' mol·L⁻¹'; } }, v => { pc = v; p.redraw(); });
  const pct = r => (Math.abs(r) < 0.005 ? '' : r >= 0 ? '+' : '−') + (Math.abs(r) < 0.0995 ? Math.abs(r).toFixed(2) : Math.abs(r) < 9.95 ? Math.abs(r).toFixed(1) : Math.abs(r).toFixed(0)) + '%';
  p.draw = g => {
    const small = g.W < 520, Ka = Math.pow(10, -pKa), c = Math.pow(10, -pc);
    const lim = Math.min(pKa - Math.log10(500), 14 - Math.log10(20) - pKa);
    if (lim > 0) g.poly([[0, 0], [Math.min(lim, 8), 0], [Math.min(lim, 8), 8.2], [0, 8.2]], { fill: g.c.green, alpha: 0.1 });
    g.line(0, 7, 8, 7, { color: g.c.muted, width: 1.2, dash: true });
    g.text(0, 7, '中性', { align: 'left', dx: 5, dy: -9, size: 12, color: g.c.muted }); // left end: no curve gets above pH 6 there
    g.fn(pHof(noWater), { color: g.c.orange, width: 2, from: 0, to: 8 });
    g.fn(pHof(noDiss), { color: g.c.blue, width: 2, from: 0, to: 8 });
    g.fn(pHof(simple), { color: g.c.red, width: 2, dash: true, from: 0, to: 8 });
    g.fn(pHof(exact), { color: g.c.ink, width: 3.2, from: 0, to: 8 });
    const items = [['精确解', g.c.ink], ['最简式', g.c.red], ['只忽略水', g.c.orange], ['只忽略解离', g.c.blue]];
    items.forEach((it, i) => {
      const x0 = small ? .1 + i % 2 * 4 : .25 + i * 2, y0 = 10.5 - (small && i > 1 ? .95 : 0);      // 窄屏排两行
      g.line(x0, y0, x0 + .45, y0, { color: it[1], width: 3.5, dash: i === 1 ? [5, 4] : false });
      g.text(x0 + .6, y0, it[0], { color: it[1], size: 13 });
    });
    g.line(pc, 0, pc, 8.2, { color: g.c.ink2, width: 1.2 });
    const he = exact(c, Ka), hs = simple(c, Ka), hw = noWater(c, Ka), hd = noDiss(c, Ka);
    g.dot(pc, -Math.log10(hw), { color: g.c.orange, r: 4 });
    g.dot(pc, -Math.log10(hd), { color: g.c.blue, r: 4 });
    g.dot(pc, -Math.log10(hs), { color: g.c.red, r: 4 });
    g.dot(pc, -Math.log10(he), { color: g.c.ink, r: 5 });
    const r1 = c * Ka / Kw, r2 = c / Ka;
    const big = v => v >= 1e5 || v < 0.01 ? v.toExponential(1).replace(/e([-+])(\d+)/, (m, sg, dg) => '×10' + (sg === '-' ? '⁻' : '') + dg.replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])) : v >= 100 ? v.toFixed(0) : v.toPrecision(2);
    out.html(['精确解 pH = ' + (-Math.log10(he)).toFixed(2) + '。最简式 ' + (-Math.log10(hs)).toFixed(2) + '（[H⁺] 偏差 ' + pct((hs / he - 1) * 100) + '）；只忽略水 ' + (-Math.log10(hw)).toFixed(2) + '（' + pct((hw / he - 1) * 100) + '）；只忽略解离 ' + (-Math.log10(hd)).toFixed(2) + '（' + pct((hd / he - 1) * 100) + '）。判据：c·Ka/Kw = ' + big(r1) + (r1 < 20 ? '，小于 20，水不能忽略；' : (r2 >= 500 || hw >= 1e-6) ? '，不小于 20，水可以忽略；' : '，不小于 20，但酸几乎全部解离，只忽略水算出的 pH 高于 6，水仍不能忽略；') + 'c/Ka = ' + big(r2) + (r2 >= 500 ? '，不小于 500，解离可以忽略。' : '，小于 500，解离不能忽略。')]);
  };
});

W('c5-drill-ph', function (el, Plot) {
  const Kw = 1e-14, S = Plot.sciTex;
  const cT = c => (c >= 0.01 ? c.toFixed(c >= 0.1 ? 2 : 3) : S(c, 2)) + '\\,\\mathrm{mol\\cdot L^{-1}}';
  // one weak acid (or base) of concentration c and constant K: pick the formula by the two criteria
  const mono = (c, K) => {
    const w = c * K >= 20 * Kw, d = c / K >= 500;
    if (w && d) return { x: Math.sqrt(c * K), kind: 'simple' };
    if (w) return { x: (-K + Math.sqrt(K * K + 4 * c * K)) / 2, kind: 'quad' };
    if (d) return { x: Math.sqrt(c * K + Kw), kind: 'water' };
    return null;
  };
  // solution text; ion = 'H^+' or 'OH^-', sub = 'a' or 'b'
  const explain = (c, K, r, ion, sub) => {
    const Kn = 'K_{\\mathrm{' + sub + '}}', X = '[\\mathrm{' + ion + '}]';
    const head = [{ tex: 'c' + Kn + '=' + S(c * K) }, c * K >= 20 * Kw ? '，不小于 ' : '，小于 ', { tex: '20K_{\\mathrm w}=2.0\\times10^{-13}' }, '；', { tex: 'c/' + Kn + '=' + S(c / K) }, c / K >= 500 ? '，不小于 500。' : '，小于 500。', '\n'];
    if (r.kind === 'simple') return head.concat(['两个条件都满足，用最简式：', { tex: X + '=\\sqrt{c' + Kn + '}=\\sqrt{' + S(c * K) + '}=' + S(r.x) }, '。']);
    if (r.kind === 'quad') return head.concat(['解离不能忽略，用近似式：', { tex: X + '=\\dfrac{-' + Kn + '+\\sqrt{' + Kn + '^2+4c' + Kn + '}}{2}=' + S(r.x) }, '。']);
    return head.concat(['水的解离不能忽略：', { tex: X + '=\\sqrt{c' + Kn + '+K_{\\mathrm w}}=\\sqrt{' + S(c * K) + '+1.0\\times10^{-14}}=' + S(r.x) }, '。']);
  };
  const ACIDS = [
    { name: '\\mathrm{HAc}', K: 1.76e-5 }, { name: '\\mathrm{HCOOH}', K: 1.77e-4 }, { name: '\\mathrm{HF}', K: 3.53e-4 },
    { name: '\\mathrm{HCN}', K: 4.93e-10 }, { name: '\\mathrm{H_3BO_3}', K: 5.8e-10 }, { name: '\\mathrm{ClCH_2COOH}', K: 1.4e-3 }
  ];
  const SALT_ACID = [{ salt: '\\mathrm{NH_4Cl}', acid: '\\mathrm{NH_4^+}', base: '\\mathrm{NH_3}', Kb: 1.77e-5 }];
  const SALT_BASE = [{ salt: '\\mathrm{NaAc}', base: '\\mathrm{Ac^-}', acid: '\\mathrm{HAc}', Ka: 1.76e-5 }, { salt: '\\mathrm{NaCN}', base: '\\mathrm{CN^-}', acid: '\\mathrm{HCN}', Ka: 4.93e-10 }, { salt: '\\mathrm{HCOONa}', base: '\\mathrm{HCOO^-}', acid: '\\mathrm{HCOOH}', Ka: 1.77e-4 }];
  const AMPH = [
    { salt: '\\mathrm{NaHCO_3}', k1: 4.30e-7, k2: 5.61e-11, n1: 'K_{\\mathrm{a1}}', n2: 'K_{\\mathrm{a2}}', of: '\\mathrm{H_2CO_3}' },
    { salt: '\\mathrm{NaH_2PO_4}', k1: 7.52e-3, k2: 6.23e-8, n1: 'K_{\\mathrm{a1}}', n2: 'K_{\\mathrm{a2}}', of: '\\mathrm{H_3PO_4}' },
    { salt: '\\mathrm{Na_2HPO_4}', k1: 6.23e-8, k2: 2.2e-13, n1: 'K_{\\mathrm{a2}}', n2: 'K_{\\mathrm{a3}}', of: '\\mathrm{H_3PO_4}' },
    { salt: '\\mathrm{NaHS}', k1: 9.1e-8, k2: 1.1e-12, n1: 'K_{\\mathrm{a1}}', n2: 'K_{\\mathrm{a2}}', of: '\\mathrm{H_2S}' }
  ];
  const gen = () => {
    const kind = Plot.pick(['acid', 'acid', 'base', 'saltA', 'saltB', 'amph', 'amph', 'poly']);
    if (kind === 'acid') {
      const a = Plot.pick(ACIDS), c = Plot.pick([0.50, 0.20, 0.10, 0.050, 0.020, 0.010, 1.0e-3, 1.0e-4]), r = mono(c, a.K);
      if (!r) return null;
      return { q: ['计算 ', { tex: cT(c) }, ' ', { tex: a.name }, ' 溶液的 pH。已知 ', { tex: 'K_{\\mathrm a}=' + S(a.K) }, '。'], ans: -Math.log10(r.x), abs: 0.02, unit: '',
        sol: explain(c, a.K, r, 'H^+', 'a').concat(['\n', { tex: '\\mathrm{pH}=' + (-Math.log10(r.x)).toFixed(2) }, '。']) };
    }
    if (kind === 'base') {
      const c = Plot.pick([0.50, 0.20, 0.10, 0.050, 0.010, 1.0e-3]), K = 1.77e-5, r = mono(c, K);
      if (!r) return null;
      const pOH = -Math.log10(r.x);
      return { q: ['计算 ', { tex: cT(c) }, ' 氨水的 pH。已知 ', { tex: 'K_{\\mathrm b}(\\mathrm{NH_3})=1.77\\times10^{-5}' }, '。'], ans: 14 - pOH, abs: 0.02, unit: '',
        sol: explain(c, K, r, 'OH^-', 'b').concat(['\n', { tex: '\\mathrm{pOH}=' + pOH.toFixed(2) + ',\\quad \\mathrm{pH}=14.00-' + pOH.toFixed(2) + '=' + (14 - pOH).toFixed(2) }, '。']) };
    }
    if (kind === 'saltA') {
      const s = Plot.pick(SALT_ACID), c = Plot.pick([0.50, 0.20, 0.10, 0.050, 0.010]), K = Kw / s.Kb, r = mono(c, K);
      if (!r) return null;
      return { q: ['计算 ', { tex: cT(c) }, ' ', { tex: s.salt }, ' 溶液的 pH。已知 ', { tex: 'K_{\\mathrm b}(' + s.base + ')=' + S(s.Kb) }, '。'], ans: -Math.log10(r.x), abs: 0.02, unit: '',
        sol: ['起作用的是弱酸 ', { tex: s.acid }, '，', { tex: 'K_{\\mathrm a}=K_{\\mathrm w}/K_{\\mathrm b}=' + S(K) }, '。', '\n'].concat(explain(c, K, r, 'H^+', 'a'), ['\n', { tex: '\\mathrm{pH}=' + (-Math.log10(r.x)).toFixed(2) }, '。']) };
    }
    if (kind === 'saltB') {
      const s = Plot.pick(SALT_BASE), c = Plot.pick([0.50, 0.20, 0.10, 0.050, 0.010]), K = Kw / s.Ka, r = mono(c, K);
      if (!r) return null;
      const pOH = -Math.log10(r.x);
      return { q: ['计算 ', { tex: cT(c) }, ' ', { tex: s.salt }, ' 溶液的 pH。已知 ', { tex: 'K_{\\mathrm a}(' + s.acid + ')=' + S(s.Ka) }, '。'], ans: 14 - pOH, abs: 0.02, unit: '',
        sol: ['起作用的是弱碱 ', { tex: s.base }, '，', { tex: 'K_{\\mathrm b}=K_{\\mathrm w}/K_{\\mathrm a}=' + S(K) }, '。', '\n'].concat(explain(c, K, r, 'OH^-', 'b'), ['\n', { tex: '\\mathrm{pOH}=' + pOH.toFixed(2) + ',\\quad \\mathrm{pH}=' + (14 - pOH).toFixed(2) }, '。']) };
    }
    if (kind === 'amph') {
      const a = Plot.pick(AMPH), c = Plot.pick([0.20, 0.10, 0.050]);
      const keepW = c * a.k2 < 20 * Kw, keepK = c < 20 * a.k1;
      const h = Math.sqrt(a.k1 * (a.k2 * c + (keepW ? Kw : 0)) / ((keepK ? a.k1 : 0) + c));
      const num = keepW ? a.n1 + '(' + a.n2 + 'c+K_{\\mathrm w})' : a.n1 + a.n2 + 'c', den = keepK ? a.n1 + '+c' : 'c';
      const formula = !keepW && !keepK ? '[\\mathrm{H^+}]=\\sqrt{' + a.n1 + a.n2 + '}' : '[\\mathrm{H^+}]=\\sqrt{\\dfrac{' + num + '}{' + den + '}}';
      return { q: ['计算 ', { tex: cT(c) }, ' ', { tex: a.salt }, ' 溶液的 pH。已知 ', { tex: a.of }, ' 的 ', { tex: a.n1 + '=' + S(a.k1) + ',\\ ' + a.n2 + '=' + S(a.k2) }, '。'], ans: -Math.log10(h), abs: 0.02, unit: '',
        sol: ['这是两性物质。', { tex: 'c' + a.n2 + '=' + S(c * a.k2) }, keepW ? '，小于 ' : '，不小于 ', { tex: '20K_{\\mathrm w}' }, keepW ? '，分子里的 Kw 要保留；' : '，Kw 可以略去；', { tex: 'c/' + a.n1 + '=' + S(c / a.k1) }, keepK ? '，小于 20，分母里的这一级常数要保留。' : '，不小于 20，分母只留 c。', '\n',
          { tex: formula + '=' + S(h) }, '，', { tex: '\\mathrm{pH}=' + (-Math.log10(h)).toFixed(2) }, '。'] };
    }
    // polyprotic acid or base, treated by its first step
    const P = Plot.pick([
      { tex: '\\mathrm{H_2S}', K: 9.1e-8, k2: 1.1e-12, cs: [0.10, 0.050], acid: true, kn: 'K_{\\mathrm{a1}}=9.1\\times10^{-8},\\ K_{\\mathrm{a2}}=1.1\\times10^{-12}' },
      { tex: '\\mathrm{H_2CO_3}', K: 4.30e-7, k2: 5.61e-11, cs: [0.040, 0.020, 0.010], acid: true, kn: 'K_{\\mathrm{a1}}=4.30\\times10^{-7},\\ K_{\\mathrm{a2}}=5.61\\times10^{-11}' },
      { tex: '\\mathrm{H_3PO_4}', K: 7.52e-3, k2: 6.23e-8, cs: [0.20, 0.10, 0.050], acid: true, kn: 'K_{\\mathrm{a1}}=7.52\\times10^{-3},\\ K_{\\mathrm{a2}}=6.23\\times10^{-8}' },
      { tex: '\\mathrm{Na_2CO_3}', K: Kw / 5.61e-11, k2: Kw / 4.30e-7, cs: [0.20, 0.10, 0.050], acid: false, kn: 'K_{\\mathrm{a1}}=4.30\\times10^{-7},\\ K_{\\mathrm{a2}}=5.61\\times10^{-11}' }
    ]);
    const c = Plot.pick(P.cs), r = mono(c, P.K);
    if (!r) return null;
    const px = -Math.log10(r.x), ans = P.acid ? px : 14 - px;
    return { q: ['计算 ', { tex: cT(c) }, ' ', { tex: P.tex }, ' 溶液的 pH。已知', P.acid ? ' ' : '碳酸的 ', { tex: P.kn }, '。'], ans: ans, abs: 0.02, unit: '',
      sol: (P.acid ? ['两级常数相差很大，按第一步当作一元弱酸。', '\n'] : ['起作用的是二元碱 ', { tex: '\\mathrm{CO_3^{2-}}' }, '，按第一步当作一元弱碱：', { tex: 'K_{\\mathrm{b1}}=K_{\\mathrm w}/K_{\\mathrm{a2}}=' + S(P.K) }, '。', '\n'])
        .concat(explain(c, P.K, r, P.acid ? 'H^+' : 'OH^-', P.acid ? 'a1' : 'b1'), ['\n', P.acid ? { tex: '\\mathrm{pH}=' + px.toFixed(2) } : { tex: '\\mathrm{pOH}=' + px.toFixed(2) + ',\\quad \\mathrm{pH}=' + ans.toFixed(2) }, '。第二步的贡献只有第一步的 ', { tex: S(2 * P.k2 / r.x) }, ' 倍，远小于 0.05，可以不管。']) };
  };
  Plot.drill(el, () => { for (let i = 0; i < 40; i++) { const r = gen(); if (r) return r; } return gen(); });
});
