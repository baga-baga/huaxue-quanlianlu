W('omega-count', function (el, Plot) {
  const p = Plot.make(el, { x: [-0.11, 1.11], y: [-0.21, 1.2], height: 330, xlabel: '', ylabel: '', xstep: 0.25, ystep: 10 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  let N = 4;
  ctl.slider({ label: '分子总数 N', min: 2, max: 400, step: 2, value: 4, fmt: v => v + ' 个' }, v => { N = Math.max(2, 2 * Math.round(v / 2)); p.redraw(); });
  p.draw = g => {
    // ln C(N,n)
    const lc = [0]; for (let n = 1; n <= N; n++) lc[n] = lc[n - 1] + Math.log(N - n + 1) - Math.log(n);
    const mx = lc[Math.floor(N / 2)];
    const w = Math.min(0.9 / N, 0.12);
    let near = 0, tot = N * Math.LN2;
    for (let n = 0; n <= N; n++) {
      const h = Math.exp(lc[n] - mx), x = n / N;
      if (h > 1e-4) g.rect(x - w / 2, 0, w, h, { fill: g.c.accent, alpha: 0.55, stroke: N <= 60 ? g.c.accent : null, width: 1 });
      if (Math.abs(x - 0.5) <= 0.05 + 1e-9) near += Math.exp(lc[n] - tot);
    }
    g.text(0.5, 1.07, '左右各一半：排法最多', { align: 'center', color: g.c.ink });
    g.text(0.5, -0.155, '横轴：左半边的分子占总数的比例', { align: 'center', color: g.c.muted });
    const edge = Math.max(Math.exp(-mx), 0.1) + 0.07;
    if (p.W < 520) {   // narrow screen: two lines, so the labels stay clear of the neighbouring bars
      g.text(-0.09, edge, '全在右边', { align: 'left', color: g.c.muted, dy: -17 }); g.text(-0.09, edge, '1 种', { align: 'left', color: g.c.muted });
      g.text(1.09, edge, '全在左边', { align: 'right', color: g.c.muted, dy: -17 }); g.text(1.09, edge, '1 种', { align: 'right', color: g.c.muted });
    } else {
      g.text(-0.09, edge, '全在右边：1 种', { align: 'left', color: g.c.muted });
      g.text(1.09, edge, '全在左边：1 种', { align: 'right', color: g.c.muted });
    }
    const all = N * Math.LN10 > 0 ? (N * Math.log10(2)) : 0;
    const totalStr = N <= 40 ? String(Math.round(Math.pow(2, N))) : '约 10 的 ' + all.toFixed(0) + ' 次方';
    out.html(['总排法 ', { tex: '2^{' + N + '}' }, ' = ' + totalStr + ' 种。左边占 45%～55% 的排法占全部的 ' + (near * 100).toFixed(near > 0.9995 ? 2 : 1) + '%（N 小时柱子只有几根，这个数会来回跳，看总的趋势）。分子越多，“差不多对半分”就越是唯一看得到的结果。']);
  };
});

W('dg-line', function (el, Plot) {
  const p = Plot.make(el, { x: [-290, 2060], y: [-660, 660], height: 340, xlabel: 'T / K', ylabel: 'ΔG / (kJ·mol⁻¹)', xstep: 500, ystep: 200 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  let dH = 178, dS = 161;
  const sH = ctl.slider({ label: 'ΔH', min: -300, max: 300, step: 1, value: dH, fmt: v => v + ' kJ·mol⁻¹' }, v => { dH = v; p.redraw(); });
  const sS = ctl.slider({ label: 'ΔS', min: -300, max: 300, step: 1, value: dS, fmt: v => v + ' J·mol⁻¹·K⁻¹' }, v => { dS = v; p.redraw(); });
  const set = (h, s) => { dH = h; dS = s; sH.set(h); sS.set(s); p.redraw(); };
  ctl.button('碳酸钙分解 (+,+)', () => set(178, 161));
  ctl.button('氨和氯化氢化合 (−,−)', () => set(-176, -285));
  ctl.button('N₂O 分解 (−,+)', () => set(-164, 149));
  ctl.button('氧气变臭氧 (+,−)', () => set(285, -138));
  p.draw = g => {
    const f = T => dH - T * dS / 1000;
    g.fillBetween(T => Math.min(f(T), 0), 0, 0, 2000, { fill: g.c.green, alpha: 0.22 });
    g.fillBetween(T => Math.max(f(T), 0), 0, 0, 2000, { fill: g.c.red, alpha: 0.13 });
    g.fn(f, { color: g.c.accent, width: 3, from: 0, to: 2000 });
    const Tt = dS !== 0 ? dH * 1000 / dS : NaN;
    const hasT = dH !== 0 && Tt > 0 && Tt < 2000, xT = hasT ? p.toPx(Tt, 0)[0] : 0, x0 = p.toPx(0, 0)[0];
    // the intercept label is dropped when the turning point sits so close to the axis that its own label would land on it
    g.dot(0, dH, { color: g.c.accent, label: hasT && xT - x0 < 100 ? '' : '截距 = ΔH', dx: 10, dy: dS > 0 ? -12 : 16 });
    let msg;
    if (dH < 0 && dS > 0) msg = '放热又熵增：直线全程在零线以下，任何温度都自发。';
    else if (dH > 0 && dS < 0) msg = '吸热又熵减：直线全程在零线以上，任何温度都不自发。';
    else if (dH === 0 && dS === 0) msg = 'ΔH 和 ΔS 都是零，ΔG 恒为零。';
    else if (dS === 0) msg = dH < 0 ? 'ΔS = 0：ΔG = ΔH < 0，任何温度都自发。' : 'ΔS = 0：ΔG = ΔH > 0，任何温度都不自发。';
    else if (dH === 0) msg = dS > 0 ? 'ΔH = 0、熵增：任何温度都自发。' : 'ΔH = 0、熵减：任何温度都不自发。';
    else {
      if (hasT) {
        // dashed guide, broken where the tick numbers sit under the axis
        const perPx = (p.y[1] - p.y[0]) / p.H;
        g.line(Tt, 0, Tt, p.y[1], { color: g.c.muted, width: 1.4, dash: true });
        g.line(Tt, -22 * perPx, Tt, p.y[0], { color: g.c.muted, width: 1.4, dash: true });
        // label on the side that has room; above the axis where the line runs below it, otherwise under the tick numbers
        const right = xT + 112 < p.W - 46, lineAbove = (right ? -dS : dS) > 0;
        g.dot(Tt, 0, { color: g.c.ink, label: 'T转 ≈ ' + Tt.toFixed(0) + ' K', dx: right ? 8 : -8, align: right ? 'left' : 'right', dy: lineAbove ? 31 : -14 });
      }
      msg = dH > 0 ? '吸热、熵增：温度高于 ' + Tt.toFixed(0) + ' K 才自发。温度越高，−TΔS 这一项越占上风。' : '放热、熵减：温度低于 ' + Tt.toFixed(0) + ' K 才自发。温度一高，熵减这笔账就盖过了放热。';
    }
    out.html(['斜率 = −ΔS，截距 = ΔH。绿色区域 ΔG < 0。', msg]);
  };
});

W('drill-dg', function (el, Plot) {
  const R = (a, b, step) => Math.round((a + Math.random() * (b - a)) / step) * step;
  Plot.drill(el, () => {
    const askT = Math.random() < 0.5;
    if (askT) {                                   // transition temperature: ΔH and ΔS of the same sign
      const sg = Plot.pick([1, -1]);
      const dH = sg * R(40, 220, 1), dS = sg * R(80, 260, 1), Tc = dH * 1000 / dS;
      return {
        q: ['某反应的 ', { tex: '\\Delta_{\\mathrm r}H_{\\mathrm m}^{\\ominus}=' + dH + '\\,\\mathrm{kJ\\cdot mol^{-1}}' }, '，', { tex: '\\Delta_{\\mathrm r}S_{\\mathrm m}^{\\ominus}=' + dS + '\\,\\mathrm{J\\cdot mol^{-1}\\cdot K^{-1}}' }, '，都当作不随温度变化。标准状态下它的转变温度是多少？'],
        ans: Tc, tol: 0.02, unit: 'K',
        sol: ['转变温度是 ', { tex: '\\Delta_{\\mathrm r}G_{\\mathrm m}^{\\ominus}=0' }, ' 的温度：', { tex: 'T=\\dfrac{\\Delta H}{\\Delta S}=\\dfrac{' + dH + '\\times10^{3}}{' + dS + '}=' + Tc.toFixed(0) + '\\,\\mathrm K' }, '。', '\n', (sg > 0 ? '吸热、熵增：高于这个温度才自发。' : '放热、熵减：低于这个温度才自发。'), '千焦要先乘 1000 化成焦，这一步最容易漏。']
      };
    }
    const dH = Plot.pick([1, -1]) * R(20, 200, 0.1), dS = Plot.pick([1, -1]) * R(30, 250, 0.1), T = Plot.pick([298.15, 350, 400, 500, 700, 1000]);
    const dG = dH - T * dS / 1000;
    return {
      q: ['某反应的 ', { tex: '\\Delta_{\\mathrm r}H_{\\mathrm m}^{\\ominus}=' + dH.toFixed(1) + '\\,\\mathrm{kJ\\cdot mol^{-1}}' }, '，', { tex: '\\Delta_{\\mathrm r}S_{\\mathrm m}^{\\ominus}=' + dS.toFixed(1) + '\\,\\mathrm{J\\cdot mol^{-1}\\cdot K^{-1}}' }, '。估算 ', { tex: T + '\\,\\mathrm K' }, ' 时的 ', { tex: '\\Delta_{\\mathrm r}G_{\\mathrm m}^{\\ominus}' }, '。'],
      ans: dG, abs: Math.max(0.02 * Math.abs(dG), 0.5), unit: 'kJ·mol⁻¹',
      sol: [{ tex: '\\Delta_{\\mathrm r}G_{\\mathrm m}^{\\ominus}=\\Delta H-T\\Delta S=' + dH.toFixed(1) + '-' + T + '\\times(' + dS.toFixed(1) + ')\\times10^{-3}=' + dG.toFixed(1) + '\\,\\mathrm{kJ\\cdot mol^{-1}}' }, '。', '\n', dG < 0 ? '结果为负，标准状态下这个温度时正向自发。' : '结果为正，标准状态下这个温度时正向不自发。']
    };
  });
});
