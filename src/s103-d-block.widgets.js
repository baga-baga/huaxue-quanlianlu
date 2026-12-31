W('c10-frost', function (el, Plot) {
  const ph = () => (Plot.ph ? Plot.ph() : 'φ');   // 电极电势的记号，跟着设置写 φ 或 E
  // oxidation-state (Frost) diagram built from the Latimer couples used in the text; y = N*E°(X(N)/X(0)) in V
  // each entry: species from the element upward, oxidation numbers, and E° of each couple (higher/lower) between neighbours
  const D = {
    'mn-a': { name: '锰，酸性', sp: ['Mn', 'Mn²⁺', 'Mn³⁺', 'MnO₂', 'MnO₄²⁻', 'MnO₄⁻'], N: [0, 2, 3, 4, 6, 7], E: [-1.18, 1.51, 0.95, 2.26, 0.564] },
    'mn-b': { name: '锰，碱性', sp: ['Mn', 'Mn(OH)₂', 'Mn(OH)₃', 'MnO₂', 'MnO₄²⁻', 'MnO₄⁻'], N: [0, 2, 3, 4, 6, 7], E: [-1.55, 0.10, -0.20, 0.60, 0.564] },
    'cr-a': { name: '铬，酸性', sp: ['Cr', 'Cr²⁺', 'Cr³⁺', 'Cr₂O₇²⁻'], N: [0, 2, 3, 6], E: [-0.913, -0.407, 1.33] },
    'cr-b': { name: '铬，碱性', sp: ['Cr', 'Cr(OH)₃', 'CrO₄²⁻'], N: [0, 3, 6], E: [-1.48, -0.13] },
    'fe-a': { name: '铁，酸性', sp: ['Fe', 'Fe²⁺', 'Fe³⁺'], N: [0, 2, 3], E: [-0.440, 0.771] },
    'fe-b': { name: '铁，碱性', sp: ['Fe', 'Fe(OH)₂', 'Fe(OH)₃'], N: [0, 2, 3], E: [-0.92, -0.55] },
    'cu-a': { name: '铜，酸性', sp: ['Cu', 'Cu⁺', 'Cu²⁺'], N: [0, 1, 2], E: [0.521, 0.153] },
    'cu-b': { name: '铜，碱性', sp: ['Cu', 'Cu₂O', 'Cu(OH)₂'], N: [0, 1, 2], E: [-0.360, -0.080] }
  };
  const K7 = 0.0592;
  const num = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
  let key = 'mn-a', pick = 1;
  const Y = d => { const y = [0]; for (let k = 1; k < d.N.length; k++) y.push(y[k - 1] + (d.N[k] - d.N[k - 1]) * d.E[k - 1]); return y; };
  // height of point k above the chord joining its neighbours (positive: disproportionates)
  const above = (d, y, k) => y[k] - (y[k - 1] + (y[k + 1] - y[k - 1]) * (d.N[k] - d.N[k - 1]) / (d.N[k + 1] - d.N[k - 1]));
  const p = Plot.make(el, { x: [-0.9, 7.9], y: [-4, 6], height: 330, axes: false, xstep: 1, ystep: 1 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  const narrow = (el.clientWidth || 800) < 520;
  // narrow screens: enough room right of the last oxidation number for the axis name (it used to cover that number)
  const xr = N => N + (narrow ? Math.max(0.9, 0.23 * (N + 0.9)) : 0.9);
  const fit = () => { const y = Y(D[key]); const lo = Math.min.apply(null, y), hi = Math.max.apply(null, y), pad = Math.max(0.6, 0.18 * (hi - lo)); p.setView([-0.9, xr(D[key].N[D[key].N.length - 1])], [lo - pad - 0.5, hi + pad]); };
  ctl.select({ label: '元素和介质', options: Object.keys(D).map(k => [k, D[k].name]), value: key }, v => {
    key = v; const n = D[key].sp.length; pick = 1; sp.max = n - 2; sp.set(pick); fit();
  });
  const sp = ctl.slider({ label: '看哪个中间物种', min: 1, max: 4, step: 1, value: pick, fmt: v => D[key].sp[Math.round(v)] || '' }, v => { pick = Math.min(Math.round(v), D[key].sp.length - 2); p.redraw(); });
  p.draw = g => {
    const d = D[key], y = Y(d), n = d.sp.length, small = g.W < 520;
    // own axes: zero line, tick numbers along the bottom and the left edge
    g.hline(0, { color: g.c.muted, width: 1.2, dash: false });
    for (let v = Math.ceil(g.y0 + 0.3); v <= g.y1 - 0.2; v++) if (v !== 0) g.text(g.x0, v, (v < 0 ? '−' : '') + Math.abs(v), { dx: 4, dy: -8, color: g.c.muted, size: 12 });
    for (let k = 0; k <= d.N[n - 1]; k++) g.text(k, g.y0, String(k), { dy: -10, align: 'center', color: g.c.muted, size: 12 });
    g.text(g.x1, g.y0, '氧化数 N', { dy: -10, dx: -4, align: 'right', color: g.c.muted, size: 12.5, italic: true });
    g.text(g.x0, g.y1, 'N·' + ph() + '° / V', { dy: 10, dx: 26, color: g.c.muted, size: 12.5, italic: true });
    // chord between the neighbours of the picked species
    const a = pick - 1, b = pick + 1, h = above(d, y, pick);
    g.line(d.N[a], y[a], d.N[b], y[b], { color: h > 0 ? g.c.red : g.c.green, width: 1.8, dash: true });
    for (let k = 0; k < n - 1; k++) g.line(d.N[k], y[k], d.N[k + 1], y[k + 1], { color: g.c.ink, width: 2.2 });
    let low = 0; for (let k = 1; k < n; k++) if (y[k] < y[low]) low = k;
    for (let k = 0; k < n; k++) {
      let col = g.c.muted;
      if (k > 0 && k < n - 1) col = above(d, y, k) > 0 ? g.c.red : g.c.green;
      g.dot(d.N[k], y[k], { color: col, r: k === pick ? 7.5 : 5.5 });
      const lc = col === g.c.muted ? g.c.ink : col, fs = small ? 11.5 : 13.5;
      if (k === 0) { g.text(d.N[k], y[k], d.sp[k], { align: 'right', dx: -9, dy: -10, color: lc, size: fs }); continue; }
      const up = k < n - 1 ? above(d, y, k) > 0 : y[k] >= y[k - 1];
      // the dashed chord ends at the two neighbours of the picked species; when it would run through a neighbour's label
      // (label above and the chord coming down to the point, or label below and the chord coming up), the label is moved to the far side of the point
      let al = 'center', dx = 0;
      if (k === a || k === b) {
        const o = k === a ? b : a, sx = (g.X(d.N[o]) - g.X(d.N[k])), rise = (g.Y(y[k]) - g.Y(y[o])) / Math.abs(sx);   // px the chord climbs per px away from the point
        if ((up ? rise : -rise) * 0.3 * fs * d.sp[k].length > 8) { al = sx < 0 ? 'left' : 'right'; dx = sx < 0 ? -3 : 3; }
      }
      g.text(d.N[k], y[k], d.sp[k], { align: al, dx: dx, dy: up ? -17 : 17, color: lc, size: fs });
    }
    const dis = [];
    for (let k = 1; k < n - 1; k++) if (above(d, y, k) > 0) dis.push(d.sp[k]);
    const dl = d.N[pick] - d.N[a], dr = d.N[b] - d.N[pick];
    const El = d.E[a], Er = d.E[pick];
    const gcd = (x, z) => (z ? gcd(z, x % z) : x), nn = dl * dr / gcd(dl, dr);
    const parts = [d.name + '：最低点是 ' + d.sp[low] + '，由单质生成时它的 ΔG° 最负。'];
    parts.push(d.sp[pick] + ' 左边连线的斜率是 ' + ph() + '°(' + d.sp[pick] + '/' + d.sp[a] + ') = ' + num(El) + ' V，右边是 ' + ph() + '°(' + d.sp[b] + '/' + d.sp[pick] + ') = ' + num(Er) + ' V。');
    if (h > 0) parts.push('右边的斜率比左边小，点高出两侧邻居的连线 ' + num(h) + ' V，会歧化为 ' + d.sp[a] + ' 和 ' + d.sp[b] + '，lg K° = ' + (nn * (El - Er) / K7).toFixed(1) + '。');
    else parts.push('点在两侧邻居的连线下方 ' + num(-h) + ' V，不歧化；' + d.sp[a] + ' 与 ' + d.sp[b] + ' 相遇会归中生成它。');
    parts.push(dis.length ? '这张图里会歧化的物种：' + dis.join('、') + '。' : '这张图里没有会歧化的物种。');
    out.html([parts.join('')]);
  };
  fit();
});
