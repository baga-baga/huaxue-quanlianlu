// 3.6 离子晶体：玻恩–哈伯循环的能级图，和一组练手题
// kJ/mol: formation enthalpy of MX(s), sublimation of M, first ionisation energy, bond energy of X2, electron affinity of X, handbook lattice energy
const C3_BH = {
  NaCl: { m: 'Na', x: 'Cl', fH: -411.2, sub: 107.5, ie: 495.8, d: 243, ea: 348.6, ref: 786 },
  KCl: { m: 'K', x: 'Cl', fH: -436.5, sub: 89.0, ie: 418.8, d: 243, ea: 348.6, ref: 715 },
  NaF: { m: 'Na', x: 'F', fH: -576.6, sub: 107.5, ie: 495.8, d: 159, ea: 328.2, ref: 923 },
  LiF: { m: 'Li', x: 'F', fH: -616.0, sub: 159.3, ie: 520.2, d: 159, ea: 328.2, ref: 1036 }
};
const c3U = s => -s.fH + s.sub + s.ie + s.d / 2 - s.ea;
const c3f1 = v => (Math.round(v * 10) / 10).toFixed(1);

W('c3-born-haber', function (el, Plot) {
  let key = 'NaCl';
  const p = Plot.make(el, { x: [0, 10], y: [-760, 900], height: 380, axes: false, grid: false });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  ctl.select({ label: '换一种盐', options: [['NaCl', 'NaCl'], ['KCl', 'KCl'], ['NaF', 'NaF'], ['LiF', 'LiF']], value: key }, v => { key = v; p.redraw(); });
  p.draw = g => {
    const s = C3_BH[key], wide = p.W >= 600, fs = wide ? 12.5 : 11;
    const L0 = s.fH, L1 = 0, L2 = s.sub, L3 = L2 + s.ie, L4 = L3 + s.d / 2, L5 = L4 - s.ea, U = c3U(s);
    const M = s.m, X = s.x;
    // level lines: [y, x from, x to, species]
    const lev = [
      [L0, 0.3, 9.7, M + X + '(s)'],
      [L1, 0.3, 2.9, M + '(s) + ½' + X + '₂(g)'],
      [L2, 1.9, 4.5, M + '(g) + ½' + X + '₂(g)'],
      [L3, 3.5, 6.1, M + '⁺(g) + e⁻ + ½' + X + '₂(g)'],
      [L4, 5.1, 7.7, M + '⁺(g) + e⁻ + ' + X + '(g)'],
      [L5, 6.7, 9.7, M + '⁺(g) + ' + X + '⁻(g)']
    ];
    lev.forEach((l, i) => {
      g.line(l[1], l[0], l[2], l[0], { color: g.c.ink, width: 2 });
      if (i === 0) g.text(l[1], l[0], l[3], { dy: 13, size: fs, color: g.c.ink2 });
      else if (i === 5) g.text(8.95, l[0], l[3], { dy: 13, size: fs, color: g.c.ink2, align: 'right' });
      else if (wide) g.text(l[1], l[0], l[3], { dy: -11, size: fs, color: g.c.ink2 });
    });
    // the zero line of the elements, as a faint guide
    g.line(2.9, 0, 9.7, 0, { color: g.c.grid, width: 1, dash: [3, 4] });
    const steps = [
      [0.9, L0, L1, '① +' + c3f1(-s.fH)],
      [2.4, L1, L2, '② +' + c3f1(s.sub)],
      [4.0, L2, L3, '③ +' + c3f1(s.ie)],
      [5.6, L3, L4, '④ +' + c3f1(s.d / 2)],
      [7.2, L4, L5, '⑤ −' + c3f1(s.ea)]
    ];
    steps.forEach((t, i) => {
      const up = t[2] > t[1], col = up ? g.c.blue : g.c.green;
      g.arrow(t[0], t[1], t[0], t[2], { color: col, width: 2.2, head: 8 });
      // on a narrow screen the label of step 4 would run into the arrow of step 5, so it goes to the left
      const left = i === 3 && !wide;
      // a short step on a narrow screen: the label does not fit between its two levels, so it sits above the upper one, over the arrowhead
      const over = !wide && (i === 1 || i === 3) && Math.abs(p.toPx(0, t[2])[1] - p.toPx(0, t[1])[1]) < 20;
      if (over) g.text(t[0], t[2], t[3], { align: 'center', dy: -10, size: fs, color: col });
      else g.text(t[0], (t[1] + t[2]) / 2, t[3], { dx: left ? -7 : 7, align: left ? 'right' : 'left', size: fs, color: col, halo: i !== 1 && i !== 3 });
    });
    g.arrow(9.35, L0, 9.35, L5, { color: g.c.red, width: 2.8, head: 10 });
    g.text(9.35, L0 + 0.4 * (L5 - L0), 'U = ' + c3f1(U), { dx: -7, size: fs + 1, color: g.c.red, align: 'right', bold: true });
    out.html([
      key + '：', { tex: 'U=' + c3f1(-s.fH) + '+' + c3f1(s.sub) + '+' + c3f1(s.ie) + '+' + c3f1(s.d / 2) + '-' + c3f1(s.ea) + '=' + c3f1(U) + '\\,\\mathrm{kJ\\cdot mol^{-1}}' },
      '，手册上的晶格能是 ' + s.ref + '。五步依次是：① 晶体分解成单质，② 金属升华，③ 金属原子电离，④ 拆开半摩尔卤素分子，⑤ 卤素原子得到电子。'
    ]);
  };
  p.redraw();
});

W('c3-drill-lattice', function (el, Plot) {
  const PAIRS = [
    ['NaCl', '\\mathrm{Na^+}', 102, '\\mathrm{Cl^-}', 181], ['KBr', '\\mathrm{K^+}', 138, '\\mathrm{Br^-}', 196], ['CsBr', '\\mathrm{Cs^+}', 167, '\\mathrm{Br^-}', 196],
    ['MgO', '\\mathrm{Mg^{2+}}', 72, '\\mathrm{O^{2-}}', 140], ['CaO', '\\mathrm{Ca^{2+}}', 100, '\\mathrm{O^{2-}}', 140], ['LiF', '\\mathrm{Li^+}', 76, '\\mathrm{F^-}', 133],
    ['BeS', '\\mathrm{Be^{2+}}', 45, '\\mathrm{S^{2-}}', 184], ['ZnS', '\\mathrm{Zn^{2+}}', 74, '\\mathrm{S^{2-}}', 184], ['CsI', '\\mathrm{Cs^+}', 167, '\\mathrm{I^-}', 220]
  ];
  const unitTex = '\\,\\mathrm{kJ\\cdot mol^{-1}}';
  Plot.drill(el, () => {
    const kind = Plot.pick(['bh', 'bh', 'ratio', 'ratio', 'pair']);
    if (kind === 'bh') {
      const key = Plot.pick(Object.keys(C3_BH)), s = C3_BH[key], U = c3U(s), X2 = '\\mathrm{' + s.x + '_2}', MX = '\\mathrm{' + key + '}';
      const given = ['（单位都是 kJ·mol⁻¹）', { tex: '\\Delta_{\\mathrm f}H_{\\mathrm m}^{\\ominus}(' + MX + ',\\mathrm s)=' + c3f1(s.fH) }, '，' + s.m + ' 的升华焓 ' + c3f1(s.sub) + '，第一电离能 ' + c3f1(s.ie) + '，', { tex: X2 }, ' 的键能 ' + s.d];
      if (Math.random() < 0.6) {
        return { q: ['用玻恩–哈伯循环计算 ', { tex: MX }, ' 的晶格能。'].concat(given, ['，' + s.x + ' 的电子亲和能 ' + c3f1(s.ea) + '。']), ans: U, tol: 0.005, unit: 'kJ·mol⁻¹',
          sol: [{ tex: 'U=' + c3f1(-s.fH) + '+' + c3f1(s.sub) + '+' + c3f1(s.ie) + '+\\tfrac12\\times' + s.d + '-' + c3f1(s.ea) + '=' + c3f1(U) + unitTex }, '。', '\n', '生成焓要变号，卤素只拆半摩尔，电子亲和能是放出的所以减去。'] };
      }
      return { q: ['已知 ', { tex: MX }, ' 的晶格能是 ' + c3f1(U) + ' kJ·mol⁻¹，用玻恩–哈伯循环反推 ' + s.x + ' 的电子亲和能。'].concat(given, ['。']), ans: s.ea, tol: 0.005, unit: 'kJ·mol⁻¹',
        sol: ['把循环的式子移项：', { tex: 'E_{\\mathrm A}=' + c3f1(-s.fH) + '+' + c3f1(s.sub) + '+' + c3f1(s.ie) + '+\\tfrac12\\times' + s.d + '-' + c3f1(U) + '=' + c3f1(s.ea) + unitTex }, '。'] };
    }
    if (kind === 'ratio') {
      const q = Plot.pick(PAIRS), ratio = q[2] / q[4], cn = ratio < 0.414 ? 4 : ratio < 0.732 ? 6 : 8;
      const range = cn === 4 ? '0.225 到 0.414 之间' : cn === 6 ? '0.414 到 0.732 之间' : '0.732 到 1 之间', type = cn === 4 ? 'ZnS 型' : cn === 6 ? 'NaCl 型' : 'CsCl 型';
      return { q: [{ tex: q[1] }, ' 的半径是 ' + q[2] + ' pm，', { tex: q[3] }, ' 的半径是 ' + q[4] + ' pm。按半径比规则，' + q[0] + ' 晶体中正离子的配位数是多少？'], ans: cn, abs: 0.01, unit: '',
        sol: [{ tex: 'r_+/r_-=' + q[2] + '/' + q[4] + '=' + ratio.toFixed(3) }, '，落在 ' + range + '，配位数是 ' + cn + '，属于 ' + type + '。'] };
    }
    const z1 = Plot.pick([1, 1, 2]), z2 = Plot.pick([1, 1, 2]), r = Plot.pick([200, 220, 240, 250, 280, 300, 320]), V = 1.389e5 * z1 * z2 / r;
    const chg = z => z === 1 ? '' : String(z);
    return { q: ['把气态的 ', { tex: '\\mathrm{M^{' + chg(z1) + '+}}' }, ' 和 ', { tex: '\\mathrm{X^{' + chg(z2) + '-}}' }, ' 从无穷远拉到核间距 ' + r + ' pm，按点电荷计算，每摩尔离子对放出多少能量？'], ans: V, tol: 0.01, unit: 'kJ·mol⁻¹',
      sol: [{ tex: '|V|=1.389\\times10^{5}\\times\\dfrac{' + z1 + '\\times' + z2 + '}{' + r + '}=' + V.toPrecision(4) + unitTex }, '。', '\n', '电荷数的乘积放在分子上，核间距放在分母上，这就是晶格能随电荷升高、随半径减小而增大的来源。'] };
  });
});
