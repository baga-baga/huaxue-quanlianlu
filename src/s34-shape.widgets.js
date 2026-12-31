W('c3-shape', function (el, Plot) {
  const R3 = Math.sqrt(3) / 2, T = Math.sqrt(8) / 3;
  // directions of the electron pairs; lone pairs take the first slots of LPORD
  const ARR = {
    2: { name: '直线形', pts: [[1, 0, 0], [-1, 0, 0]], lp: [] },
    3: { name: '平面三角形', pts: [[0, 0, 1], [R3, 0, -0.5], [-R3, 0, -0.5]], lp: [0] },
    4: { name: '四面体', pts: [[0, 0, 1], [T, 0, -1 / 3], [-T / 2, T * R3, -1 / 3], [-T / 2, -T * R3, -1 / 3]], lp: [0, 1] },
    5: { name: '三角双锥', pts: [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-0.5, R3, 0], [-0.5, -R3, 0]], lp: [2, 3, 4] },
    6: { name: '八面体', pts: [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], lp: [0, 1] }
  };
  const INFO = {
    '2,0': ['直线形', '180°', 'sp', 'BeCl₂、CO₂'], '3,0': ['平面三角形', '120°', 'sp²', 'BF₃、SO₃'], '2,1': ['V 形', '略小于 120°', 'sp²', 'SO₂（119°）'],
    '4,0': ['正四面体', '109.5°', 'sp³', 'CH₄、NH₄⁺'], '3,1': ['三角锥', '小于 109.5°', '不等性 sp³', 'NH₃（107.3°）'], '2,2': ['V 形', '小于 109.5°', '不等性 sp³', 'H₂O（104.5°）'],
    '5,0': ['三角双锥', '90° 和 120°', 'sp³d', 'PCl₅'], '4,1': ['变形四面体（跷跷板形）', '上下两个键与腰上的键之间略小于 90°，腰上两个键之间明显小于 120°（SF₄ 约 102°）', 'sp³d', 'SF₄'], '3,2': ['T 形', '略小于 90°', 'sp³d', 'ClF₃'], '2,3': ['直线形', '180°', 'sp³d', 'XeF₂、I₃⁻'],
    '6,0': ['正八面体', '90°', 'sp³d²', 'SF₆'], '5,1': ['四方锥', '略小于 90°', 'sp³d²', 'BrF₅、IF₅'], '4,2': ['平面正方形', '90°', 'sp³d²', 'XeF₄']
  };
  let n = 2, m = 2, phi = 25;
  const p = Plot.make(el, { x: [-1.75, 1.75], y: [-1.5, 1.5], height: 330, equal: true, axes: false, grid: false });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  const maxM = k => Math.min(k === 2 ? 3 : k === 3 ? 2 : 6 - k, 3);
  const sN = ctl.slider({ label: '配位原子数', min: 2, max: 6, step: 1, value: n, fmt: v => Math.round(v) + ' 个' }, v => { n = Math.round(v); if (m > maxM(n)) { m = maxM(n); sM.set(m); } p.redraw(); });
  const sM = ctl.slider({ label: '孤对电子数', min: 0, max: 3, step: 1, value: m, fmt: v => Math.round(v) + ' 对' }, v => { m = Math.min(Math.round(v), maxM(n)); if (m !== v) sM.set(m); p.redraw(); });
  ctl.slider({ label: '转一转', min: 0, max: 360, step: 1, value: phi, fmt: v => v + '°' }, v => { phi = v; p.redraw(); });
  p.draw = g => {
    const A = ARR[n + m], f = phi * Math.PI / 180, tau = 0.32, cf = Math.cos(f), sf = Math.sin(f), ct = Math.cos(tau), st = Math.sin(tau);
    const items = A.pts.map((q, i) => {
      const x1 = q[0] * cf - q[1] * sf, y1 = q[0] * sf + q[1] * cf;
      return { X: x1, Y: q[2] * ct + y1 * st, depth: -y1 * ct + q[2] * st, lone: A.lp.indexOf(i) >= 0 && A.lp.indexOf(i) < m };
    });
    // the lone pairs must be exactly m: lp lists the preferred slots in order
    const lpSlots = A.lp.slice(0, m); items.forEach((it, i) => { it.lone = lpSlots.indexOf(i) >= 0; });
    const order = items.slice().sort((a, b) => a.depth - b.depth);
    const drawOne = it => {
      const len = Math.hypot(it.X, it.Y) || 1e-6, ux = it.X / len, uy = it.Y / len, s = 0.9 + 0.12 * it.depth;
      if (it.lone) {
        const a = 0.3 * Math.max(len, 0.45), b = 0.2, cx = it.X * 0.52, cy = it.Y * 0.52, pts = [];
        for (let k = 0; k < 40; k++) { const t = k / 40 * 2 * Math.PI; pts.push([cx + a * Math.cos(t) * ux - b * Math.sin(t) * uy, cy + a * Math.cos(t) * uy + b * Math.sin(t) * ux]); }
        g.poly(pts, { fill: g.c.orange, alpha: 0.4, stroke: g.c.orange, width: 1.4 });
        g.dot(cx - 0.07 * uy, cy + 0.07 * ux, { color: g.c.orange, r: 2.6 }); g.dot(cx + 0.07 * uy, cy - 0.07 * ux, { color: g.c.orange, r: 2.6 });
      } else {
        g.line(0, 0, it.X, it.Y, { color: g.c.ink2, width: 4 * s });
        g.circle(it.X, it.Y, 0.14 * s, { fill: g.c.blue, alpha: 1, stroke: g.c.bg, width: 1.5 });
      }
    };
    order.filter(it => it.depth < 0.02).forEach(drawOne);   // bonds lying in the plane of the screen go behind the central atom too
    g.circle(0, 0, 0.19, { fill: g.c.muted, alpha: 1, stroke: g.c.bg, width: 1.5 });
    order.filter(it => it.depth >= 0.02).forEach(drawOne);
    const I = INFO[n + ',' + m];
    out.html(['电子对共 ' + (n + m) + ' 对，按' + A.name + '排布。分子形状：' + I[0] + '；键角 ' + I[1] + '；中心原子的杂化类型 ' + I[2] + '。例子：' + I[3] + '。']);
  };
});
