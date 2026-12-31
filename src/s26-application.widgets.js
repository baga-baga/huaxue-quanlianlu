W('so2-conversion', function (el, Plot) {
  const R = 8.314, dH = -98890, dS = -94.03;
  const K = T => Math.exp(-(dH - T * dS) / (R * T));
  // feed per 100 mol: SO2 7, O2 11, N2 82; solve a/(1-a) = K * sqrt((11-3.5a) P / (100-3.5a)) by bisection
  const alpha = (T, P) => {
    const k = K(T); let lo = 0, hi = 1 - 1e-12;
    for (let i = 0; i < 60; i++) { const a = (lo + hi) / 2; if (a / (1 - a) - k * Math.sqrt((11 - 3.5 * a) * P / (100 - 3.5 * a)) > 0) hi = a; else lo = a; }
    return (lo + hi) / 2;
  };
  const bookT = [[673, 99.2], [723, 97.5], [773, 93.5], [823, 85.6], [873, 73.7]];
  const bookP = { '101.3': 97.5, '506.5': 98.9, '1013': 99.2, '2533': 99.5, '5065': 99.6 };
  let P = '101.3';
  const p = Plot.make(el, { x: [600, 922], y: [55, 105], height: 350, xlabel: '', ylabel: 'SO₂ 平衡转化率 / %', xstep: 50, ystep: 10 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  ctl.select({ label: '总压', value: P, options: [['101.3', '101.3 kPa（常压）'], ['506.5', '506.5 kPa'], ['1013', '1013 kPa'], ['2533', '2533 kPa'], ['5065', '5065 kPa']] }, v => { P = v; p.redraw(); });
  p.draw = g => {
    const Pr = parseFloat(P) / 100;
    g.rect(673, 55, 100, 45, { fill: g.c.green, alpha: 0.12 });
    g.text(723, 59.5, '工业上用的温度', { align: 'center', color: g.c.green });
    // axis title drawn here, one line above the tick numbers: the engine puts it on the same line as the last tick number
    if (g._label) g._label('T / K', p.W - 6, p.H - 22, 'right', 'bottom', true); else g.text(922, 55, 'T / K', { align: 'right', dx: -6, dy: -30, color: g.c.muted, italic: true, size: 13 });
    if (P !== '101.3') g.fn(T => 100 * alpha(T, 1.013), { color: g.c.muted, width: 1.5, dash: true, from: 640, to: 900 });
    g.fn(T => 100 * alpha(T, Pr), { color: g.c.accent, width: 3, from: 640, to: 900 });
    if (P === '101.3') bookT.forEach(d => g.dot(d[0], d[1], { color: g.c.red, r: 4.5 }));
    else g.dot(723, bookP[P], { color: g.c.red, r: 4.5 });
    const a723 = 100 * alpha(723, Pr);
    out.html(['723 K、' + P + ' kPa：算出来 ' + a723.toFixed(1) + '%，课本 ' + bookP[P].toFixed(1) + '%。' + (P === '101.3' ? '红点是课本常压下的五个数据，曲线是算出来的，偏差都在两个百分点以内。' : '虚线是常压下的曲线。压力加到 ' + (parseFloat(P) / 101.3).toFixed(0) + ' 倍，723 K 处只多了 ' + (a723 - 100 * alpha(723, 1.013)).toFixed(1) + ' 个百分点。')]);
  };
});
