W('c4-normal-area', function (el, Plot) {
  let u = 1.96;
  const phi = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  // Abramowitz–Stegun 7.1.26, error below 1.5e-7
  const erf = x => { const t = 1 / (1 + 0.3275911 * x); return 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); };
  const p = Plot.make(el, { x: [-4.2, 4.2], y: [-0.085, 0.45], height: 300, axes: false, grid: false });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  const sU = ctl.slider({ label: 'u', min: 0.2, max: 3.5, step: 0.01, value: u, fmt: v => '±' + v.toFixed(2) + 'σ' }, v => { u = v; p.redraw(); });
  [[1, '±1σ'], [1.96, '±1.96σ'], [2, '±2σ'], [2.58, '±2.58σ'], [3, '±3σ']].forEach(a => ctl.button(a[1], () => { u = a[0]; sU.set(u); p.redraw(); }));
  p.draw = g => {
    const P = erf(u / Math.SQRT2), tail = (1 - P) / 2 * 100;
    g.fillBetween(phi, 0, -u, u, { fill: g.c.orange, alpha: 0.38 });
    g.fn(phi, { color: g.c.accent, width: 2.5, from: -4.2, to: 4.2 });
    g.line(-4.2, 0, 4.2, 0, { color: g.c.muted, width: 1.3 });
    for (let k = -4; k <= 4; k++) {
      g.line(k, 0, k, 0.008, { color: g.c.muted, width: 1.3 });
      if (p.W < 520 && Math.abs(k) === 4) continue;
      g.text(k, 0, k === 0 ? 'μ' : (k > 0 ? '+' : '−') + Math.abs(k) + 'σ', { dy: 13, align: 'center', color: g.c.muted, size: 12 });
    }
    g.line(-u, 0, -u, phi(u), { color: g.c.orange, width: 2 });
    g.line(u, 0, u, phi(u), { color: g.c.orange, width: 2 });
    const pin = (P * 100).toFixed(P >= 0.9995 ? 2 : 1) + '%';
    // band narrower than the number: the two orange edges would cut through it, so lift it above the peak
    if (u / g.px < 38) g.text(0, phi(0), pin, { dy: -14, align: 'center', size: 21, bold: true });
    else g.text(0, 0.15, pin, { align: 'center', size: 21, bold: true });
    const tl = tail >= 1 ? tail.toFixed(1) : tail.toFixed(2);
    g.text(-4.1, 0.24, '左边尾巴 ' + tl + '%', { align: 'left', color: g.c.muted, size: 12.5 });
    g.text(4.1, 0.24, '右边尾巴 ' + tl + '%', { align: 'right', color: g.c.muted, size: 12.5 });
    const every = 1 / (1 - P);
    out.text('测定值落在 μ ± ' + u.toFixed(2) + 'σ 以内的概率是 ' + pin + '，落在外面的概率是 ' + ((1 - P) * 100).toFixed(P > 0.99 ? 2 : 1) + '%，' + (every < 1.5 ? '也就是多数测定都在外面。' : '平均每 ' + Math.round(every) + ' 次测定出现 1 次。'));
  };
});

W('c4-ci-coverage', function (el, Plot) {
  // two-sided t values for f = 1 … 19
  const T = {
    90: [6.314, 2.920, 2.353, 2.132, 2.015, 1.943, 1.895, 1.860, 1.833, 1.812, 1.796, 1.782, 1.771, 1.761, 1.753, 1.746, 1.740, 1.734, 1.729],
    95: [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131, 2.120, 2.110, 2.101, 2.093],
    99: [63.657, 9.925, 5.841, 4.604, 4.032, 3.707, 3.499, 3.355, 3.250, 3.169, 3.106, 3.055, 3.012, 2.977, 2.947, 2.921, 2.898, 2.878, 2.861]
  }, U = { 90: 1.645, 95: 1.960, 99: 2.576 };
  let n = 5, P = 95, useU = false, sets = [], tot = 0, hit = 0;
  const gauss = () => { let a = 0; while (a === 0) a = Math.random(); return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * Math.random()); };
  const crit = () => useU ? U[P] : T[P][n - 2];
  const one = () => { let s1 = 0, s2 = 0; for (let i = 0; i < n; i++) { const v = gauss(); s1 += v; s2 += v * v; } const m = s1 / n, s = Math.sqrt(Math.max(s2 - n * m * m, 0) / (n - 1)), h = crit() * s / Math.sqrt(n); return { m, h, ok: Math.abs(m) <= h }; };
  const add = k => { for (let i = 0; i < k; i++) { const r = one(); tot++; if (r.ok) hit++; sets.push(r); } sets = sets.slice(-30); };
  const reset = () => { sets = []; tot = 0; hit = 0; add(30); };
  const p = Plot.make(el, { x: [-2.6, 31], y: [-4.4, 4.4], height: 300, axes: false, grid: false });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  ctl.slider({ label: '每组测定次数 n', min: 3, max: 20, step: 1, value: n, fmt: v => v + ' 次' }, v => { n = Math.round(v); reset(); p.redraw(); });
  ctl.select({ label: '置信度', options: [[90, '90%'], [95, '95%'], [99, '99%']], value: P }, v => { P = +v; reset(); p.redraw(); });
  ctl.select({ label: '区间算法', options: [['t', '平均值 ± t·s/√n'], ['u', '用 1.96 这类正态值代替 t']], value: 't' }, v => { useU = v === 'u'; reset(); p.redraw(); });
  ctl.button('再抽 30 组', () => { add(30); p.redraw(); });
  ctl.button('连抽 1000 组', () => { add(1000); p.redraw(); });
  p.draw = g => {
    [-4, -2, 2, 4].forEach(y => g.line(0, y, 31, y, { color: g.c.grid, width: 1 }));
    const narrow = p.W < 520;
    [[-4, '−4σ'], [-2, '−2σ'], [0, 'μ'], [2, '+2σ'], [4, '+4σ']].forEach(a => g.text(narrow ? -2.6 : 0, a[0], (narrow || a[0] === 0 ? '' : 'μ') + a[1], { dx: narrow ? 1 : -6, align: narrow ? 'left' : 'right', color: a[0] === 0 ? g.c.green : g.c.muted, size: 12 }));
    g.line(0, 0, 31, 0, { color: g.c.green, width: 2 });
    let miss = 0;
    sets.forEach((r, i) => {
      const c = r.ok ? g.c.blue : g.c.red; if (!r.ok) miss++;
      // intervals wider than the frame (small n) stop short of the edge and end in an arrowhead
      const lo = Math.max(r.m - r.h, -4.25), hi = Math.min(r.m + r.h, 4.25), w = r.ok ? 2 : 3;
      g.line(i + 1, lo, i + 1, hi, { color: c, width: w });
      if (hi < r.m + r.h) g.arrow(i + 1, hi - 0.3, i + 1, hi + 0.12, { color: c, width: w, head: 6 });
      if (lo > r.m - r.h) g.arrow(i + 1, lo + 0.3, i + 1, lo - 0.12, { color: c, width: w, head: 6 });
      g.dot(i + 1, r.m, { color: c, r: 3 });
    });
    out.text('眼前这 30 组里有 ' + miss + ' 组的区间没盖住 μ。累计抽了 ' + tot + ' 组，盖住 μ 的占 ' + (hit / tot * 100).toFixed(1) + '%，所选的置信度是 ' + P + '%。' + (useU ? '这里把 s 当成了 σ，n 小的时候区间偏窄，覆盖比例达不到置信度。' : '此时 t = ' + crit().toFixed(2) + '。'));
  };
  reset();
});

W('c4-drill-ci', function (el, Plot) {
  const T95 = { 3: 3.18, 4: 2.78, 5: 2.57, 6: 2.45, 8: 2.31 }, Q90 = { 4: 0.76, 5: 0.64, 6: 0.56 };
  Plot.drill(el, () => {
    const kind = Plot.pick(['ci', 'q', 't']);
    if (kind === 'q') {
      const n = Plot.pick([4, 5, 6]), base = Math.round((20 + Math.random() * 30) * 100), w = 3 + Math.floor(Math.random() * 6), hi = Math.random() < 0.5;
      const xs = [0, w]; while (xs.length < n - 1) xs.push(Math.floor(Math.random() * (w + 1)));
      xs.sort((a, b) => a - b);
      // the far end must not look like the outlier: make the suspect's gap clearly the larger one
      const other = hi ? xs[1] - xs[0] : xs[n - 2] - xs[n - 3], gap = Math.max(3, other + 2) + Math.floor(Math.random() * 11);
      xs.push(hi ? w + gap : -gap); xs.sort((a, b) => a - b);
      const v = xs.map(k => (base + k) / 100), Q = gap / (w + gap), sus = hi ? v[n - 1] : v[0], nb = hi ? v[n - 2] : v[1];
      const shown = v.slice().sort(() => Math.random() - 0.5);
      return { q: [n + ' 次平行测定的结果（%）是 ' + shown.map(k => k.toFixed(2)).join('、') + '。对离群的那个值做 Q 检验，求 Q 的计算值。'], ans: Q, tol: 0.03, unit: '',
        sol: ['排序：' + v.map(k => k.toFixed(2)).join('、') + '。可疑值是 ' + sus.toFixed(2) + '，相邻值是 ' + nb.toFixed(2) + '。', '\n', { tex: 'Q=\\dfrac{|' + sus.toFixed(2) + '-' + nb.toFixed(2) + '|}{' + v[n - 1].toFixed(2) + '-' + v[0].toFixed(2) + '}=' + Q.toFixed(2) }, '。', '\n', { tex: 'Q_{0.90}(' + n + ')=' + Q90[n] }, '，' + (Math.round(Q * 100) / 100 > Q90[n] ? '计算值大于表值，舍去。' : '计算值不大于表值，保留。')] };
    }
    const n = Plot.pick([4, 5, 6, 7, 9]), f = n - 1, t = T95[f], s = Plot.pick([0.03, 0.04, 0.05, 0.06, 0.08, 0.10, 0.12]), xb = Math.round((15 + Math.random() * 50) * 100) / 100;
    if (kind === 'ci') {
      const h = t * s / Math.sqrt(n);
      return { q: [n + ' 次平行测定的平均值是 ', { tex: xb.toFixed(2) + '\\%' }, '，标准偏差 ', { tex: 's=' + s.toFixed(2) + '\\%' }, '。已知 ', { tex: 't_{0.95,' + f + '}=' + t }, '。置信度 95% 时，置信区间写成“平均值 ± 多少”，求这个“多少”。'], ans: h, tol: 0.03, unit: '%',
        sol: [{ tex: 't\\,\\dfrac{s}{\\sqrt n}=' + t + '\\times\\dfrac{' + s.toFixed(2) + '}{\\sqrt{' + n + '}}=' + h.toFixed(3) }, '，所以 ', { tex: '\\mu=(' + xb.toFixed(2) + '\\pm' + h.toFixed(2) + ')\\%' }, '。自由度是 n − 1 = ' + f + '。'] };
    }
    const d = Plot.pick([-1, 1]) * Plot.pick([0.03, 0.05, 0.07, 0.09, 0.12, 0.15, 0.2]), mu0 = xb - d, tc = Math.abs(d) * Math.sqrt(n) / s;
    return { q: ['用某方法测定标准试样 ' + n + ' 次，平均值 ', { tex: xb.toFixed(2) + '\\%' }, '，标准偏差 ', { tex: s.toFixed(2) + '\\%' }, '。标准值是 ', { tex: mu0.toFixed(2) + '\\%' }, '。求 t 的计算值。'], ans: tc, tol: 0.03, unit: '',
      sol: [{ tex: 't=\\dfrac{|' + xb.toFixed(2) + '-' + mu0.toFixed(2) + '|}{' + s.toFixed(2) + '}\\sqrt{' + n + '}=' + tc.toFixed(2) }, '。', '\n', { tex: 't_{0.95,' + f + '}=' + t }, '，' + (Math.round(tc * 100) / 100 > t ? '计算值大于表值，有显著性差异，这个方法存在系统误差。' : '计算值不大于表值，没有显著性差异。')] };
  });
});
