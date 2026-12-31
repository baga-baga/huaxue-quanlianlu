W('c4-accuracy-precision', function (el, Plot) {
  let bias = -0.3, sig = 0.05, n = 5, z = [], jit = [];
  const gauss = () => { let u = 0; while (u === 0) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); };
  const resample = () => { z = []; jit = []; for (let i = 0; i < 30; i++) { z.push(gauss()); jit.push(Math.random()); } };
  resample();
  const p = Plot.make(el, { x: [-1.3, 1.3], y: [-0.36, 1.12], height: 240, axes: false, grid: false });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  const sB = ctl.slider({ label: '系统误差', min: -0.6, max: 0.6, step: 0.02, value: bias, fmt: v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) }, v => { bias = v; p.redraw(); });
  const sS = ctl.slider({ label: '随机误差 σ', min: 0.01, max: 0.25, step: 0.01, value: sig, fmt: v => v.toFixed(2) }, v => { sig = v; p.redraw(); });
  ctl.slider({ label: '平行次数 n', min: 3, max: 30, step: 1, value: n, fmt: v => v + ' 次' }, v => { n = Math.round(v); p.redraw(); });
  ctl.button('再测一组', () => { resample(); p.redraw(); });
  const preset = (b, s) => () => { bias = b; sig = s; sB.set(b); sS.set(s); p.redraw(); };
  ctl.button('又准又精', preset(0, 0.04));
  ctl.button('精密但不准', preset(-0.3, 0.05));
  ctl.button('不精密', preset(0, 0.22));
  p.draw = g => {
    const xs = z.slice(0, n).map(v => bias + sig * v);
    const mean = xs.reduce((a, b) => a + b, 0) / n;
    const s = Math.sqrt(xs.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (n - 1));
    // axis
    g.line(-1.3, 0, 1.3, 0, { color: g.c.muted, width: 1.3 });
    const step = p.W < 520 ? 0.4 : 0.2;
    for (let k = -3; k <= 3; k++) {
      const x = k * 0.4; for (const t of (step < 0.3 ? [x, x + 0.2] : [x])) {
        if (Math.abs(t) > 1.25) continue;
        g.line(t, 0, t, 0.03, { color: g.c.muted, width: 1.3 });
        if (p.W < 520 && Math.abs(t) > 1.0) continue;
        g.text(t, 0, (t > 1e-9 ? '+' : t < -1e-9 ? '−' : '') + Math.abs(t).toFixed(1), { dy: 13, align: 'center', color: g.c.muted, size: 12 });
      }
    }
    g.text(1.3, 0, '测定值 − 真值', { dx: -4, dy: 32, align: 'right', color: g.c.muted, size: 12 });
    // mean ± s band and lines
    g.rect(mean - s, 0.04, 2 * s, 0.86, { fill: g.c.red, alpha: 0.12 });
    g.line(0, 0, 0, 1.0, { color: g.c.green, width: 2.5 });
    g.line(mean, 0, mean, 0.9, { color: g.c.red, width: 2 });
    const close = Math.abs(mean) < 0.16;
    g.text(0, 1.0, '真值', { dy: -9, align: close ? (mean >= 0 ? 'right' : 'left') : 'center', dx: close ? (mean >= 0 ? -3 : 3) : 0, color: g.c.green });
    g.text(mean, 0.9, '平均值', { dy: -9, align: close ? (mean >= 0 ? 'left' : 'right') : 'center', dx: close ? (mean >= 0 ? 3 : -3) : 0, color: g.c.red });
    xs.forEach((x, i) => g.dot(x, 0.14 + 0.62 * jit[i], { color: g.c.blue, r: 4.5 }));
    const prec = s <= 0.08, acc = Math.abs(mean) <= 0.08, sys = Math.abs(bias) >= 0.05;
    const verdict = prec && acc ? '精密度高，准确度也高。'
      : prec ? (sys ? '精密度高，但平均值偏离真值，说明有系统误差。' : '精密度高，平均值略偏。这里系统误差接近零，偏离来自没有抵消干净的随机误差，再测一组会变。')
      : acc ? '平均值离真值不远，但数据很分散，这个平均值换一组测定就会变，靠不住。'
      : sys ? '数据分散，平均值也偏，系统误差和随机误差都大。' : '数据分散，平均值也偏。这里系统误差接近零，偏离来自没有抵消干净的随机误差，再测一组会变。';
    out.text('这 ' + n + ' 次测定：平均值的误差 E = ' + (mean >= 0 ? '+' : '−') + Math.abs(mean).toFixed(3) + '，标准偏差 s = ' + s.toFixed(3) + '。' + verdict);
  };
});

W('c4-drill-error', function (el, Plot) {
  const stat = xs => { const n = xs.length, m = xs.reduce((a, b) => a + b, 0) / n; const ss = xs.reduce((a, b) => a + (b - m) * (b - m), 0), ad = xs.reduce((a, b) => a + Math.abs(b - m), 0) / n; return { n, m, ss, s: Math.sqrt(ss / (n - 1)), ad }; };
  Plot.drill(el, () => {
    const kind = Plot.pick(['rel', 'sd', 'rmd', 'min', 'prop']);
    if (kind === 'rel') {
      const xT = Math.round((12 + Math.random() * 55) * 100) / 100, E = Plot.pick([-1, 1]) * Plot.pick([0.06, 0.08, 0.11, 0.14, 0.17, 0.22, 0.26]), x = xT + E, Er = E / xT * 100;
      return { q: ['某标准试样中待测组分的质量分数是 ', { tex: xT.toFixed(2) + '\\%' }, '，某次测定的结果是 ', { tex: x.toFixed(2) + '\\%' }, '。求这次测定的相对误差（带正负号，保留两位有效数字）。'], ans: Er, tol: 0.06, unit: '%',
        sol: ['绝对误差 ', { tex: 'E=' + x.toFixed(2) + '\\%-' + xT.toFixed(2) + '\\%=' + (E > 0 ? '+' : '') + E.toFixed(2) + '\\%' }, '。', '\n', '相对误差 ', { tex: 'E_{\\mathrm r}=\\dfrac{' + (E > 0 ? '+' : '') + E.toFixed(2) + '}{' + xT.toFixed(2) + '}\\times100\\%=' + (Er > 0 ? '+' : '') + Er.toPrecision(2) + '\\%' }, '。分母用的是真值。'] };
    }
    if (kind === 'prop') {
      const m = Plot.pick([0.2, 0.25, 0.3, 0.4, 0.5, 0.6]), V = Plot.pick([20, 22, 24, 25, 26, 28, 30]);
      const rm = Math.SQRT2 * 0.0001 / m * 100, rV = Math.SQRT2 * 0.01 / V * 100, r = Math.sqrt(rm * rm + rV * rV);
      return { q: ['标定时称取基准物质 ', { tex: m.toFixed(4) + '\\,\\mathrm g' }, '，消耗滴定剂 ', { tex: V.toFixed(2) + '\\,\\mathrm{mL}' }, '，浓度按 ', { tex: 'c=m/(MV)' }, ' 计算。天平每次读数的标准偏差是 ', { tex: '0.0001\\,\\mathrm g' }, '，滴定管每次读数的标准偏差是 ', { tex: '0.01\\,\\mathrm{mL}' }, '，质量和体积都由两次读数相减得到。求浓度的相对标准偏差（保留两位有效数字）。'], ans: r, tol: 0.06, unit: '%',
        sol: ['两次读数相减，方差相加，标准偏差乘 ', { tex: '\\sqrt2' }, '：', { tex: 's_m=0.00014\\,\\mathrm g,\\quad s_V=0.014\\,\\mathrm{mL}' }, '。', '\n', '相对标准偏差分别是 ', { tex: rm.toFixed(3) + '\\%' }, ' 和 ', { tex: rV.toFixed(3) + '\\%' }, '。', '\n', '乘除法里相对标准偏差按平方和合成：', { tex: '\\sqrt{' + rm.toFixed(3) + '^2+' + rV.toFixed(3) + '^2}\\,\\%=' + r.toPrecision(2) + '\\%' }, '。'] };
    }
    if (kind === 'min') {
      const r = Plot.pick([0.05, 0.1, 0.2]);
      if (Math.random() < 0.5) {
        const e = Plot.pick([0.0001, 0.001]), m = 2 * e / (r / 100);
        return { q: ['某天平每次读数的误差是 ', { tex: '\\pm' + e + '\\,\\mathrm g' }, '，称一份试样要读两次数。要求称量的相对误差不超过 ', { tex: r + '\\%' }, '，至少应称取多少克试样？'], ans: m, tol: 0.02, unit: 'g',
          sol: ['两次读数，最坏情况下误差叠加成 ', { tex: '\\pm' + (2 * e) + '\\,\\mathrm g' }, '。', '\n', { tex: 'm\\ge\\dfrac{' + (2 * e) + '\\,\\mathrm g}{' + r + '\\%}=' + +m.toPrecision(3) + '\\,\\mathrm g' }, '。'] };
      }
      const V = 0.02 / (r / 100);
      return { q: ['滴定管每次读数的误差是 ', { tex: '\\pm0.01\\,\\mathrm{mL}' }, '，量一个体积要读两次数。要求体积测量的相对误差不超过 ', { tex: r + '\\%' }, '，至少应消耗多少毫升滴定剂？'], ans: V, tol: 0.02, unit: 'mL',
        sol: ['两次读数，最坏情况下误差叠加成 ', { tex: '\\pm0.02\\,\\mathrm{mL}' }, '。', '\n', { tex: 'V\\ge\\dfrac{0.02\\,\\mathrm{mL}}{' + r + '\\%}=' + +V.toPrecision(3) + '\\,\\mathrm{mL}' }, '。'] };
    }
    let xs, st;
    do {
      const n = kind === 'sd' ? 5 : 4, base = kind === 'sd' ? Math.round((20 + Math.random() * 40) * 100) : Math.round((0.09 + Math.random() * 0.02) * 10000);
      xs = []; for (let i = 0; i < n; i++) xs.push(base + Math.round((Math.random() * 2 - 1) * (kind === 'sd' ? 8 : 6)));
      st = stat(xs);
    } while (st.ss === 0);
    if (kind === 'sd') {
      const v = xs.map(k => k / 100), t = stat(v);
      return { q: ['五次平行测定的结果（%）是 ' + v.map(k => k.toFixed(2)).join('、') + '。求标准偏差 s（单位 %，保留两位有效数字）。'], ans: t.s, tol: 0.06, unit: '%',
        sol: ['平均值 ', { tex: '\\bar x=' + t.m.toFixed(3) }, '，偏差平方和 ', { tex: '\\sum d_i^2=' + t.ss.toFixed(5) }, '。', '\n', '分母是 n − 1 = 4：', { tex: 's=\\sqrt{\\dfrac{' + t.ss.toFixed(5) + '}{5-1}}=' + t.s.toPrecision(2) }, '。'] };
    }
    const v = xs.map(k => k / 10000), t = stat(v), rmd = t.ad / t.m * 100;
    return { q: ['四次标定某溶液的浓度（mol·L⁻¹）得到 ' + v.map(k => k.toFixed(4)).join('、') + '。求相对平均偏差（保留两位有效数字）。'], ans: rmd, tol: 0.06, unit: '%',
      sol: ['平均值 ', { tex: '\\bar x=' + t.m.toFixed(5) }, '，各次偏差的绝对值之和是 ', { tex: (t.ad * 4).toFixed(5) }, '，平均偏差 ', { tex: '\\bar d=' + t.ad.toFixed(5) }, '。', '\n', '相对平均偏差 ', { tex: '\\dfrac{\\bar d}{\\bar x}\\times100\\%=' + rmd.toPrecision(2) + '\\%' }, '。'] };
  });
});
