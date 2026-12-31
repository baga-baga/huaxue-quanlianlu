W('c8-cfse', function (el, Plot) {
  // octahedral field: t2g at -0.4 Δo, eg at +0.6 Δo; energies drawn in units of P (Δo = r·P)
  let n = 6, r = 0.6;
  const p = Plot.make(el, { x: [0, 10], y: [-1.55, 2.25], height: 330, axes: false, grid: false });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  // fill order: high spin = t2g singly, eg singly, t2g pairs, eg pairs; low spin = t2g singly, t2g pairs, eg singly, eg pairs
  const conf = (d, low) => {
    const t = [0, 0, 0], e = [0, 0];
    const order = low ? [['t', 0], ['t', 1], ['t', 2], ['t', 0], ['t', 1], ['t', 2], ['e', 0], ['e', 1], ['e', 0], ['e', 1]]
      : [['t', 0], ['t', 1], ['t', 2], ['e', 0], ['e', 1], ['t', 0], ['t', 1], ['t', 2], ['e', 0], ['e', 1]];
    for (let i = 0; i < d; i++) { const o = order[i]; if (o[0] === 't') t[o[1]]++; else e[o[1]]++; }
    const nt = t[0] + t[1] + t[2], ne = e[0] + e[1];
    const pairs = t.concat(e).filter(x => x === 2).length;
    const unp = t.concat(e).filter(x => x === 1).length;
    return { t, e, nt, ne, pairs, unp };
  };
  const m0 = d => Math.max(0, d - 5);               // electron pairs of the free ion (Hund)
  const cfse = (c, d) => ({ a: -0.4 * c.nt + 0.6 * c.ne, b: c.pairs - m0(d) });   // CFSE = a·Δo + b·P
  const fmtA = a => (Math.abs(a) < 1e-9 ? '0' : (a < 0 ? '−' : '') + Math.abs(a).toFixed(1));
  const fmtV = v => (Math.abs(v) < 0.005 ? '0.00' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(2));   // never '-0.00', same minus sign as fmtA
  const inP = (c, v) => (term(c) === '0' ? '' : ' = ' + fmtV(v) + 'P');
  const term = c => { if (Math.abs(c.a) < 1e-9 && !c.b) return '0'; const s = fmtA(c.a) + 'Δo'; return c.b ? s + ' + ' + (c.b === 1 ? '' : c.b) + 'P' : s; };
  const sup = k => '⁰¹²³⁴⁵⁶'[k];
  const name = c => 't₂g' + sup(c.nt) + (c.ne ? ' eg' + sup(c.ne) : '');
  const sel = ctl.select({ label: 'd 电子数', value: '6', options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => [String(k), 'd' + k]) }, v => { n = +v; p.redraw(); });
  const sl = ctl.slider({ label: 'Δo / P', min: 0.2, max: 2.5, step: 0.01, value: r, fmt: v => v.toFixed(2) }, v => { r = v; p.redraw(); });
  const preset = (lab, d, ratio) => ctl.button(lab, () => { n = d; r = ratio; sel.value = String(d); sl.set(r); p.redraw(); });
  preset('[Fe(H₂O)₆]³⁺', 5, 13700 / 30000);
  preset('[Fe(CN)₆]³⁻', 5, 35000 / 30000);
  preset('[Fe(H₂O)₆]²⁺', 6, 10400 / 17600);
  preset('[Fe(CN)₆]⁴⁻', 6, 33000 / 17600);
  preset('[CoF₆]³⁻', 6, 13000 / 21000);
  preset('[Co(NH₃)₆]³⁺', 6, 23000 / 21000);

  function column(g, x0, c, color, title, chosen) {
    const yt = -0.4 * r, ye = 0.6 * r, w = 0.78, gap = 1.05;
    const ah = Math.min(0.15, 0.42 * r);   // electron arrows shrink when the gap is small, so the two levels' arrows stay apart
    if (chosen) g.rect(x0 - 0.75, -1.48, 4.85, 3.55, { fill: g.c.green, alpha: 0.1, stroke: g.c.green, width: 2 });
    g.text(x0 + 1.43, 1.95, title, { align: 'center', color: color, bold: true });
    g.line(x0 - 0.15, 0, x0 + 3 * gap - 0.12, 0, { color: g.c.muted, width: 1, dash: true });   // barycentre, kept clear of the Δo and t2g labels
    // Δo bracket
    g.line(x0 - 0.15, yt, x0 - 0.15, ye, { color: g.c.muted, width: 1.2 });
    g.text(x0 - 0.2, (yt + ye) / 2, 'Δo', { align: 'right', color: g.c.muted, size: 12 });
    const elec = (xc, y, k) => {
      if (k >= 1) g.arrow(xc - 0.13, y - ah + 0.01, xc - 0.13, y + ah + 0.01, { color: color, width: 2, head: 6 });
      if (k >= 2) g.arrow(xc + 0.13, y + ah + 0.01, xc + 0.13, y - ah + 0.01, { color: color, width: 2, head: 6 });
    };
    for (let i = 0; i < 3; i++) { const xl = x0 + i * gap; g.line(xl, yt, xl + w, yt, { color: g.c.ink, width: 2.5 }); elec(xl + w / 2, yt, c.t[i]); }
    for (let i = 0; i < 2; i++) { const xl = x0 + gap / 2 + i * gap; g.line(xl, ye, xl + w, ye, { color: g.c.ink, width: 2.5 }); elec(xl + w / 2, ye, c.e[i]); }
    g.tex(x0 + 3 * gap + 0.05, yt, 't_{2g}', { anchor: 'l' });
    g.tex(x0 + 2.5 * gap + 0.05, ye, 'e_g', { anchor: 'l' });
  }

  p.draw = g => {
    const hs = conf(n, false), ls = conf(n, true);
    const two = n >= 4 && n <= 7;
    const eH = cfse(hs, n), eL = cfse(ls, n);
    const valH = eH.a * r + eH.b, valL = eL.a * r + eL.b;   // in units of P
    const lowWins = two && valL < valH - 1e-9;
    const mu = k => Math.sqrt(k * (k + 2)).toFixed(2);
    if (two) {
      column(g, 0.85, hs, g.c.red, '高自旋', !lowWins);
      column(g, 5.8, ls, g.c.blue, '低自旋', lowWins);
      const win = lowWins ? ls : hs, ew = lowWins ? eL : eH;
      out.html(['d' + n + '，Δo/P = ' + r.toFixed(2) + '。高自旋 ' + name(hs) + '：CFSE = ' + term(eH) + inP(eH, valH) + '；低自旋 ' + name(ls) + '：CFSE = ' + term(eL) + inP(eL, valL) + '。',
        Math.abs(valL - valH) < 1e-9 ? '两者相等，正好在 Δo = P 处换边。' : (lowWins ? 'Δo > P，取低自旋。' : 'Δo < P，取高自旋。'),
        '采用的排布有 ' + win.unp + ' 个未成对电子，磁矩 ', { tex: '\\mu=\\sqrt{n(n+2)}\\,\\mu_{\\mathrm B}=' + mu(win.unp) + '\\,\\mu_{\\mathrm B}' }, '。']);
    } else {
      column(g, 3.4, hs, g.c.ink, '只有一种排布', true);
      out.html(['d' + n + ' 只有一种排布 ' + name(hs) + '，CFSE = ' + term(eH) + inP(eH, eH.a * r) + '。未成对电子 ' + hs.unp + ' 个，磁矩 ', { tex: mu(hs.unp) + '\\,\\mu_{\\mathrm B}' }, '。拖 Δo/P 只改变间隙，不改变排法。']);
    }
  };
  p.redraw();
});
