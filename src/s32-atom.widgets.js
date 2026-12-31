// ---- shared data for chapter 3: elements 1–54 ---------------------------------
const C3_SYM = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe'.split(' ');
const C3_NAME = '氢氦锂铍硼碳氮氧氟氖钠镁铝硅磷硫氯氩钾钙钪钛钒铬锰铁钴镍铜锌镓锗砷硒溴氪铷锶钇锆铌钼锝钌铑钯银镉铟锡锑碲碘氙'.split('');
// first ionisation energy, kJ/mol
const C3_IE = [1312.0, 2372.3, 520.2, 899.5, 800.6, 1086.5, 1402.3, 1313.9, 1681.0, 2080.7, 495.8, 737.7, 577.5, 786.5, 1011.8, 999.6, 1251.2, 1520.6, 418.8, 589.8, 633.1, 658.8, 650.9, 652.9, 717.3, 762.5, 760.4, 737.1, 745.5, 906.4, 578.8, 762, 947.0, 941.0, 1139.9, 1350.8, 403.0, 549.5, 600, 640.1, 652.1, 684.3, 686.9, 710.2, 719.7, 804.4, 731.0, 867.8, 558.3, 708.6, 834, 869.3, 1008.4, 1170.4];
// Pauling electronegativity (null: no accepted value)
const C3_EN = [2.20, null, 0.98, 1.57, 2.04, 2.55, 3.04, 3.44, 3.98, null, 0.93, 1.31, 1.61, 1.90, 2.19, 2.58, 3.16, null, 0.82, 1.00, 1.36, 1.54, 1.63, 1.66, 1.55, 1.83, 1.88, 1.91, 1.90, 1.65, 1.81, 2.01, 2.18, 2.55, 2.96, 3.00, 0.82, 0.95, 1.22, 1.33, 1.6, 2.16, 1.9, 2.2, 2.28, 2.20, 1.93, 1.69, 1.78, 1.96, 2.05, 2.1, 2.66, 2.6];
// covalent radius, pm (Cordero et al. 2008)
const C3_COV = [31, 28, 128, 96, 84, 76, 71, 66, 57, 58, 166, 141, 121, 111, 107, 105, 102, 106, 203, 176, 170, 160, 153, 139, 150, 142, 138, 124, 132, 122, 122, 120, 119, 120, 120, 116, 220, 195, 190, 175, 164, 154, 147, 146, 142, 139, 145, 144, 142, 139, 139, 138, 139, 140];
const C3_ORDER = [['1s', 2], ['2s', 2], ['2p', 6], ['3s', 2], ['3p', 6], ['4s', 2], ['3d', 10], ['4p', 6], ['5s', 2], ['4d', 10], ['5p', 6]];
const C3_EXC = { 24: { '4s': 1, '3d': 5 }, 29: { '4s': 1, '3d': 10 }, 41: { '5s': 1, '4d': 4 }, 42: { '5s': 1, '4d': 5 }, 44: { '5s': 1, '4d': 7 }, 45: { '5s': 1, '4d': 8 }, 46: { '5s': 0, '4d': 10 }, 47: { '5s': 1, '4d': 10 } };
const C3_WRITE = ['1s', '2s', '2p', '3s', '3p', '3d', '4s', '4p', '4d', '5s', '5p'];
const C3_SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', '¹⁰'];
const c3Occ = (Z, plain) => { const occ = {}; let left = Z; for (const [k, cap] of C3_ORDER) { const n = Math.min(cap, left); occ[k] = n; left -= n; } if (!plain && C3_EXC[Z]) Object.assign(occ, C3_EXC[Z]); return occ; };
const c3Config = (Z, plain) => {
  const occ = c3Occ(Z, plain);
  const cores = [[36, '[Kr]', 8], [18, '[Ar]', 5], [10, '[Ne]', 3], [2, '[He]', 1]];
  let pre = '', skip = [];
  for (const c of cores) if (Z > c[0]) { pre = c[1]; skip = ['1s', '2s', '2p', '3s', '3p', '3d', '4s', '4p'].slice(0, c[2]); break; }
  return pre + C3_WRITE.filter(k => !skip.includes(k) && occ[k] > 0).map(k => k + C3_SUP[occ[k]]).join('');
};
const c3Unpaired = Z => { const occ = c3Occ(Z); let u = 0; for (const [k, cap] of C3_ORDER) u += occ[k] <= cap / 2 ? occ[k] : cap - occ[k]; return u; };
const c3Pos = Z => Z === 1 ? [1, 1] : Z === 2 ? [1, 18] : Z <= 10 ? [2, Z - 2 <= 2 ? Z - 2 : Z + 8] : Z <= 18 ? [3, Z - 10 <= 2 ? Z - 10 : Z] : Z <= 36 ? [4, Z - 18] : [5, Z - 36];
const C3_GROUP = ['IA', 'IIA', 'IIIB', 'IVB', 'VB', 'VIB', 'VIIB', 'VIII', 'VIII', 'VIII', 'IB', 'IIB', 'IIIA', 'IVA', 'VA', 'VIA', 'VIIA', '0'];
const c3Block = Z => { const c = c3Pos(Z)[1]; return c <= 2 ? 's' : c <= 10 ? 'd' : c <= 12 ? 'ds' : 'p'; };

W('c3-filling', function (el, Plot) {
  let Z = 26;
  const LV = { '1s': [0.7, 0], '2s': [2.1, 0], '2p': [2.75, 1], '3s': [4.15, 0], '3p': [4.8, 1], '4s': [6.2, 0], '3d': [6.85, 2], '4p': [7.5, 1], '5s': [8.9, 0], '4d': [9.55, 2], '5p': [10.2, 1] };
  const X0 = [1.5, 3.0, 6.0], NB = [1, 3, 5], BW = 0.72, BH = 0.5;
  const GR = [[0.3, 1.1], [1.7, 3.15], [3.75, 5.2], [5.8, 7.9], [8.5, 10.6]];
  const p = Plot.make(el, { x: [0, 12], y: [0, 11.7], height: 440, axes: false, grid: false });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  const sZ = ctl.slider({ label: '原子序数 Z', min: 1, max: 54, step: 1, value: Z, fmt: v => { v = Math.round(v); return v + '　' + C3_NAME[v - 1] + ' ' + C3_SYM[v - 1]; } }, v => { Z = Math.round(v); p.redraw(); });
  ctl.button('看铬（24）', () => { Z = 24; sZ.set(Z); p.redraw(); });
  ctl.button('看铜（29）', () => { Z = 29; sZ.set(Z); p.redraw(); });
  ctl.button('下一个元素', () => { Z = Z >= 54 ? 1 : Z + 1; sZ.set(Z); p.redraw(); });
  p.draw = g => {
    const occ = c3Occ(Z), prev = Z > 1 ? c3Occ(Z - 1) : {};
    let lastK = '1s', best = -9;
    for (const [k] of C3_ORDER) { const d = occ[k] - (prev[k] || 0); if (d > best) { best = d; lastK = k; } }
    const small = p.W < 520;
    GR.forEach((r, i) => {
      g.rect(0.75, r[0], 11.05, r[1] - r[0], { fill: i % 2 ? g.c.teal : g.c.blue, alpha: 0.08, stroke: false, color: g.c.grid, width: 0.5, strokeAlpha: 0 });
      g.text(11.7, (r[0] + r[1]) / 2, small ? '第' + (i + 1) + '组' : '第 ' + (i + 1) + ' 能级组', { align: 'right', color: g.c.muted, size: 12, halo: false });
    });
    g.arrow(0.35, 0.3, 0.35, 10.9, { color: g.c.muted, width: 1.4, head: 7 });
    g.text(0.2, 11.3, '能量', { align: 'left', color: g.c.muted, size: 12 });
    for (const [k, cap] of C3_ORDER) {
      const y = LV[k][0], t = LV[k][1], nb = NB[t], n = occ[k];
      g.text(X0[t] - 0.14, y, k, { align: 'right', color: n > 0 ? g.c.ink : g.c.muted, bold: n > 0 });
      for (let b = 0; b < nb; b++) {
        const x = X0[t] + b * BW, cx = x + BW / 2;
        g.rect(x, y - BH / 2, BW, BH, { fill: g.c.bg, alpha: 1, stroke: n > 0 ? g.c.ink2 : g.c.muted, width: 1.2 });
        const up = n > b, down = n > nb + b;
        const lastUp = k === lastK && (n <= nb ? b === n - 1 : false), lastDown = k === lastK && n > nb && b === n - nb - 1;
        if (up) g.arrow(cx - 0.13, y - 0.17, cx - 0.13, y + 0.17, { color: lastUp ? g.c.red : g.c.accent, width: lastUp ? 2.4 : 1.7, head: 5 });
        if (down) g.arrow(cx + 0.13, y + 0.17, cx + 0.13, y - 0.17, { color: lastDown ? g.c.red : g.c.accent, width: lastDown ? 2.4 : 1.7, head: 5 });
      }
    }
    const cfg = c3Config(Z), u = c3Unpaired(Z);
    const parts = [Z + ' 号 ' + C3_NAME[Z - 1] + ' ' + C3_SYM[Z - 1] + '：' + cfg + '，未成对电子 ' + u + ' 个。'];
    if (C3_EXC[Z]) parts.push('这是例外，按顺序填本该是 ' + c3Config(Z, true) + '。');
    else if (Z === 19 || Z === 37) parts.push('新电子进了 ' + lastK + '，另起一个电子层，周期表在这里换行。');
    else if (Z === 21 || Z === 39) parts.push((+lastK[0] + 1) + 's 填满后才轮到 ' + lastK + '，过渡元素从这里开始。');
    else if (Z === 3 || Z === 11) parts.push('上一个能级组已满，新电子进了 ' + lastK + '。');
    out.html(parts);
  };
});

W('c3-ptable', function (el, Plot) {
  let Z = 11, prop = 'ie';
  const PROP = {
    ie: { name: '第一电离能', unit: ' kJ·mol⁻¹', data: C3_IE, y: [-360, 2900], lab: 'I₁ / (kJ·mol⁻¹)' },
    en: { name: '电负性', unit: '', data: C3_EN, y: [-0.6, 4.8], lab: '电负性 χ' },
    rad: { name: '共价半径', unit: ' pm', data: C3_COV, y: [-32, 248], lab: '共价半径 / pm' }
  };
  const p = Plot.make(el, { x: [0.75, 19.25], y: [-0.12, 5.6], height: 270, axes: false, grid: false });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  const p2 = Plot.make(el, { x: [-8, 56.5], y: PROP[prop].y.slice(), height: 250, xlabel: 'Z', ylabel: PROP[prop].lab, xstep: 10 });
  const both = () => { p.redraw(); p2.redraw(); };
  ctl.select({ label: '着色和画线的性质', options: [['ie', '第一电离能'], ['en', '鲍林电负性'], ['rad', '共价半径']], value: prop }, v => { prop = v; p2.opts.ylabel = PROP[prop].lab; p.redraw(); p2.setView(null, PROP[prop].y); });
  const sZ = ctl.slider({ label: '选中的元素', min: 1, max: 54, step: 1, value: Z, fmt: v => { v = Math.round(v); return v + ' ' + C3_SYM[v - 1]; } }, v => { Z = Math.round(v); both(); });
  p.onClick = (x, y) => {
    const c = Math.floor(x), r = 5 - Math.floor(y);
    for (let z = 1; z <= 54; z++) { const q = c3Pos(z); if (q[0] === r && q[1] === c) { Z = z; sZ.set(Z); both(); return; } }
  };
  p.el.style.cursor = 'pointer';
  const val = (z, k) => PROP[k || prop].data[z - 1];
  const show = (v, k) => v == null ? '无公认值' : (k === 'en' ? v.toFixed(2) : String(v)) + PROP[k].unit;
  p.draw = g => {
    const d = PROP[prop].data, have = d.filter(v => v != null), lo = Math.min.apply(null, have), hi = Math.max.apply(null, have);
    const small = p.W < 520;
    for (let c = 1; c <= 18; c++) g.text(c + 0.5, 5.3, String(c), { align: 'center', color: g.c.muted, size: small ? 9 : 11 });
    for (let z = 1; z <= 54; z++) {
      const q = c3Pos(z), x = q[1], y = 5 - q[0], v = d[z - 1];
      if (v != null) g.rect(x, y, 1, 1, { fill: g.c.accent, alpha: 0.06 + 0.6 * (v - lo) / (hi - lo), stroke: g.c.muted, width: 0.8 });
      else g.rect(x, y, 1, 1, { fill: g.c.bg, alpha: 1, stroke: g.c.muted, width: 0.8 });
      g.text(x + 0.5, y + (small ? 0.5 : 0.4), C3_SYM[z - 1], { align: 'center', size: small ? 9.5 : 14, bold: true, halo: false });
      if (!small) g.text(x + 0.08, y + 0.8, String(z), { size: 9.5, color: g.c.ink2, halo: false });
    }
    const q = c3Pos(Z);
    g.rect(q[1], 5 - q[0], 1, 1, { stroke: g.c.red, width: 3 });
  };
  p2.draw = g => {
    const d = PROP[prop].data, top = PROP[prop].y[1], bot = PROP[prop].y[0];
    const small = p2.W < 520;
    // the period dividers stop short of the axis title in the top left corner, and the period names sit just above the horizontal axis, below all the data
    [[1, 2], [3, 10], [11, 18], [19, 36], [37, 54]].forEach((r, i) => {
      if (i) g.line(r[0] - 0.5, bot, r[0] - 0.5, top - 26 * (top - bot) / p2.H, { color: g.c.muted, width: 1, dash: true });
      if (i || !small) g.text((r[0] + r[1]) / 2, 0, i === 0 ? '1' : small ? (i + 1) + '周期' : '第 ' + (i + 1) + ' 周期', { align: 'center', dy: -10, color: g.c.muted, size: 12 });
    });
    for (let z = 1; z < 54; z++) if (d[z - 1] != null && d[z] != null) g.line(z, d[z - 1], z + 1, d[z], { color: g.c.accent, width: 1.8 });
    for (let z = 1; z <= 54; z++) if (d[z - 1] != null) g.dot(z, d[z - 1], { color: g.c.accent, r: 2.6 });
    const v = val(Z), pos = c3Pos(Z);
    if (v != null) g.dot(Z, v, { color: g.c.red, r: 6, label: C3_SYM[Z - 1], dx: Z > 46 ? -9 : 9, dy: -11, align: Z > 46 ? 'right' : 'left' });
    else g.vline(Z, { color: g.c.red, dash: false, width: 1.5 });
    // readout
    const per = [], grp = [];
    for (let z = 1; z <= 54; z++) { const q = c3Pos(z); if (q[0] === pos[0] && d[z - 1] != null) per.push(z); if (q[1] === pos[1]) grp.push(z); }
    const s = [C3_NAME[Z - 1] + ' ' + C3_SYM[Z - 1] + '，' + Z + ' 号，第 ' + pos[0] + ' 周期 ' + C3_GROUP[pos[1] - 1] + ' 族，' + c3Block(Z) + ' 区' + (Z === 2 ? '（构型是 1s²，按位置归在 p 区）' : '') + '。电子排布 ' + c3Config(Z) + '。'];
    s.push('第一电离能 ' + show(val(Z, 'ie'), 'ie') + '，电负性 ' + show(val(Z, 'en'), 'en') + '，共价半径 ' + show(val(Z, 'rad'), 'rad') + '。');
    if (v != null && per.length > 1) { const rank = per.filter(z => d[z - 1] > v).length + 1; s.push(PROP[prop].name + '在第 ' + pos[0] + ' 周期有数据的 ' + per.length + ' 个元素里从大到小排第 ' + rank + '。'); }
    if (grp.length > 1) s.push('同族自上而下：' + grp.map(z => C3_SYM[z - 1] + ' ' + (d[z - 1] == null ? '无' : d[z - 1])).join('，') + '。');
    out.html([s.join('')]);
  };
});
