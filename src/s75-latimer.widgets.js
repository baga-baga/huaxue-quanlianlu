W('c7-latimer', function (el, Plot) {
  const ph = () => (Plot.ph ? Plot.ph() : 'φ');   // 电极电势的记号，跟着设置写 φ 或 E
  const K7 = 0.0592;
  const D = {
    'mn-a': { name: '锰，酸性溶液', sp: ['MnO₄⁻', 'MnO₄²⁻', 'MnO₂', 'Mn³⁺', 'Mn²⁺', 'Mn'], E: [0.564, 2.26, 0.95, 1.51, -1.18], n: [1, 2, 1, 1, 2] },
    'mn-b': { name: '锰，碱性溶液', sp: ['MnO₄⁻', 'MnO₄²⁻', 'MnO₂', 'Mn(OH)₃', 'Mn(OH)₂', 'Mn'], E: [0.564, 0.60, -0.20, 0.10, -1.55], n: [1, 2, 1, 1, 2] },
    'cl-a': { name: '氯，酸性溶液', sp: ['ClO₄⁻', 'ClO₃⁻', 'HClO₂', 'HClO', 'Cl₂', 'Cl⁻'], E: [1.19, 1.21, 1.64, 1.63, 1.358], n: [2, 2, 2, 1, 1], pick: { 3: [1, 5] } },
    'cl-b': { name: '氯，碱性溶液', sp: ['ClO₄⁻', 'ClO₃⁻', 'ClO₂⁻', 'ClO⁻', 'Cl₂', 'Cl⁻'], E: [0.36, 0.33, 0.66, 0.42, 1.358], n: [2, 2, 2, 1, 1], pick: { 3: [1, 5] } },
    cu: { name: '铜，酸性溶液', sp: ['Cu²⁺', 'Cu⁺', 'Cu'], E: [0.153, 0.521], n: [1, 1] },
    fe: { name: '铁，酸性溶液', sp: ['Fe³⁺', 'Fe²⁺', 'Fe'], E: [0.771, -0.440], n: [1, 2] },
    o: { name: '氧，酸性溶液', sp: ['O₂', 'H₂O₂', 'H₂O'], E: [0.695, 1.763], n: [1, 1] }
  };
  let key = 'mn-a', i = 0, j = 4;
  const num = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(3).replace(/0$/, '');
  const span = (d, a, b) => { let s = 0, n = 0; for (let k = a; k < b; k++) { s += d.n[k] * d.E[k]; n += d.n[k]; } return s / n; };
  // for an inner species b: the adjacent pair when it is already positive; else the pair named in pick (the products actually observed,
  // HClO and ClO- go to chlorate and chloride) when it is positive; else the pair (a, c) with the largest E(b/c) - E(a/b)
  const verdict = (d, b) => {
    const adj = d.E[b] - d.E[b - 1];
    if (adj > 0) return { a: b - 1, c: b + 1, dE: adj, adj: true };
    const pk = d.pick && d.pick[b];
    if (pk) { const v = span(d, b, pk[1]) - span(d, pk[0], b); if (v > 0) return { a: pk[0], c: pk[1], dE: v, adj: false }; }
    let best = { a: b - 1, c: b + 1, dE: adj, adj: true };
    for (let a = 0; a < b; a++) for (let c = b + 1; c < d.sp.length; c++) { const v = span(d, b, c) - span(d, a, b); if (v > best.dE + 1e-9) best = { a, c, dE: v, adj: false }; }
    return best;
  };
  const p = Plot.make(el, { x: [0, 1], y: [0, 1], height: 230, axes: false, grid: false });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  ctl.select({ label: '元素和介质', options: Object.keys(D).map(k => [k, D[k].name]), value: key }, v => {
    key = v; const N = D[key].sp.length; i = 0; j = N - 1; si.max = N - 2; sj.max = N - 1; si.set(i); sj.set(j); p.redraw();
  });
  const si = ctl.slider({ label: '起点', min: 0, max: 4, step: 1, value: i, fmt: v => D[key].sp[Math.round(v)] || '' }, v => { i = Math.round(v); if (j <= i) { j = i + 1; sj.set(j); } p.redraw(); });
  const sj = ctl.slider({ label: '终点', min: 1, max: 5, step: 1, value: j, fmt: v => D[key].sp[Math.round(v)] || '' }, v => { j = Math.round(v); if (i >= j) { i = j - 1; si.set(i); } p.redraw(); });
  p.draw = g => {
    const d = D[key], N = d.sp.length, X = k => 0.07 + 0.86 * k / (N - 1), y0 = 0.5, small = g.W < 520;
    g.line(X(0), y0, X(N - 1), y0, { color: g.c.ink, width: 2 });
    for (let k = 0; k < N - 1; k++) g.text((X(k) + X(k + 1)) / 2, y0, num(d.E[k]), { align: 'center', dy: -12, color: g.c.ink, size: small ? 12 : 13.5 });
    const red = [];
    for (let k = 0; k < N; k++) {
      let col = g.c.muted;
      if (k > 0 && k < N - 1) { const v = verdict(d, k); if (v.dE > 0) { col = g.c.red; red.push([k, v]); } else col = g.c.green; }
      g.dot(X(k), y0, { color: col, r: 6 });
      g.text(X(k), y0, d.sp[k], { align: 'center', dy: (N > 4 && k % 2) ? 40 : 20, color: col === g.c.muted ? g.c.ink : col, size: small ? 12.5 : 14 });
    }
    // bracket for the chosen couple
    const yb = 0.8, e = span(d, i, j);
    g.line(X(i), yb, X(j), yb, { color: g.c.accent, width: 2.5 });
    g.line(X(i), yb, X(i), yb - 0.09, { color: g.c.accent, width: 2.5 });
    g.line(X(j), yb, X(j), yb - 0.09, { color: g.c.accent, width: 2.5 });
    g.text((X(i) + X(j)) / 2, yb, ph() + '° = ' + num(+e.toFixed(3)) + ' V', { align: 'center', dy: -13, color: g.c.accent });
    const terms = [], ns = [];
    for (let k = i; k < j; k++) { terms.push(d.n[k] + '×' + (d.E[k] < 0 ? '(' + num(d.E[k]) + ')' : num(d.E[k]))); ns.push(d.n[k]); }
    const parts = [ph() + '°(' + d.sp[i] + '/' + d.sp[j] + ') = ' + (j - i === 1 ? num(d.E[i]) + ' V，这是图上直接标出的相邻电对。' : '(' + terms.join(' + ') + ') / ' + (ns.length > 1 ? '(' + ns.join(' + ') + ')' : ns[0]) + ' = ' + num(+e.toFixed(3)) + ' V。')];
    if (!red.length) parts.push('这张图里没有会歧化的物种。');
    else parts.push('会歧化的物种：' + red.map(r => {
      const k = r[0], v = r[1], gcd = (x, y) => (y ? gcd(y, x % y) : x);
      let nl = 0, nr = 0; for (let q = v.a; q < k; q++) nl += d.n[q]; for (let q = k; q < v.c; q++) nr += d.n[q];
      const nn = nl * nr / gcd(nl, nr), lgK = nn * v.dE / K7;
      return d.sp[k] + '（' + (v.adj ? '右 ' + num(d.E[k]) + ' 大于左 ' + num(d.E[k - 1]) : '只看相邻的两个数看不出来，但 ' + ph() + '°(' + d.sp[k] + '/' + d.sp[v.c] + ') = ' + num(+span(d, k, v.c).toFixed(3)) + ' 大于 ' + ph() + '°(' + d.sp[v.a] + '/' + d.sp[k] + ') = ' + num(+span(d, v.a, k).toFixed(3))) + '，歧化为 ' + d.sp[v.a] + ' 和 ' + d.sp[v.c] + '，n = ' + nn + '，lg K° = ' + lgK.toFixed(1) + '）';
    }).join('；') + '。');
    out.html([parts.join('')]);
  };
});
