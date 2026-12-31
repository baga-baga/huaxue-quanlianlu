W('c3-hydride-bp', function (el, Plot) {
  // boiling points, °C, periods 2–5
  const G = [
    { name: 'IVA 族', f: ['CH₄', 'SiH₄', 'GeH₄', 'SnH₄'], t: [-162, -112, -88, -52] },
    { name: 'VA 族', f: ['NH₃', 'PH₃', 'AsH₃', 'SbH₃'], t: [-33, -88, -62, -17] },
    { name: 'VIA 族', f: ['H₂O', 'H₂S', 'H₂Se', 'H₂Te'], t: [100, -60, -41, -2] },
    { name: 'VIIA 族', f: ['HF', 'HCl', 'HBr', 'HI'], t: [20, -85, -67, -35] }
  ];
  let ext = false;
  const p = Plot.make(el, { x: [0.6, 5.75], y: [-205, 128], height: 360, xlabel: '', ylabel: '沸点 / °C', xstep: 1, ystep: 50, axesOpts: { xfmt: () => '' } });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  ctl.check('按趋势外推', ext, v => { ext = v; p.redraw(); });
  p.draw = g => {
    const cols = [g.c.muted, g.c.green, g.c.accent, g.c.red];
    const small = p.W < 520;
    const gap = [];
    // where each formula goes, per period (columns: periods 2 to 5): [align, dx, dy]. Chosen so that no label sits on a line, on another label or on the zero line.
    const L = 'left', R = 'right', C = 'center';
    const POS = [
      [[R, -8, 0], [L, 8, 12], [L, 8, 12], [L, 9, 2]],      // IVA
      [[R, -8, 0], [R, -8, 15], [R, -8, -8], [L, 9, 0]],    // VA
      [[R, -8, 0], [L, 8, -14], [C, 0, -14], [R, -7, -13]], // VIA
      [[R, -8, 0], [L, 8, -14], [R, -8, 15], [L, 9, 1]]     // VIIA
    ];
    // period numbers along the bottom edge: under the zero line the 5 would be hidden by the points of the fifth period
    [2, 3, 4, 5].forEach(k => g.text(k, p.y[0], String(k), { align: 'center', dy: -11, color: g.c.muted, size: 13 }));
    g.text(p.x[1], p.y[0], '周期', { align: 'right', dx: -6, dy: -11, color: g.c.muted, size: 13 });
    G.forEach((s, i) => {
      for (let k = 0; k < 3; k++) g.line(k + 2, s.t[k], k + 3, s.t[k + 1], { color: cols[i], width: 2.4 });
      const e = 2 * s.t[1] - s.t[2];
      if (ext && i > 0) { g.line(2, e, 3, s.t[1], { color: cols[i], width: 1.6, dash: true }); g.dot(2, e, { color: cols[i], hollow: true, r: 4 }); gap.push(s.f[0] + ' 比外推值高 ' + (s.t[0] - e) + ' 度'); }
      s.t.forEach((v, k) => {
        const first = k === 0, lab = (!small || first || k === 3) ? s.f[k] : '';
        g.dot(k + 2, v, { color: cols[i], r: 4.5, label: lab, align: POS[i][k][0], dx: POS[i][k][1], dy: POS[i][k][2] });
      });
    });
    out.html([ext ? gap.join('，') + '。差出来的就是氢键的份。' : '第 3 到第 5 周期，四条线都随相对分子质量增大而上升。第 2 周期只有甲烷接着这个趋势往下走。']);
  };
});
