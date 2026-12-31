W('c1-micelle', function (el, Plot) {
  // schematic of a micelle: N potential-determining ions on the core, k counter-ions in the adsorption layer, N - k in the diffuse layer
  const N = 12, RC = 1.5, RS = 2.75, RO = 4.25;
  const ORDER = [0, 6, 3, 9, 1, 7, 4, 10, 2, 8, 5, 11];   // which counter-ion moves into the adsorption layer first
  const RD = [3.55, 3.8, 3.5, 3.4, 3.75, 3.3, 3.65, 3.45, 3.85, 3.25, 3.7, 3.6];   // radius of each counter-ion while it is in the diffuse layer
  // core label, potential-determining ion, counter-ion, sign of the particle, brackets of the formula
  const SYS = {
    neg: { core: '(\\mathrm{AgI})_m', surf: '\\mathrm{I^-}', cnt: '\\mathrm{K^+}', pos: false, open: '\\big[', close: '\\big]' },
    pos: { core: '(\\mathrm{AgI})_m', surf: '\\mathrm{Ag^+}', cnt: '\\mathrm{NO_3^-}', pos: true, open: '\\big[', close: '\\big]' },
    fe: { core: '[\\mathrm{Fe(OH)_3}]_m', surf: '\\mathrm{FeO^+}', cnt: '\\mathrm{Cl^-}', pos: true, open: '\\big\\{', close: '\\big\\}' },
    as: { core: '(\\mathrm{As_2S_3})_m', surf: '\\mathrm{HS^-}', cnt: '\\mathrm{H^+}', pos: false, open: '\\big[', close: '\\big]' }
  };
  let mode = 'neg', k = 8;
  const p = Plot.make(el, { x: [-4.6, 4.6], y: [-6.8, 4.6], height: 360, equal: true, axes: false, grid: false });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  ctl.select({ label: '哪种溶胶', options: [['neg', 'AgI，KI 过量（负溶胶）'], ['pos', 'AgI，AgNO₃ 过量（正溶胶）'], ['fe', 'Fe(OH)₃（正溶胶）'], ['as', 'As₂S₃（负溶胶）']], value: 'neg' }, v => { mode = SYS[v] ? v : 'neg'; p.redraw(); });
  ctl.slider({ label: '吸附层里的反离子数 n − x', min: 0, max: N, step: 1, value: k, fmt: v => String(Math.round(v)) + ' 个' }, v => { k = Math.max(0, Math.min(N, Math.round(v))); p.redraw(); });
  p.draw = g => {
    const sys = SYS[mode], surfPos = sys.pos;          // sign of the ions adsorbed on the core
    const ion = (x, y, pos) => {
      g.dot(x, y, { color: pos ? g.c.red : g.c.blue, r: 6.5 });
      g.text(x, y, pos ? '+' : '−', { align: 'center', color: g.c.bg, size: 12, bold: true, halo: false, dy: pos ? 0.5 : -0.5 });
    };
    g.circle(0, 0, RO, { stroke: g.c.muted, width: 1.2, dash: [3, 5] });
    g.circle(0, 0, RS, { stroke: g.c.ink2, width: 1.5, dash: [6, 4] });
    g.circle(0, 0, RC, { fill: g.c.orange, alpha: 0.16, stroke: g.c.ink2, width: 1.6 });
    g.tex(0, 0, sys.core, p.W < 520 ? { size: 11.5 } : {});   // on a narrow screen the longer formulas would reach over the ions around the core
    for (let i = 0; i < N; i++) {
      const a = i * 2 * Math.PI / N;
      ion((RC + 0.2) * Math.cos(a), (RC + 0.2) * Math.sin(a), surfPos);
    }
    const inside = new Set(ORDER.slice(0, k));
    for (let i = 0; i < N; i++) {
      const a = (i + 0.5) * 2 * Math.PI / N, r = inside.has(i) ? RC + 0.72 : RD[i];
      ion(r * Math.cos(a), r * Math.sin(a), !surfPos);
    }
    g.text(0, RS, '滑动面', { align: 'center', color: g.c.ink2, size: 12 });
    const perPx = 1 / (p.toPx(1, 0)[0] - p.toPx(0, 0)[0]);
    const brace = (y, half, label) => {
      // leave a gap in the rule for the label, so the rule does not show through between its words
      let wpx = 12; for (const ch of label) wpx += ch > '\u2e7f' ? 12.5 : ch === ' ' ? 3.5 : 8;
      const gapHalf = Math.min(half, wpx / 2 * perPx);
      g.line(-half, y, -gapHalf, y, { color: g.c.muted, width: 1.3 });
      g.line(gapHalf, y, half, y, { color: g.c.muted, width: 1.3 });
      g.line(-half, y - 0.14, -half, y + 0.14, { color: g.c.muted, width: 1.3 });
      g.line(half, y - 0.14, half, y + 0.14, { color: g.c.muted, width: 1.3 });
      g.text(0, y, label, { align: 'center', color: g.c.ink, size: 12.5 });
    };
    brace(-4.95, RC, '胶核');
    brace(-5.62, RS, '胶粒 = 胶核 + 吸附层');
    brace(-6.29, RO, '胶团 = 胶粒 + 扩散层');
    const x = N - k, surf = sys.surf, cnt = sys.cnt, sign = surfPos ? '+' : '-';
    const charge = x === 0 ? '0' : (x === 1 ? '' : x) + sign;
    const tex = sys.open + sys.core + '\\cdot ' + N + '\\,' + surf + (k > 0 ? '\\cdot ' + k + '\\,' + cnt : '') + sys.close + '^{' + charge + '}' + (x > 0 ? '\\cdot ' + x + '\\,' + cnt : '');
    const tail = x === 0
      ? '反离子全部进了吸附层，胶粒不带电，ζ 电势为零。这是等电状态，胶粒之间没有电荷排斥，最容易聚沉。'
      : '胶粒净电荷为 ' + (surfPos ? '+' : '−') + x + '，电泳时向' + (surfPos ? '负' : '正') + '极移动；扩散层里有 ' + x + ' 个反离子，整个胶团电中性。';
    out.html(['这个示意胶团的结构式：', { tex: tex }, '。', tail]);
  };
  p.redraw();
});
