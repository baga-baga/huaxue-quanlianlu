// three titrations, each computed exactly (no "before/after the equivalence point" shortcuts), then rounded like real readings
const SYS9 = {
  ag: { name: 'AgNO₃ 滴定 NaCl（银电极）', V0: 20.00, cA: 0.1217, cT: 0.1000, unit: 'mV', dig: 0 },
  ce: { name: 'Ce⁴⁺ 滴定 Fe²⁺（铂电极，1 mol/L H₂SO₄）', V0: 20.00, cA: 0.1043, cT: 0.1000, unit: 'mV', dig: 0 },
  hac: { name: 'NaOH 滴定 HAc（玻璃电极）', V0: 20.00, cA: 0.1063, cT: 0.1000, unit: 'pH', dig: 2 }
};
const bisect9 = (f, lo, hi) => { for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; } return (lo + hi) / 2; }; // f increasing
const signal9 = (key, V) => {
  const s = SYS9[key], Vt = s.V0 + V;
  if (key === 'ag') {
    const D = (s.cT * V - s.cA * s.V0) / Vt, ag = (D + Math.sqrt(D * D + 4 * 1.77e-10)) / 2;
    return 1000 * (0.7996 + 0.0592 * Math.log10(ag));
  }
  if (key === 'ce') {
    const fe = s.cA * s.V0 / Vt, ce = s.cT * V / Vt;
    const f = E => fe / (1 + Math.pow(10, (0.68 - E) / 0.0592)) - ce * (1 - 1 / (1 + Math.pow(10, (1.44 - E) / 0.0592)));
    return 1000 * bisect9(f, 0.2, 1.9);
  }
  const C = s.cA * s.V0 / Vt, Na = s.cT * V / Vt, Ka = 1.76e-5, Kw = 1e-14;
  const g = pH => { const h = Math.pow(10, -pH); return Kw / h + C * Ka / (Ka + h) - h - Na; }; // increasing in pH
  return bisect9(g, 0, 14);
};

W('c9-potentiometric-titration', function (el, Plot) {
  const ph = () => (Plot.ph ? Plot.ph() : 'φ');   // 电极电势的记号，跟着设置写 φ 或 E
  let key = 'ag', dV = 0.10, mode = 2;
  const p1 = Plot.make(el, { x: [23, 25.5], y: [300, 700], height: 260, xlabel: 'V / mL', ylabel: ph() + ' / mV' });
  const p2 = Plot.make(el, { x: [23, 25.5], y: [-1, 1], height: 230, xlabel: 'V / mL', ylabel: '导数' });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  let data = null;
  const build = () => {
    const s = SYS9[key], Vsp = s.cA * s.V0 / s.cT, lo = Math.ceil((Vsp - 0.75) / dV - 1e-9) * dV, pts = [];
    for (let V = lo; V <= Vsp + 0.75 + 1e-9; V += dV) { const v = +V.toFixed(2); pts.push([v, +signal9(key, v).toFixed(s.dig)]); }
    const d1 = [], d2 = [];
    for (let i = 0; i + 1 < pts.length; i++) d1.push([(pts[i][0] + pts[i + 1][0]) / 2, (pts[i + 1][1] - pts[i][1]) / dV]);
    for (let i = 0; i + 1 < d1.length; i++) d2.push([pts[i + 1][0], (d1[i + 1][1] - d1[i][1]) / dV]);
    let best = null;
    for (let i = 0; i + 1 < d2.length; i++) if (d2[i][1] > 0 && d2[i + 1][1] < 0 && (!best || d2[i][1] - d2[i + 1][1] > best.jump)) best = { i, jump: d2[i][1] - d2[i + 1][1] };
    const ep = best ? d2[best.i][0] + dV * d2[best.i][1] / (d2[best.i][1] - d2[best.i + 1][1]) : NaN;
    data = { s, Vsp, pts, d1, d2, best, ep };
    const ys = pts.map(q => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = (y1 - y0) * 0.12;
    p1.x = p2.x = [Vsp - 0.95, Vsp + 0.95];
    p1.opts.ylabel = key === 'hac' ? 'pH' : ph() + ' / mV';
    p1.setView(null, [y0 - pad * 1.6, y1 + pad]);
    const arr = (mode === 1 ? d1 : d2).map(q => q[1]), m0 = Math.min(0, ...arr), m1 = Math.max(0, ...arr), pd = (m1 - m0) * 0.12;
    const q = key === 'hac' ? 'pH' : ph();
    p2.opts.ylabel = mode === 1 ? 'Δ' + q + '/ΔV' : 'Δ²' + q + '/ΔV²';
    p2.setView(null, [m0 - pd * 1.5, m1 + pd]);
  };
  ctl.select({ label: '滴定体系', options: Object.keys(SYS9).map(k => [k, SYS9[k].name]), value: key }, v => { key = v; build(); });
  ctl.select({ label: '每次加入', options: [['0.05', '0.05 mL'], ['0.1', '0.10 mL'], ['0.2', '0.20 mL']], value: '0.1' }, v => { dV = +v; build(); });
  ctl.select({ label: '下图显示', options: [['2', '二阶导数'], ['1', '一阶导数']], value: '2' }, v => { mode = +v; build(); });
  const yfmt = v => (Math.abs(v) >= 1000 ? (v / 1000).toFixed(0).replace('-', '−') + 'k' : Plot.fmt(v, 2));
  const xfmt = v => ((p1.x[1] - v) / (p1.x[1] - p1.x[0]) * (p1.W || 800) < 72 ? '' : Plot.fmt(v, 2)); // keep the right end free for the axis label
  p1.opts.axesOpts = { yfmt: v => Plot.fmt(v, 2), xfmt };
  p2.opts.axesOpts = { yfmt, xfmt: () => '' };   // the volume numbers of the lower plot are written along its bottom edge (in p2.draw): at the zero line they sat on the bars
  p1.draw = g => {
    if (!data) return;
    g.fn(V => signal9(key, V), { color: g.c.muted, width: 1.5, from: Math.max(0.05, g.x0), to: g.x1, n: 300 });
    g.vline(data.Vsp, { color: g.c.muted, width: 1.2 });
    if (isFinite(data.ep)) g.vline(data.ep, { color: g.c.green, width: 1.6 });
    data.pts.forEach(q => g.dot(q[0], q[1], { color: g.c.blue, r: 4 }));
  };
  p2.draw = g => {
    if (!data) return;
    const arr = mode === 1 ? data.d1 : data.d2, w = dV * 0.32, col = mode === 1 ? g.c.blue : g.c.red;
    arr.forEach(q => g.rect(q[0] - w, 0, 2 * w, q[1], { fill: col, alpha: 0.55, stroke: col, width: 1 }));
    g.vline(data.Vsp, { color: g.c.muted, width: 1.2 });
    if (isFinite(data.ep)) g.vline(data.ep, { color: g.c.green, width: 1.6 });
    const sx = Plot.niceStep(g.x1 - g.x0, g.W / (g.W < 520 ? 90 : 70));   // same tick step as the axis; none in the left 48 px, where the lowest y tick number sits
    for (let x = Math.ceil(g.x0 / sx) * sx; x <= g.x1 + 1e-9; x += sx) { const X = g.X(x); if (X >= 48 && X <= g.W - 14) g._label(Plot.fmt(x, 2), X, g.H - 4, 'center', 'bottom'); }
    const s = data.s, u = s.unit, b = data.best;
    if (!b) { out.html(['这组数据里找不到二阶导数由正变负的相邻两点。']); return; }
    const d = data.d2, f0 = v => v.toFixed(0);
    const err = data.ep - data.Vsp;
    out.html(['二阶导数在 ' + d[b.i][0].toFixed(2) + ' mL 处为 +' + f0(d[b.i][1]) + '，在 ' + d[b.i + 1][0].toFixed(2) + ' mL 处为 −' + f0(-d[b.i + 1][1]) + '（单位 ' + u + '·mL⁻²）。内插得终点 ',
      { tex: 'V_{\\mathrm{ep}}=' + d[b.i][0].toFixed(2) + '+' + dV.toFixed(2) + '\\times\\dfrac{' + f0(d[b.i][1]) + '}{' + f0(d[b.i][1]) + '+' + f0(-d[b.i + 1][1]) + '}=' + data.ep.toFixed(3) + '\\,\\mathrm{mL}' },
      '。真实计量点 ' + data.Vsp.toFixed(2) + ' mL，相差 ' + (err >= 0 ? '+' : '−') + Math.abs(err).toFixed(3) + ' mL（' + (Math.abs(err) / data.Vsp * 100).toFixed(2) + '%）。']);
  };
  build();
});

W('c9-drill-potentiometry', function (el, Plot) {
  const S = 59.2; // mV per decade at 25 °C, n = 1
  Plot.drill(el, () => {
    const kind = Plot.pick(['slope', 'ph', 'ph', 'add', 'add', 'curve']);
    if (kind === 'slope') {
      const ion = Plot.pick([['Ca^{2+}', 2], ['K^+', 1], ['F^-', 1], ['Cu^{2+}', 2], ['NO_3^-', 1]]), f = Plot.pick([2, 5, 10, 100, 1000]), n = ion[1], dE = S / n * Math.log10(f);
      return { q: ['25 °C 时，', { tex: '\\mathrm{' + ion[0] + '}' }, ' 选择性电极的响应符合能斯特方程。溶液中该离子的浓度增大到原来的 ' + f + ' 倍（活度系数不变），电极电势改变多少毫伏？填绝对值。'], ans: dE, tol: 0.02, unit: 'mV',
        sol: ['斜率 ', { tex: 'S=\\dfrac{59.2}{' + n + '}=' + (S / n).toFixed(1) + '\\,\\mathrm{mV}' }, '，', { tex: '\\Delta \\ph=S\\lg ' + f + '=' + dE.toFixed(1) + '\\,\\mathrm{mV}' }, '。', '\n', n === 2 ? '二价离子的斜率只有一价离子的一半，浓度测量的相对误差因此加倍。' : '阴离子电极电势降低，阳离子电极电势升高，大小相同。'] };
    }
    if (kind === 'ph') {
      const pHs = Plot.pick([4.00, 6.86, 9.18]), d = +(Math.random() * 4.6 - 2.3).toFixed(2), Es = +(0.15 + Math.random() * 0.2).toFixed(3), Ex = +(Es + 0.0592 * d).toFixed(3), pHx = pHs + (Ex - Es) / 0.0592;
      return { q: ['25 °C 时用玻璃电极（负极）和饱和甘汞电极（正极）组成电池。测 pH ' + pHs.toFixed(2) + ' 的标准缓冲溶液得 ', { tex: 'E_s=' + Es.toFixed(3) + '\\,\\mathrm V' }, '，测试液得 ', { tex: 'E_x=' + Ex.toFixed(3) + '\\,\\mathrm V' }, '。求试液的 pH。'], ans: pHx, abs: 0.02, unit: '',
        sol: [{ tex: '\\mathrm{pH}_x=\\mathrm{pH}_s+\\dfrac{E_x-E_s}{0.0592}=' + pHs.toFixed(2) + '+\\dfrac{' + Ex.toFixed(3) + '-' + Es.toFixed(3) + '}{0.0592}=' + pHx.toFixed(2) }, '。', '\n', '这种接法下电动势越大 pH 越高，可以拿这一点检查符号。'] };
    }
    if (kind === 'add') {
      const Vx = Plot.pick([25.00, 50.00, 100.0]), r = Plot.pick([0.005, 0.01, 0.01, 0.02]), Vs = +(Vx * r).toFixed(2), cx0 = Plot.pick([2.0, 3.5, 5.0, 8.0]) * Math.pow(10, Plot.pick([-5, -4]));
      const cs = +(cx0 * Plot.pick([0.8, 1.0, 1.5, 2.0]) / r).toPrecision(2), n = Plot.pick([1, 1, 2]), Sn = S / n;
      const c2 = (cx0 * Vx + cs * Vs) / (Vx + Vs), dE = +(Sn * Math.log10(c2 / cx0)).toFixed(1);
      const t = Math.pow(10, dE / Sn), cx = cs * Vs / (Vx + Vs) / (t - Vx / (Vx + Vs)), approx = cs * Vs / Vx / (t - 1);
      return { q: ['用' + (n === 2 ? '钙' : '氟') + '离子选择性电极测定试液中 ', { tex: '\\mathrm{' + (n === 2 ? 'Ca^{2+}' : 'F^-') + '}' }, ' 的浓度。取已加总离子强度调节缓冲剂的试液 ', { tex: Vx.toFixed(2) + '\\,\\mathrm{mL}' }, '，加入 ', { tex: Vs.toFixed(2) + '\\,\\mathrm{mL}\\ ' + Plot.sciTex(cs, 2) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, ' 标准溶液后电动势改变 ' + dE.toFixed(1) + ' mV，电极斜率按理论值 ' + Sn.toFixed(1) + ' mV。用考虑体积变化的精确式求试液浓度。'], ans: cx, tol: 0.02, unit: 'mol·L⁻¹',
        sol: [{ tex: '10^{\\Delta E/S}=10^{' + dE.toFixed(1) + '/' + Sn.toFixed(1) + '}=' + t.toFixed(3) }, '。', '\n', { tex: 'c_x=\\dfrac{c_sV_s/(V_x+V_s)}{10^{\\Delta E/S}-V_x/(V_x+V_s)}=\\dfrac{' + Plot.sciTex(cs * Vs / (Vx + Vs)) + '}{' + t.toFixed(3) + '-' + (Vx / (Vx + Vs)).toFixed(4) + '}=' + Plot.sciTex(cx) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。', '\n', '近似式给出 ', { tex: Plot.sciTex(approx) }, '，偏高 ' + ((approx / cx - 1) * 100).toFixed(1) + '%。'] };
    }
    // two-point calibration of a fluoride electrode (electrode potential falls as F⁻ rises)
    const Se = +(55 + Math.random() * 4).toFixed(1), E1 = Math.round(80 + Math.random() * 60), E2 = +(E1 - Se).toFixed(1), Ex = +(E1 - Se * (0.1 + Math.random() * 0.8)).toFixed(1);
    const cx = 1.0e-4 * Math.pow(10, (E1 - Ex) / Se);
    return { q: ['氟离子电极（作正极）与饱和甘汞电极组成电池，标准溶液和试液都加了同样的总离子强度调节缓冲剂。', { tex: '1.0\\times10^{-4}\\,\\mathrm{mol\\cdot L^{-1}}' }, ' 的 NaF 溶液测得 ' + E1 + ' mV，', { tex: '1.0\\times10^{-3}\\,\\mathrm{mol\\cdot L^{-1}}' }, ' 的测得 ' + E2.toFixed(1) + ' mV，试液测得 ' + Ex.toFixed(1) + ' mV。求试液中 F⁻ 的浓度。'], ans: cx, tol: 0.03, unit: 'mol·L⁻¹',
      sol: ['两个标准相差 10 倍，电动势降了 ' + Se.toFixed(1) + ' mV，实测斜率即为这个数。试液比第一个标准低 ' + (E1 - Ex).toFixed(1) + ' mV，', '\n', { tex: 'c_x=1.0\\times10^{-4}\\times10^{' + (E1 - Ex).toFixed(1) + '/' + Se.toFixed(1) + '}=' + Plot.sciTex(cx) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。', '\n', '用实测斜率而不用理论值 59.2 mV，电极斜率偏低带来的误差就一并校正了。'] };
  });
});
