W('c5-buffer-capacity', function (el, Plot) {
  const Kw = 1e-14;
  const PAIRS = {
    hac: { name: 'HAc – NaAc', pk: 4.75 },
    phos: { name: 'NaH₂PO₄ – Na₂HPO₄', pk: 7.21 },
    nh3: { name: 'NH₄Cl – NH₃', pk: 9.25 },
    carb: { name: 'NaHCO₃ – Na₂CO₃', pk: 10.25 }
  };
  let key = 'hac', c = 0.20, pH = 4.75;
  const narrow = (el.clientWidth || 800) < 520;
  const p = Plot.make(el, { x: [narrow ? -2.4 : -1.1, 14.6], y: [-0.02, 0.15], height: 340, xlabel: 'pH', ylabel: 'β / mol·L⁻¹', xstep: 2 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  const pair = x => { const h = Math.pow(10, -x), Ka = Math.pow(10, -PAIRS[key].pk); return 2.303 * c * Ka * h / ((h + Ka) * (h + Ka)); };
  const total = x => { const h = Math.pow(10, -x); return pair(x) + 2.303 * (h + Kw / h); };
  const fit = () => { const top = 0.576 * c; p.setView(null, [-0.13 * top, 1.46 * top]); };
  ctl.select({ label: '缓冲对', options: Object.keys(PAIRS).map(k => [k, PAIRS[k].name]), value: key }, v => { key = v; p.redraw(); });
  ctl.slider({ label: '总浓度 c', min: 0.02, max: 0.5, step: 0.01, value: c, fmt: v => v.toFixed(2) + ' mol·L⁻¹' }, v => { c = v; fit(); });
  ctl.slider({ label: 'pH', min: 1, max: 13, step: 0.05, value: pH, fmt: v => v.toFixed(2) }, v => { pH = v; p.redraw(); });
  p.draw = g => {
    const small = g.W < 520, pk = PAIRS[key].pk, top = 0.576 * c;
    g.poly([[pk - 1, 0], [pk + 1, 0], [pk + 1, 1.06 * top], [pk - 1, 1.06 * top]], { fill: g.c.accent, alpha: 0.12 });
    g.line(pk, 0, pk, 1.06 * top, { color: g.c.muted, width: 1.4, dash: true });
    g.text(pk, 1.12 * top, 'pKa ' + pk.toFixed(2), { align: 'center', size: 12, color: g.c.ink2 });
    g.fn(x => { const v = total(x); return v > 1.08 * top ? NaN : v; }, { color: g.c.ink, width: 3, from: 0, to: 14, n: 900 });
    g.fn(pair, { color: g.c.accent, width: 1.8, from: 0, to: 14 });
    const lx = small ? 2.2 : 4.2, gap = small ? 6.2 : 4.6;
    g.line(lx, 1.27 * top, lx + 0.6, 1.27 * top, { color: g.c.ink, width: 3.5 });
    g.text(lx + 0.8, 1.27 * top, '总缓冲容量', { color: g.c.ink, size: small ? 12 : 13.5 });
    g.line(lx + gap, 1.27 * top, lx + gap + 0.6, 1.27 * top, { color: g.c.accent, width: 3 });
    g.text(lx + gap + 0.8, 1.27 * top, '缓冲对的贡献', { color: g.c.accent, size: small ? 12 : 13.5 });
    const b = total(pH), bp = pair(pH);
    g.line(pH, 0, pH, Math.min(b, 1.06 * top), { color: g.c.ink2, width: 1.2 });
    if (b <= 1.08 * top) g.dot(pH, b, { color: g.c.ink, r: 5 });
    const ratio = Math.pow(10, pH - pk);
    const sci = v => v.toExponential(1).replace(/e([-+])(\d+)/, (m, sg, dg) => '×10' + (sg === '-' ? '⁻' : '') + dg.replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]));
    const rf = v => v >= 1e5 ? sci(v) : v >= 100 ? v.toFixed(0) : v.toPrecision(2);
    const rs = ratio >= 1 ? rf(ratio) + ' : 1' : '1 : ' + rf(1 / ratio);
    out.html(['pH = ' + pH.toFixed(2) + ' 时，共轭碱与共轭酸之比为 ' + rs + '。β = ' + b.toPrecision(3) + ' mol·L⁻¹，其中缓冲对贡献 ' + (bp >= 0.001 ? bp.toPrecision(3) : sci(bp)) + '，是它最大值的 ' + (bp / top * 100).toFixed(0) + '%。按这个 β，每升溶液加入 1 mmol 强碱，pH 约升高 ' + (0.001 / b).toPrecision(2) + '。']);
  };
  fit();
});

W('c5-drill-buffer', function (el, Plot) {
  const Kw = 1e-14, S = Plot.sciTex;
  const PAIRS = [
    { a: '\\mathrm{HAc}', b: '\\mathrm{NaAc}', Ka: 1.76e-5, given: 'K_{\\mathrm a}(\\mathrm{HAc})=1.76\\times10^{-5}' },
    { a: '\\mathrm{HCOOH}', b: '\\mathrm{HCOONa}', Ka: 1.77e-4, given: 'K_{\\mathrm a}(\\mathrm{HCOOH})=1.77\\times10^{-4}' },
    { a: '\\mathrm{NH_4Cl}', b: '\\mathrm{NH_3}', Ka: Kw / 1.77e-5, given: 'K_{\\mathrm b}(\\mathrm{NH_3})=1.77\\times10^{-5}', viaKb: true },
    { a: '\\mathrm{NaH_2PO_4}', b: '\\mathrm{Na_2HPO_4}', Ka: 6.23e-8, given: 'K_{\\mathrm{a2}}(\\mathrm{H_3PO_4})=6.23\\times10^{-8}' }
  ];
  const f2 = v => v.toFixed(v < 0.1 ? 3 : 2), M = '\\,\\mathrm{mol\\cdot L^{-1}}';
  const kaLine = P => P.viaKb ? ['共轭酸是 ', { tex: '\\mathrm{NH_4^+}' }, '，', { tex: 'K_{\\mathrm a}=K_{\\mathrm w}/K_{\\mathrm b}=' + S(P.Ka) + ',\\ \\mathrm pK_{\\mathrm a}=' + (-Math.log10(P.Ka)).toFixed(2) }, '。', '\n'] : [{ tex: '\\mathrm pK_{\\mathrm a}=' + (-Math.log10(P.Ka)).toFixed(2) }, '。', '\n'];
  Plot.drill(el, () => {
    const kind = Plot.pick(['ph', 'add', 'ratio', 'neut']);
    const P = Plot.pick(PAIRS), pka = Math.round(-Math.log10(P.Ka) * 100) / 100;
    if (kind === 'ph') {
      const ca = Plot.pick([0.050, 0.10, 0.15, 0.20, 0.30]), cb = Plot.pick([0.050, 0.10, 0.20, 0.25, 0.40]);
      const ans = pka + Math.log10(cb / ca);
      return { q: ['某缓冲溶液中 ', { tex: 'c(' + P.a + ')=' + f2(ca) + M }, '，', { tex: 'c(' + P.b + ')=' + f2(cb) + M }, '。已知 ', { tex: P.given }, '。求 pH。'], ans: ans, abs: 0.02, unit: '',
        sol: kaLine(P).concat([{ tex: '\\mathrm{pH}=\\mathrm pK_{\\mathrm a}+\\lg\\dfrac{c_{\\mathrm b}}{c_{\\mathrm a}}=' + pka.toFixed(2) + '+\\lg\\dfrac{' + f2(cb) + '}{' + f2(ca) + '}=' + ans.toFixed(2) }, '。']) };
    }
    if (kind === 'add') {
      const ca = Plot.pick([0.10, 0.15, 0.20, 0.30]), cb = Plot.pick([0.10, 0.15, 0.20, 0.30]), V = Plot.pick([0.50, 1.0]);
      const acid = Math.random() < 0.5, n = Plot.pick([0.0050, 0.010, 0.020]);
      const na = ca * V + (acid ? n : -n), nb = cb * V + (acid ? -n : n), ans = pka + Math.log10(nb / na);
      return { q: [{ tex: V.toFixed(V < 1 ? 2 : 1) + '\\,\\mathrm L' }, ' 缓冲溶液中 ', { tex: 'c(' + P.a + ')=' + f2(ca) + M }, '，', { tex: 'c(' + P.b + ')=' + f2(cb) + M }, '。向其中加入 ', { tex: n.toFixed(n < 0.01 ? 4 : 3) + '\\,\\mathrm{mol}' }, acid ? ' HCl' : ' NaOH', '（忽略体积变化）。已知 ', { tex: P.given }, '。求加入后的 pH。'], ans: ans, abs: 0.02, unit: '',
        sol: kaLine(P).concat([acid ? '外加的强酸把等量的共轭碱变成共轭酸：' : '外加的强碱把等量的共轭酸变成共轭碱：', { tex: 'n_{\\mathrm a}=' + (ca * V).toFixed(3) + (acid ? '+' : '-') + n.toFixed(3) + '=' + na.toFixed(3) + '\\,\\mathrm{mol},\\quad n_{\\mathrm b}=' + (cb * V).toFixed(3) + (acid ? '-' : '+') + n.toFixed(3) + '=' + nb.toFixed(3) + '\\,\\mathrm{mol}' }, '。', '\n',
          { tex: '\\mathrm{pH}=' + pka.toFixed(2) + '+\\lg\\dfrac{' + nb.toFixed(3) + '}{' + na.toFixed(3) + '}=' + ans.toFixed(2) }, '。加入前是 ' + (pka + Math.log10(cb / ca)).toFixed(2) + '，只变了 ' + Math.abs(ans - pka - Math.log10(cb / ca)).toFixed(2) + '。']) };
    }
    if (kind === 'ratio') {
      const pH = Math.round((pka + (Math.random() * 1.6 - 0.8)) * 10) / 10, ans = Math.pow(10, pH - pka);
      return { q: ['用 ', { tex: P.a }, ' 和 ', { tex: P.b }, ' 配制 pH 为 ', { tex: pH.toFixed(2) }, ' 的缓冲溶液。已知 ', { tex: P.given }, '。', { tex: 'c(' + P.b + ')/c(' + P.a + ')' }, ' 应为多少？'], ans: ans, tol: 0.04, unit: '',
        sol: kaLine(P).concat([{ tex: '\\dfrac{c_{\\mathrm b}}{c_{\\mathrm a}}=10^{\\,\\mathrm{pH}-\\mathrm pK_{\\mathrm a}}=10^{' + (pH - pka).toFixed(2) + '}=' + ans.toPrecision(3) }, '。', '\n', '目标 pH ' + (pH > pka ? '高于' : '低于') + ' pKa，所以共轭' + (pH > pka ? '碱' : '酸') + '要多一些。']) };
    }
    const Q = Plot.pick([PAIRS[0], PAIRS[1]]), qk = Math.round(-Math.log10(Q.Ka) * 100) / 100;
    const V0 = Plot.pick([100, 200, 250]), c0 = Plot.pick([0.10, 0.20]), c1 = Plot.pick([0.10, 0.20]);
    // formic acid: keep pH >= pKa - 0.2 so that c_b stays well above 20[H+] and the Henderson equation holds
    const pH = Math.round((qk + (Q === PAIRS[1] ? Math.random() * 0.7 - 0.2 : Math.random() * 1.0 - 0.5)) * 10) / 10, r = Math.pow(10, pH - qk), n0 = V0 * c0, nb = n0 * r / (1 + r), ans = nb / c1;
    return { q: ['向 ', { tex: V0 + '\\,\\mathrm{mL}\\ ' + f2(c0) + M }, ' ', { tex: Q.a }, ' 溶液中加入 ', { tex: f2(c1) + M }, ' NaOH 溶液，配成 pH 为 ', { tex: pH.toFixed(2) }, ' 的缓冲溶液。已知 ', { tex: Q.given }, '。需要 NaOH 溶液多少毫升？'], ans: ans, tol: 0.03, unit: 'mL',
      sol: [{ tex: '\\dfrac{n_{\\mathrm b}}{n_{\\mathrm a}}=10^{' + pH.toFixed(2) + '-' + qk.toFixed(2) + '}=' + r.toPrecision(3) }, '。酸的总量 ', { tex: n0.toFixed(1) + '\\,\\mathrm{mmol}' }, ' 分成两部分：', '\n',
        { tex: 'n_{\\mathrm b}=' + n0.toFixed(1) + '\\times\\dfrac{' + r.toPrecision(3) + '}{1+' + r.toPrecision(3) + '}=' + nb.toFixed(2) + '\\,\\mathrm{mmol}' }, '。', '\n', '加多少强碱就生成多少共轭碱，所以 ', { tex: 'V=' + nb.toFixed(2) + '/' + f2(c1) + '=' + ans.toFixed(1) + '\\,\\mathrm{mL}' }, '。'] };
  });
});
