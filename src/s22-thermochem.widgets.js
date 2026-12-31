W('hess-levels', function (el, Plot) {
  const p = Plot.make(el, { x: [0, 10], y: [-440, 100], height: 330, axes: false, grid: false });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  let mode = 'both';
  ctl.select({ label: '看哪条路', value: 'both', options: [['both', '两条一起看'], ['one', '一步：直接烧成二氧化碳'], ['two', '两步：先成一氧化碳']] }, v => { mode = v; p.redraw(); });
  p.draw = g => {
    const L = [[0, 'C(石墨) + O₂(g)'], [-110.5, 'CO(g) + ½O₂(g)'], [-393.5, 'CO₂(g)']];
    L.forEach(l => { g.line(0.6, l[0], 9.4, l[0], { color: g.c.ink2 || g.c.ink, width: 2.2 }); g.text(0.7, l[0], l[1], { dy: -11, color: g.c.ink }); g.text(9.4, l[0], (l[0] === 0 ? '0' : l[0].toFixed(1).replace('-', '−')), { dy: -11, align: 'right', color: g.c.muted }); });
    const dim = 0.25;
    const a1 = mode === 'two' ? dim : 1, a2 = mode === 'one' ? dim : 1;
    g.arrow(4.7, 0, 4.7, -393.5 + 6, { color: g.c.red, width: 3, alpha: a1 });
    g.text(4.7, -250, 'ΔH₁ = −393.5', { dx: -8, align: 'right', color: g.c.red });
    g.arrow(6.6, 0, 6.6, -110.5 + 6, { color: g.c.blue, width: 3, alpha: a2 });
    g.text(6.6, -55, 'ΔH₃ = −110.5', { dx: 8, color: g.c.blue });
    g.arrow(6.6, -110.5, 6.6, -393.5 + 6, { color: g.c.teal || g.c.green, width: 3, alpha: a2 });
    g.text(6.6, -250, 'ΔH₂ = −283.0', { dx: 8, color: g.c.teal || g.c.green });
    g.text(0.2, 70, '焓 / (kJ·mol⁻¹)，以始态为零', { color: g.c.muted });
    out.html(mode === 'one' ? ['一步走：', { tex: '\\Delta H_1=-393.5\\,\\mathrm{kJ\\cdot mol^{-1}}' }]
      : mode === 'two' ? ['两步走：', { tex: '\\Delta H_3+\\Delta H_2=-110.5+(-283.0)=-393.5\\,\\mathrm{kJ\\cdot mol^{-1}}' }]
      : ['始态和终态是同一对，所以 ', { tex: '\\Delta H_1=\\Delta H_3+\\Delta H_2' }, '。不好量的 ', { tex: '\\Delta H_3' }, ' 就这样被另外两个数定死了。']);
  };
});
