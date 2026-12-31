W('c12-rf', function (el, Plot) {
  const B = 10.0;   // solvent front distance on the strip, cm
  let lg1 = -0.2, lg2 = 0.4, ratio = 0.5;
  const p = Plot.make(el, { x: [-3.3, 5.0], y: [-0.2, 1.14], height: 330, axes: false, grid: false });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  const fmtLg = v => v.toFixed(2).replace('-', '−');
  ctl.slider({ label: '组分 1（红）的 lg K', min: -1.5, max: 1.5, step: 0.05, value: lg1, fmt: fmtLg }, v => { lg1 = v; p.redraw(); });
  ctl.slider({ label: '组分 2（蓝）的 lg K', min: -1.5, max: 1.5, step: 0.05, value: lg2, fmt: fmtLg }, v => { lg2 = v; p.redraw(); });
  ctl.slider({ label: '体积比 Vs / Vm', min: 0.1, max: 2, step: 0.05, value: ratio, fmt: v => v.toFixed(2) }, v => { ratio = v; p.redraw(); });
  const tx = { size: 12 };
  p.draw = g => {
    const Rf = lg => 1 / (1 + Math.pow(10, lg) * ratio);
    const lab = (x, y, s, op) => g.text(x, y, s, Object.assign({ color: g.c.muted }, tx, op));
    // left: R_f against lg K
    for (let x = -2; x <= 2; x++) { g.line(x, 0, x, 1, { color: g.c.grid, width: 1 }); lab(x, 0, String(x).replace('-', '−'), { dy: 13, align: 'center' }); }
    for (let y = 0; y <= 1.0001; y += 0.25) { g.line(-2, y, 2, y, { color: g.c.grid, width: 1 }); lab(-2, y, y.toFixed(2), { dx: -5, align: 'right', dy: 0 }); }
    g.line(-2, 0, 2, 0, { color: g.c.muted, width: 1.5 }); g.line(-2, 0, -2, 1.05, { color: g.c.muted, width: 1.5 });
    lab(2, 0, 'lg K', { dy: 28, align: 'right' });
    lab(-2, 1.05, '比移值 Rf', { dx: 4, dy: -6 });
    g.fn(Rf, { color: g.c.ink, width: 2.2, from: -2, to: 2 });
    const r1 = Rf(lg1), r2 = Rf(lg2);
    // right: the paper strip, same vertical scale (origin at 0, front at 1)
    const X0 = 2.75, X1 = 4.05, XC = 3.4;
    g.rect(X0, -0.08, X1 - X0, 1.17, { fill: g.c.grid, alpha: 0.35, stroke: g.c.muted, width: 1.2 });
    g.line(X0, 0, X1, 0, { color: g.c.muted, width: 1.4, dash: true });
    g.line(X0, 1, X1, 1, { color: g.c.green, width: 1.6, dash: true });
    lab(X1, 0, '原点', { dx: 5, dy: 0 });
    g.text(X1, 1, '前沿', Object.assign({ color: g.c.green, dx: 5, dy: 0 }, tx));
    [[lg1, r1, g.c.red, -0.25], [lg2, r2, g.c.blue, 0.25]].forEach(([lg, r, c, off]) => {
      g.line(lg, r, XC + off, r, { color: c, width: 1.2, dash: [3, 4], alpha: 0.7 });
      const pts = []; for (let i = 0; i < 40; i++) { const t = i / 40 * 2 * Math.PI; pts.push([XC + off + 13 * g.px * Math.cos(t), r + 8 * g.py * Math.sin(t)]); }
      g.poly(pts, { fill: c, alpha: 0.55, stroke: c, width: 1.2 });
      if (lg >= -2 && lg <= 2) g.dot(lg, r, { color: c, r: 5.5 });
    });
    const d = Math.abs(r1 - r2) * B, k1 = Math.pow(10, lg1) * ratio, k2 = Math.pow(10, lg2) * ratio;
    out.html(['组分 1：', { tex: 'k=K\\,V_s/V_m=' + k1.toPrecision(3) }, '，', { tex: 'R_{\\mathrm f}=' + r1.toFixed(2) }, '，斑点离原点 ' + (r1 * B).toFixed(1) + ' cm。',
      '\n', '组分 2：', { tex: 'k=' + k2.toPrecision(3) }, '，', { tex: 'R_{\\mathrm f}=' + r2.toFixed(2) }, '，斑点离原点 ' + (r2 * B).toFixed(1) + ' cm。',
      '\n', '两个分配系数之比 ' + (rK => rK >= 100 ? rK.toFixed(0) : rK.toPrecision(3))(Math.pow(10, Math.abs(lg2 - lg1))) + '，斑点中心相距 ' + d.toFixed(1) + ' cm' + (d < 1 ? '，斑点本身有大小，可能连成一片。' : '。')]);
  };
  p.redraw();
});

W('c12-drill-rf', function (el, Plot) {
  const T = Plot.sciTex;
  Plot.drill(el, () => {
    const kind = Plot.pick(['rf', 'pos', 'rfK', 'ratio', 'recovery', 'sep']);
    if (kind === 'rf') {
      const b = Plot.pick([8.0, 10.0, 12.0, 15.0]), a = +(b * Plot.pick([0.18, 0.25, 0.32, 0.45, 0.56, 0.63, 0.72, 0.85])).toFixed(1);
      return {
        q: ['纸层析展开后，溶剂前沿离原点 ', { tex: b.toFixed(1) + '\\,\\mathrm{cm}' }, '，某斑点中心离原点 ', { tex: a.toFixed(1) + '\\,\\mathrm{cm}' }, '。它的比移值是多少？'],
        ans: a / b, abs: 0.01, unit: '',
        sol: [{ tex: 'R_{\\mathrm f}=a/b=' + a.toFixed(1) + '/' + b.toFixed(1) + '=' + (a / b).toFixed(2) }, '。']
      };
    }
    if (kind === 'pos') {
      const rf = Plot.pick([0.22, 0.35, 0.41, 0.58, 0.66, 0.74]), b = Plot.pick([10.0, 12.0, 14.0, 16.0]);
      return {
        q: ['某组分在一定条件下的 ', { tex: 'R_{\\mathrm f}=' + rf.toFixed(2) }, '。在同样条件下展开到溶剂前沿离原点 ', { tex: b.toFixed(1) + '\\,\\mathrm{cm}' }, '，它的斑点中心离原点多远？'],
        ans: rf * b, tol: 0.02, unit: 'cm',
        sol: [{ tex: 'a=R_{\\mathrm f}\\,b=' + rf.toFixed(2) + '\\times' + b.toFixed(1) + '=' + (rf * b).toFixed(2) + '\\,\\mathrm{cm}' }, '。']
      };
    }
    if (kind === 'rfK') {
      const K = Plot.pick([0.5, 0.8, 1.2, 2.0, 3.0, 5.0]), r = Plot.pick([0.2, 0.3, 0.5, 0.6]), rf = 1 / (1 + K * r);
      return {
        q: ['某组分在纸层析中的分配系数（固定相浓度与流动相浓度之比）', { tex: 'K=' + K }, '，固定相与流动相的体积比 ', { tex: 'V_s/V_m=' + r }, '。求它的比移值。'],
        ans: rf, abs: 0.01, unit: '',
        sol: [{ tex: 'R_{\\mathrm f}=\\dfrac{1}{1+K\\,V_s/V_m}=\\dfrac{1}{1+' + K + '\\times' + r + '}=' + rf.toFixed(2) }, '。']
      };
    }
    if (kind === 'ratio') {
      let r1, r2;
      do { r1 = Plot.pick([0.20, 0.25, 0.30, 0.38, 0.45]); r2 = Plot.pick([0.50, 0.55, 0.62, 0.70, 0.80]); } while (r2 - r1 < 0.1);
      const ratio = (1 / r1 - 1) / (1 / r2 - 1);
      return {
        q: ['同一张滤纸上，组分 A 的 ', { tex: 'R_{\\mathrm f}=' + r1.toFixed(2) }, '，组分 B 的 ', { tex: 'R_{\\mathrm f}=' + r2.toFixed(2) }, '。A 与 B 的分配系数之比 ', { tex: 'K_{\\mathrm A}/K_{\\mathrm B}' }, ' 是多少？'],
        ans: ratio, tol: 0.02, unit: '',
        sol: ['每个组分都有 ', { tex: '1/R_{\\mathrm f}-1=K\\,V_s/V_m' }, '，相除消去体积比：', '\n', { tex: '\\dfrac{K_{\\mathrm A}}{K_{\\mathrm B}}=\\dfrac{1/' + r1.toFixed(2) + '-1}{1/' + r2.toFixed(2) + '-1}=\\dfrac{' + (1 / r1 - 1).toFixed(3) + '}{' + (1 / r2 - 1).toFixed(3) + '}=' + ratio.toFixed(2) }, '。']
      };
    }
    if (kind === 'recovery') {
      const m0 = Plot.pick([20.00, 25.00, 50.00]), loss = Plot.pick([0.004, 0.012, 0.025, 0.06, 0.08]), m = +(m0 * (1 - loss)).toFixed(2);
      return {
        q: ['试样中含被测组分 ', { tex: m0.toFixed(2) + '\\,\\mathrm{mg}' }, '，经分离后测得 ', { tex: m.toFixed(2) + '\\,\\mathrm{mg}' }, '。回收率是百分之几？'],
        ans: 100 * m / m0, abs: 0.1, unit: '%',
        sol: [{ tex: 'R=\\dfrac{' + m.toFixed(2) + '}{' + m0.toFixed(2) + '}\\times100\\%=' + (100 * m / m0).toFixed(2) + '\\%' }, '。只考虑分离的损失，测定结果的相对误差是 ' + (100 * m / m0 - 100).toFixed(2).replace('-', '−') + '%。']
      };
    }
    const mA0 = Plot.pick([10.0, 20.0, 40.0]), mB0 = Plot.pick([10.0, 20.0, 200.0]);
    const mA = +(mA0 * Plot.pick([0.990, 0.995, 0.998])).toPrecision(4), mB = +(mB0 * Plot.pick([2e-3, 5e-3, 1e-2, 2e-2])).toPrecision(2);
    const RA = mA / mA0, RB = mB / mB0, S = RB / RA;
    return {
      q: ['试样含被测组分 A ', { tex: mA0.toFixed(1) + '\\,\\mathrm{mg}' }, '、干扰组分 B ', { tex: mB0.toFixed(1) + '\\,\\mathrm{mg}' }, '。分离后 A 的部分中测得 A ', { tex: mA + '\\,\\mathrm{mg}' }, '，混有 B ', { tex: mB + '\\,\\mathrm{mg}' }, '。求分离因数 ', { tex: 'S_{\\mathrm{B/A}}' }, '。'],
      ans: S, tol: 0.02, unit: '',
      sol: [{ tex: 'R_{\\mathrm A}=' + mA + '/' + mA0.toFixed(1) + '=' + RA.toFixed(4) }, '，', { tex: 'R_{\\mathrm B}=' + mB + '/' + mB0.toFixed(1) + '=' + T(RB, 3) }, '，', '\n', { tex: 'S_{\\mathrm{B/A}}=R_{\\mathrm B}/R_{\\mathrm A}=' + T(S, 3) }, '。']
    };
  });
});
