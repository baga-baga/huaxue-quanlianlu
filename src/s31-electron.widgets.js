// radial distribution functions of hydrogen (r in units of a0), D = r^2 R^2, each integrates to 1
const C3_RAD = {
  '1s': { n: 1, l: 0, R: r => 2 * Math.exp(-r) },
  '2s': { n: 2, l: 0, R: r => (2 - r) * Math.exp(-r / 2) / (2 * Math.SQRT2) },
  '2p': { n: 2, l: 1, R: r => r * Math.exp(-r / 2) / (2 * Math.sqrt(6)) },
  '3s': { n: 3, l: 0, R: r => 2 * (27 - 18 * r + 2 * r * r) * Math.exp(-r / 3) / (81 * Math.sqrt(3)) },
  '3p': { n: 3, l: 1, R: r => 4 * (6 * r - r * r) * Math.exp(-r / 3) / (81 * Math.sqrt(6)) },
  '3d': { n: 3, l: 2, R: r => 4 * r * r * Math.exp(-r / 3) / (81 * Math.sqrt(30)) }
};
const c3D = (k, r) => { if (r <= 0) return 0; const R = C3_RAD[k].R(r); return r * r * R * R; };
// probability of finding the electron inside radius r (Simpson's rule)
const c3Inside = (k, r) => {
  const n = 400, h = r / n; let s = c3D(k, 0) + c3D(k, r);
  for (let i = 1; i < n; i++) s += c3D(k, i * h) * (i % 2 ? 4 : 2);
  return Math.min(1, s * h / 3);
};

W('c3-radial', function (el, Plot) {
  const GROUPS = {
    s: { keys: ['1s', '2s', '3s'], ymax: 0.6, xmax: 26 },
    n2: { keys: ['2s', '2p'], ymax: 0.24, xmax: 18 },
    n3: { keys: ['3s', '3p', '3d'], ymax: 0.13, xmax: 30 },
    one: { keys: ['1s'], ymax: 0.6, xmax: 6.5 }
  };
  let grp = 'n3', r0 = 1;
  const p = Plot.make(el, { x: [-2.2, 30], y: [-0.016, 0.13], height: 340, xlabel: 'r / a₀', ylabel: 'D(r)', axesOpts: { xfmt: x => x < 0 ? '' : String(+x.toFixed(6)), yfmt: y => y < 0 ? '' : String(+y.toFixed(6)) } });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  const view = () => {
    const G = GROUPS[grp];
    p.setView([-0.14 * G.xmax, G.xmax], [-0.12 * G.ymax, G.ymax * 1.06]);
    if (r0 > G.xmax) { r0 = G.xmax; sR.set(r0); }
  };
  ctl.select({ label: '看哪几个轨道', options: [['n3', '第 3 层：3s、3p、3d'], ['n2', '第 2 层：2s、2p'], ['s', '三个 s 轨道：1s、2s、3s'], ['one', '只看 1s']], value: grp }, v => { grp = v; view(); });
  const sR = ctl.slider({ label: '以核为球心画一个球，半径', min: 0.2, max: 30, step: 0.1, value: r0, fmt: v => v.toFixed(1) + ' a₀' }, v => { r0 = Math.min(v, GROUPS[grp].xmax); p.redraw(); });
  p.draw = g => {
    const G = GROUPS[grp], cols = [g.c.blue, g.c.red, g.c.green];
    const seen = {};
    // a vertical line that would run through the axis title D(r) stops short of it
    const ax = p.toPx(0, 0)[0], perPx = (p.y[1] - p.y[0]) / p.H;
    const nearTitle = x => { const X = p.toPx(x, 0)[0]; return X > ax - 2 && X < ax + 40; };
    g.vband(0, r0, { fill: g.c.orange, alpha: 0.1 });
    g.line(r0, 0, r0, p.y[1] - (nearTitle(r0) ? 26 * perPx : 0), { color: g.c.orange, width: 1.6 });   // from the axis up, so the tick numbers stay readable
    G.keys.forEach(k => { const n = C3_RAD[k].n; if (!seen[n]) { seen[n] = 1; if (n * n < G.xmax) { const cut = nearTitle(n * n); g.line(n * n, p.y[0], n * n, p.y[1] - (cut ? 26 * perPx : 0), { color: g.c.muted, width: 1.4, dash: true }); if (!cut || p.W >= 520) g.text(n * n, G.ymax, n === 1 ? 'a₀' : n * n + 'a₀', { color: g.c.muted, dx: cut ? ax + 44 - p.toPx(n * n, 0)[0] : 4, dy: 4, size: 12 }); } } });   // next to the title the label moves to its right; on a narrow screen there is no room and it is left out
    const parts = ['半径 ' + r0.toFixed(1) + ' a₀ 的球内找到电子的概率：'];
    const labs = [];
    G.keys.forEach((k, i) => {
      g.fn(r => c3D(k, r), { color: cols[i], width: 2.6, from: 0, to: G.xmax, n: 500 });
      // label at the highest peak
      let bx = 0, by = 0; for (let x = 0.05; x < G.xmax; x += 0.05) { const y = c3D(k, x); if (y > by) { by = y; bx = x; } }
      labs.push({ k: k, x: bx, y: by, col: cols[i], align: 'center', dx: 0 });
      parts.push(k + ' ' + (c3Inside(k, r0) * 100).toFixed(c3Inside(k, r0) < 0.1 ? 1 : 0) + '%' + (i < G.keys.length - 1 ? '，' : '。'));
    });
    // two peaks that sit close together get their labels pushed apart
    labs.sort((u, v) => u.x - v.x);
    const pxPerUnit = p.W / (1.14 * G.xmax);
    for (let i = 1; i < labs.length; i++) if ((labs[i].x - labs[i - 1].x) * pxPerUnit < 34) { labs[i - 1].align = 'right'; labs[i - 1].dx = -2; labs[i].align = 'left'; labs[i].dx = 2; }
    labs.forEach(l => g.text(l.x, l.y, l.k, { color: l.col, dy: -11, dx: l.dx, align: l.align, bold: true }));
    if (grp === 'n3') parts.push('靠近核的地方只有 3s 和 3p 有小峰，3d 几乎不去。');
    else if (grp === 'n2') parts.push('2s 在 r < 2a₀ 处多出一个小峰，2p 没有；半径取 a₀ 时球内 2s 是 3.4%，2p 只有 0.4%。');
    else if (grp === 's') parts.push('n 每加 1，主峰往外移一大截，峰也多一个。');
    else parts.push('半径取 a₀ 时球内的概率是 32%，取 2a₀ 时是 76%。');
    out.html(parts);
  };
  view();
});

W('c3-drill-hydrogen', function (el, Plot) {
  const RH = 1.097e7, H = 6.626e-34, ME = 9.109e-31, MP = 1.673e-27;
  Plot.drill(el, () => {
    const kind = Plot.pick(['line', 'line', 'wave', 'count', 'ion', 'valid']);
    if (kind === 'line') {
      const n1 = Plot.pick([1, 2, 2, 3]), n2 = n1 + Plot.pick([1, 2, 3, 4]);
      const inv = RH * (1 / (n1 * n1) - 1 / (n2 * n2)), lam = 1e9 / inv;
      return { q: ['氢原子的电子从 ', { tex: 'n=' + n2 }, ' 能级跃迁到 ', { tex: 'n=' + n1 }, ' 能级，发出的光波长是多少？'], ans: lam, tol: 0.01, unit: 'nm',
        sol: [{ tex: '\\dfrac1\\lambda=1.097\\times10^{7}\\times\\Bigl(\\dfrac1{' + n1 * n1 + '}-\\dfrac1{' + n2 * n2 + '}\\Bigr)=' + Plot.sciTex(inv, 4) + '\\,\\mathrm{m^{-1}}' }, '，', { tex: '\\lambda=' + lam.toPrecision(4) + '\\,\\mathrm{nm}' }, '。', '\n', n1 === 1 ? '落到 n = 1 的谱线都在紫外区。' : n1 === 2 ? '落到 n = 2 的谱线属于巴耳末系，前几条在可见区。' : '落到 n = 3 的谱线在红外区。'] };
    }
    if (kind === 'wave') {
      const who = Plot.pick([['电子', ME, '9.109\\times10^{-31}'], ['电子', ME, '9.109\\times10^{-31}'], ['质子', MP, '1.673\\times10^{-27}']]);
      const v = Plot.pick([2, 3, 5, 6, 8]) * Math.pow(10, Plot.pick(who[1] === ME ? [5, 6] : [3, 4, 5]));
      const lam = H / (who[1] * v) * 1e12;
      return { q: ['一个' + who[0] + '以 ', { tex: Plot.sciTex(v, 2) + '\\,\\mathrm{m\\cdot s^{-1}}' }, ' 的速率运动，它的德布罗意波长是多少？（' + who[0] + '的质量 ', { tex: who[2] + '\\,\\mathrm{kg}' }, '）'], ans: lam, tol: 0.02, unit: 'pm',
        sol: [{ tex: '\\lambda=\\dfrac{h}{mv}=\\dfrac{6.626\\times10^{-34}}{' + who[2] + '\\times' + Plot.sciTex(v, 2) + '}=' + Plot.sciTex(lam * 1e-12, 3) + '\\,\\mathrm m=' + Plot.sciTex(lam, 3) + '\\,\\mathrm{pm}' }, '。'] };
    }
    if (kind === 'count') {
      const which = Math.random();
      if (which < 0.3) {
        const n = Plot.pick([2, 3, 4]), l = Plot.pick(Array.from({ length: n }, (_, i) => i)), nm = n + 'spdf'[l];
        return { q: ['氢原子 ' + nm + ' 轨道的径向分布函数 ', { tex: 'D(r)' }, ' 有几个峰？'], ans: n - l, abs: 0.01, unit: '个',
          sol: ['峰数是 ', { tex: 'n-l=' + n + '-' + l + '=' + (n - l) }, '。节面共 ', { tex: 'n-1=' + (n - 1) }, ' 个：径向 ', { tex: 'n-l-1=' + (n - l - 1) }, ' 个，角度 ', { tex: 'l=' + l }, ' 个。'] };
      }
      if (which < 0.65) {
        const n = Plot.pick([2, 3, 4, 5]);
        return { q: ['主量子数 ', { tex: 'n=' + n }, ' 的电子层一共有多少个原子轨道？'], ans: n * n, abs: 0.01, unit: '个',
          sol: [{ tex: 'l' }, ' 可取 0 到 ' + (n - 1) + '，各亚层的轨道数是 ', { tex: '2l+1' }, '：', { tex: Array.from({ length: n }, (_, l) => 2 * l + 1).join('+') + '=' + n * n }, '，也就是 ', { tex: 'n^2' }, '。'] };
      }
      const l = Plot.pick([1, 2, 3]), n = l + Plot.pick([1, 2]), name = 'spdf'[l];
      return { q: [{ tex: 'n=' + n + ',\\ l=' + l }, ' 的亚层有多少个原子轨道？'], ans: 2 * l + 1, abs: 0.01, unit: '个',
        sol: ['这是 ' + n + name + ' 亚层。', { tex: 'm' }, ' 可取 ', { tex: '-' + l + ',\\dots,+' + l }, '，共 ', { tex: '2l+1=' + (2 * l + 1) }, ' 个值，每个值一个轨道。'] };
    }
    if (kind === 'valid') {
      const mk = ok => {
        const n = Plot.pick([1, 2, 3, 4]); let l = Plot.pick(Array.from({ length: n }, (_, i) => i)), m = Plot.pick(Array.from({ length: 2 * l + 1 }, (_, i) => i - l)), ms = Plot.pick(['+', '-']) + '\\tfrac12', why = '可以存在，属于 ' + n + 'spdf'[l] + ' 亚层';
        if (!ok) {
          const bad = Plot.pick(['l', 'm', 's']);
          if (bad === 'l') { l = n + Plot.pick([0, 1]); m = Plot.pick([-1, 0, 1]); why = 'n = ' + n + ' 时 l 最大是 ' + (n - 1) + '，不存在'; }
          else if (bad === 'm') { m = (l + 1) * Plot.pick([1, -1]); why = 'l = ' + l + ' 时 m 只能' + (l ? '取 −' + l + ' 到 +' + l : '是 0') + '，不存在'; }
          else { ms = Plot.pick(['0', '1']); why = 'mₛ 只能是 +1/2 或 −1/2，不存在'; }
        }
        return { tex: '(' + [n, l, m, ms] + ')', why };
      };
      const flags = [true, false, Math.random() < 0.5, Math.random() < 0.5].sort(() => Math.random() - 0.5);
      const sets = flags.map(mk), cnt = flags.filter(x => x).length;
      const q = ['下面四组量子数 ', { tex: '(n,l,m,m_s)' }, ' 中，可以存在的有几组？', '\n'], sol = [];
      sets.forEach((x, i) => { q.push('(' + 'abcd'[i] + ') ', { tex: x.tex }, '　'); sol.push('(' + 'abcd'[i] + ') ' + x.why + '。', '\n'); });
      sol.push('可以存在的共 ' + cnt + ' 组。');
      return { q, ans: cnt, abs: 0.01, unit: '组', sol };
    }
    const ion = Plot.pick([['H', 1, '\\mathrm{H}'], ['He⁺', 2, '\\mathrm{He^+}'], ['Li²⁺', 3, '\\mathrm{Li^{2+}}'], ['Be³⁺', 4, '\\mathrm{Be^{3+}}']]);
    const n = Plot.pick([1, 1, 2, 3]), E = 1312 * ion[1] * ion[1] / (n * n), Es = String(Math.round(E * 10) / 10);
    return { q: ['把处于 ', { tex: 'n=' + n }, ' 能级的 ', { tex: ion[2] }, ' 的电子拿到无穷远，每摩尔需要多少能量？'], ans: E, tol: 0.01, unit: 'kJ·mol⁻¹',
      sol: ['只有一个电子，可以直接用类氢离子的能级公式：', { tex: 'E_n=-1312\\,\\dfrac{Z^2}{n^2}=-1312\\times\\dfrac{' + ion[1] * ion[1] + '}{' + n * n + '}=-' + Es + '\\,\\mathrm{kJ\\cdot mol^{-1}}' }, '。', '\n', '拿到无穷远时能量为零，所以需要 ', { tex: Es + '\\,\\mathrm{kJ\\cdot mol^{-1}}' }, '。'] };
  });
});
