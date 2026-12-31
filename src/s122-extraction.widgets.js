W('c12-extraction', function (el, Plot) {
  const HL = 0.010;
  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const pow10 = k => '10' + String(k).split('').map(ch => SUP[ch]).join('');
  const minus = s => String(s).replace(/-/g, '−');
  const sig = (v, s) => { if (v === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(v))); if (e >= -2 && e < 4) return minus(String(+v.toPrecision(s))); let m = v / Math.pow(10, e), e2 = e; if (+Math.abs(m).toFixed(s - 1) >= 10) { m /= 10; e2++; } return minus(m.toFixed(s - 1)) + '×' + pow10(e2); };   // 9.99…×10⁻⁹ is written 1.0×10⁻⁸, not 10.0×10⁻⁹
  // extraction percentage from the remaining fraction f, with enough decimals to show the difference from 100 %
  const pctE = f => { if (f < 1e-6) return '> 99.9999%'; const r2 = +(100 * f).toPrecision(2), d = Math.min(6, Math.max(1, 1 - Math.floor(Math.log10(r2) + 1e-9))); return (100 * (1 - f)).toFixed(d) + '%'; };
  const pct = E => E > 0.99 ? pctE(1 - E) : E < 0.01 ? sig(100 * E, 2) + '%' : (100 * E).toFixed(1) + '%';
  let mode = 'multi', lgD = 1, r = 1, n = 5, lgA = -2, lgB = -8, nz = 2, pH = 4.5;
  const narrow = (el.clientWidth || 800) < 520;
  // multi: room on the right of n = 10 for the 99% / 99.9% labels (beside the lines on the left, the curve ran through them)
  const views = { multi: { x: [-1.1, narrow ? 12.5 : 11.4], y: [-9.7, 1.15] }, chelate: { x: [-1.3, 10.5], y: [-19, 113] } };
  const p = Plot.make(el, { x: views.multi.x, y: views.multi.y, height: 330, axes: false, grid: false });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  const show = (c, on) => { c.parentElement.style.display = on ? '' : 'none'; };
  const sD = ctl.slider({ label: '分配比 D', min: -0.5, max: 2.5, step: 0.05, value: lgD, fmt: v => sig(Math.pow(10, v), 3) }, v => { lgD = v; p.redraw(); });
  const sR = ctl.slider({ label: '溶剂总体积 / 水相体积', min: 0.1, max: 2, step: 0.05, value: r, fmt: v => v.toFixed(2) }, v => { r = v; p.redraw(); });
  const sN = ctl.slider({ label: '分成的份数 n', min: 1, max: 10, step: 1, value: n, fmt: v => String(v) }, v => { n = Math.round(v); p.redraw(); });
  const sA = ctl.slider({ label: '金属 A 的 lg Kex', min: -6, max: 2, step: 0.5, value: lgA, fmt: v => minus(v.toFixed(1)) }, v => { lgA = v; p.redraw(); });
  const sB = ctl.slider({ label: '金属 B 的 lg Kex', min: -12, max: -2, step: 0.5, value: lgB, fmt: v => minus(v.toFixed(1)) }, v => { lgB = v; p.redraw(); });
  const sZ = ctl.select({ label: '金属离子的电荷 n', options: [['1', '1'], ['2', '2'], ['3', '3']], value: '2' }, v => { nz = +v; p.redraw(); });
  const sP = ctl.slider({ label: 'pH', min: 0, max: 10, step: 0.1, value: pH, fmt: v => v.toFixed(1) }, v => { pH = v; p.redraw(); });
  const multiCtl = [sD, sR, sN], chelCtl = [sA, sB, sZ, sP];
  const setMode = m => { mode = m; multiCtl.forEach(c => show(c, m === 'multi')); chelCtl.forEach(c => show(c, m === 'chelate')); p.setView(views[m].x, views[m].y); };
  const sM = ctl.select({ label: '看哪一种', options: [['multi', '多次萃取'], ['chelate', '螯合物萃取：E 随 pH']], value: 'multi' }, setMode);
  ctl.el.insertBefore(sM.parentElement, ctl.el.firstChild);
  const tx = { size: 12 };
  p.draw = g => {
    const lab = (x, y, s, op) => g.text(x, y, s, Object.assign({ color: g.c.muted }, tx, op));
    if (mode === 'multi') {
      const D = Math.pow(10, lgD), X0 = 0.3, YB = -8.4;
      for (let k = 0; k >= -8; k--) {
        g.line(X0, k, 10.6, k, { color: g.c.grid, width: 1 });
        lab(X0, k, k === 0 ? '1' : pow10(k), { dx: -5, align: 'right', dy: 4 });
      }
      for (let k = 1; k <= 10; k++) lab(k, YB, String(k), { dy: 14, align: 'center' });
      g.line(X0, YB, 10.6, YB, { color: g.c.muted, width: 1.5 });
      g.line(X0, YB, X0, 0.5, { color: g.c.muted, width: 1.5 });
      lab(10.6, YB, '分成的份数 n', { dy: 30, align: 'right' });
      lab(X0, 0.5, '水相里剩下的比例', { dy: -4, dx: 4 });
      lab(g.x1, 0.5, '萃取率', { dy: -4, dx: -3, align: 'right', color: g.c.green });
      [[-2, '99%'], [-3, '99.9%']].forEach(([y, s]) => { g.line(X0, y, 10.6, y, { color: g.c.green, width: 1.4, dash: true }); g.text(g.x1, y, s, Object.assign({ color: g.c.green, align: 'right', dx: -3 }, tx)); });
      const yLim = -D * r / Math.LN10;
      if (yLim > YB) {
        g.line(X0, yLim, 10.6, yLim, { color: g.c.muted, width: 1.4, dash: true });
        // label under the limit line; pushed further down when a green line would run through it, and put above the line when the axis is right below
        let dyL = 13; [-2, -3].forEach(gy => { const d = (yLim - gy) / g.py; if (Math.abs(d - dyL) < 10) dyL = d + 11; });
        if ((yLim - YB) / g.py < dyL + 9) dyL = -9;
        lab(X0 + 0.15, yLim, 'n 无限大的极限', { dy: dyL });
      }
      const f = k => Math.pow(1 + D * r / k, -k), Y = k => Math.max(YB, Math.log10(f(k)));
      const pts = []; for (let k = 1; k <= 10; k++) pts.push([k, Y(k)]);
      g.poly(pts, { color: g.c.blue, width: 1.8, close: false });
      pts.forEach(([k, y]) => { if (k !== n) g.dot(k, y, { color: g.c.blue, r: 4 }); if (Math.log10(f(k)) < YB) g.text(k, YB, '↓', Object.assign({ color: g.c.blue, align: 'center', dy: -6 }, tx)); });
      g.dot(n, Y(n), { color: g.c.red, r: 6.5 });
      const fn = f(n), q = 1 / (1 + D * r / n), f1 = f(1), fl = Math.exp(-D * r);
      out.html(['D = ' + sig(D, 3) + '，溶剂总体积是水相的 ' + r.toFixed(2) + ' 倍，分成 ' + n + ' 份，每份 ', { tex: 'V_{\\mathrm o}=' + (r / n).toFixed(3).replace(/0+$/, '').replace(/\.$/, '') + 'V_{\\mathrm w}' }, '。',
        '\n', '每萃一次水相剩下 ', { tex: '\\dfrac{V_{\\mathrm w}}{DV_{\\mathrm o}+V_{\\mathrm w}}=' + q.toPrecision(3) }, '，萃 ' + n + ' 次后剩 ' + sig(100 * fn, 3) + '%，萃取率 ' + pctE(fn) + '。',
        '\n', '同样多的溶剂一次用完：萃取率 ' + pctE(f1) + '；分得无限细，萃取率最多 ' + pctE(fl) + '。']);
    } else {
      const lgDf = (lgK, x) => lgK + nz * Math.log10(HL) + nz * x;
      const E = (lgK, x) => 1 / (1 + Math.pow(10, -lgDf(lgK, x)));
      for (let x = 0; x <= 10; x += 1) { g.line(x, 0, x, 100, { color: g.c.grid, width: 1 }); if (p.W > 520 || x % 2 === 0) lab(x, 0, String(x), { dy: 14, align: 'center' }); }
      for (let y = 0; y <= 100; y += 25) { g.line(0, y, 10, y, { color: g.c.grid, width: 1 }); lab(0, y, y + '%', { dx: -5, align: 'right', dy: 4 }); }
      g.line(0, 0, 10, 0, { color: g.c.muted, width: 1.5 }); g.line(0, 0, 0, 100, { color: g.c.muted, width: 1.5 });
      lab(10, 0, 'pH', { dy: 30, align: 'right' });
      lab(0, 100, '萃取率 E', { dy: -6, dx: 4 });
      g.line(0, 50, 10, 50, { color: g.c.muted, width: 1.2, dash: true });
      [[lgA, g.c.red, 'A'], [lgB, g.c.blue, 'B']].forEach(([lgK, c, nm]) => {
        g.fn(x => 100 * E(lgK, x), { color: c, width: 2.5, from: 0, to: 10 });
        const ph = -lgK / nz - Math.log10(HL);
        if (ph > 0.2 && ph < 9.8) g.text(ph, 50, nm, { color: c, dx: nm === 'A' ? -10 : 10, dy: nm === 'A' ? -8 : 18, align: nm === 'A' ? 'right' : 'left', size: 14 });
      });
      g.line(pH, 0, pH, 100, { color: g.c.ink, width: 1.4, dash: true });
      const eA = E(lgA, pH), eB = E(lgB, pH);
      g.dot(pH, 100 * eA, { color: g.c.red, r: 5 }); g.dot(pH, 100 * eB, { color: g.c.blue, r: 5 });
      const half = lgK => -lgK / nz - Math.log10(HL);
      out.html(['pH = ' + pH.toFixed(1) + '。A：', { tex: '\\lg D=' + lgDf(lgA, pH).toFixed(2) }, '，萃取率 ' + pct(eA) + '；B：', { tex: '\\lg D=' + lgDf(lgB, pH).toFixed(2) }, '，萃取率 ' + pct(eB) + '。',
        '\n', '萃取率 50% 的 pH：A 为 ' + minus(half(lgA).toFixed(2)) + '，B 为 ' + minus(half(lgB).toFixed(2)) + '。',
        '\n', '把 A 萃入有机相时，B 对 A 的分离因数 ', { tex: 'S_{\\mathrm{B/A}}=E_{\\mathrm B}/E_{\\mathrm A}' }, ' = ' + sig(eB / eA, 2) + '；分配比之比 ', { tex: '\\beta=D_{\\mathrm A}/D_{\\mathrm B}' }, ' = ' + sig(Math.pow(10, lgA - lgB), 2) + '，不随 pH 变。']);
    }
  };
  setMode('multi');
});

W('c12-drill-extraction', function (el, Plot) {
  const T = Plot.sciTex;
  const pctAns = f => 100 * (1 - f);
  Plot.drill(el, () => {
    const kind = Plot.pick(['single', 'multi', 'times', 'findD', 'acid', 'chelate']);
    if (kind === 'single') {
      const D = Plot.pick([2.5, 4.0, 8.0, 15, 25, 40, 60]), Vw = Plot.pick([25, 50, 100]), Vo = Plot.pick([10, 20, 25, 50]);
      const E = D / (D + Vw / Vo);
      return {
        q: [{ tex: Vw + '\\,\\mathrm{mL}' }, ' 水溶液中的某溶质用 ', { tex: Vo + '\\,\\mathrm{mL}' }, ' 有机溶剂萃取一次，分配比 ', { tex: 'D=' + D }, '。萃取率是百分之几？'],
        ans: 100 * E, abs: 0.1, unit: '%',
        sol: [{ tex: 'E=\\dfrac{D}{D+V_{\\mathrm w}/V_{\\mathrm o}}=\\dfrac{' + D + '}{' + D + '+' + Vw + '/' + Vo + '}=' + (100 * E).toFixed(1) + '\\%' }, '。']
      };
    }
    if (kind === 'multi') {
      const D = Plot.pick([2, 3, 5, 8, 10, 20]), Vw = Plot.pick([50, 100]), Vo = Plot.pick([10, 20, 25]), n = Plot.pick([2, 3, 4]);
      const q = Vw / (D * Vo + Vw), f = Math.pow(q, n);
      return {
        q: [{ tex: Vw + '\\,\\mathrm{mL}' }, ' 水溶液中的某溶质，每次用 ', { tex: Vo + '\\,\\mathrm{mL}' }, ' 新鲜有机溶剂萃取，共萃取 ' + n + ' 次，', { tex: 'D=' + D }, '。水相中还剩原有溶质的百分之几？'],
        ans: 100 * f, tol: 0.02, unit: '%',
        sol: [{ tex: '\\dfrac{m_' + n + '}{m_0}=\\left(\\dfrac{' + Vw + '}{' + D + '\\times' + Vo + '+' + Vw + '}\\right)^' + n + '=' + q.toPrecision(3) + '^' + n + '=' + T(f, 3) + '=' + T(100 * f, 3) + '\\%' }, '，总萃取率 ' + pctAns(f).toFixed(2) + '%。']
      };
    }
    if (kind === 'times') {
      let D, Vw, Vo, t, q, nx;
      do {
        D = Plot.pick([2, 3, 4, 5, 6, 10]); Vw = Plot.pick([50, 100]); Vo = Plot.pick([10, 20, 25]); t = Plot.pick([99, 99.9]);
        q = Vw / (D * Vo + Vw); nx = Math.log(1 - t / 100) / Math.log(q);
      } while (nx > 15 || Math.abs(nx - Math.round(nx)) < 0.03);
      const n = Math.ceil(nx), rem = t === 99 ? '0.010' : '0.0010';   // written out: 1 − 99.9/100 is 0.000999…9 in floating point and came out as 10.0×10⁻⁴
      return {
        q: [{ tex: Vw + '\\,\\mathrm{mL}' }, ' 水溶液中的某溶质，', { tex: 'D=' + D }, '，每次用 ', { tex: Vo + '\\,\\mathrm{mL}' }, ' 有机溶剂萃取。要使总萃取率达到 ' + t + '%，至少萃取几次？'],
        ans: n, abs: 0.01, unit: '次',
        sol: ['每次水相剩下 ', { tex: 'q=\\dfrac{' + Vw + '}{' + D + '\\times' + Vo + '+' + Vw + '}=' + q.toPrecision(3) }, '。要求 ', { tex: 'q^n\\le' + rem }, '，', '\n', { tex: 'n\\ge\\dfrac{\\lg ' + rem + '}{\\lg ' + q.toPrecision(3) + '}=' + nx.toFixed(2) }, '，取整为 ' + n + ' 次。']
      };
    }
    if (kind === 'findD') {
      const Vw = Plot.pick([50, 100]), Vo = Plot.pick([10, 20, 25]), m0 = Plot.pick([10.0, 20.0, 40.0]), frac = Plot.pick([0.08, 0.12, 0.20, 0.25, 0.35, 0.50]);
      const m1 = +(m0 * frac).toPrecision(3), D = ((m0 - m1) / Vo) / (m1 / Vw);
      return {
        q: [{ tex: Vw + '\\,\\mathrm{mL}' }, ' 水溶液含某溶质 ', { tex: m0.toFixed(1) + '\\,\\mathrm{mg}' }, '，用 ', { tex: Vo + '\\,\\mathrm{mL}' }, ' 有机溶剂萃取一次后，测得水相中还剩 ', { tex: m1 + '\\,\\mathrm{mg}' }, '。求分配比。'],
        ans: D, tol: 0.02, unit: '',
        sol: [{ tex: 'D=\\dfrac{c_{\\mathrm o}}{c_{\\mathrm w}}=\\dfrac{(' + m0.toFixed(1) + '-' + m1 + ')/' + Vo + '}{' + m1 + '/' + Vw + '}=' + D.toPrecision(3) }, '。两相的浓度要各用各的体积。']
      };
    }
    if (kind === 'acid') {
      const KD = Plot.pick([20, 50, 80, 120]), Ka = Plot.pick([1.0e-4, 2.0e-5, 1.0e-5, 5.0e-6]), pH = Plot.pick([2, 3, 4, 5, 6]);
      const H = Math.pow(10, -pH), D = KD * H / (H + Ka);
      return {
        q: ['某有机弱酸 HA 在有机溶剂和水之间的分配系数 ', { tex: 'K_{\\mathrm D}=' + KD }, '，', { tex: 'K_{\\mathrm a}=' + T(Ka, 2) }, '，它在有机相中只以 HA 分子存在。水相 pH 为 ' + pH + '.0 时，分配比是多少？'],
        ans: D, tol: 0.02, unit: '',
        sol: [{ tex: 'D=\\dfrac{K_{\\mathrm D}[\\mathrm{H^+}]}{[\\mathrm{H^+}]+K_{\\mathrm a}}=\\dfrac{' + KD + '\\times' + T(H, 2) + '}{' + T(H, 2) + '+' + T(Ka, 2) + '}=' + T(D, 3) }, '。']
      };
    }
    const nz = Plot.pick([2, 3]), lgK = Plot.pick([-1, -3, -5, -7]), HL = Plot.pick([0.010, 0.10]);
    const half = -lgK / nz - Math.log10(HL), d = Plot.pick([-0.5, -0.3, 0.2, 0.4, 0.5]), pH = +(half + d).toFixed(2);
    const lgD = lgK + nz * Math.log10(HL) + nz * pH, D = Math.pow(10, lgD), E = D / (D + 1);
    return {
      q: ['某 ' + nz + ' 价金属离子用螯合剂 HL 的有机溶液萃取，两相体积相等，', { tex: '\\lg K_{\\mathrm{ex}}=' + lgK }, '，', { tex: '[\\mathrm{HL}]_{\\mathrm o}=' + HL.toFixed(3).replace(/0+$/, '') + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。水相 pH 为 ' + pH + ' 时，萃取率是百分之几？'],
      ans: 100 * E, abs: 0.1, unit: '%',
      sol: [{ tex: '\\lg D=\\lg K_{\\mathrm{ex}}+n\\lg[\\mathrm{HL}]_{\\mathrm o}+n\\,\\mathrm{pH}=' + lgK + (nz * Math.log10(HL) < 0 ? '' : '+') + (nz * Math.log10(HL)).toFixed(0) + '+' + nz + '\\times' + pH + '=' + lgD.toFixed(2) }, '，', { tex: 'D=' + T(D, 3) }, '。', '\n', { tex: 'E=\\dfrac{D}{D+1}=' + (100 * E).toFixed(1) + '\\%' }, '。']
    };
  });
});
