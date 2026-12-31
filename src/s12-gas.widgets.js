W('c1-partial-pressure', function (el, Plot) {
  const R = 8.314;
  let nA = 0.10, nB = 0.35, V = 3.0, T = 298.15, onA = true, onB = true;
  const p = Plot.make(el, { x: [0, 10], y: [0, 6], height: 290, axes: false, grid: false });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  // fixed pseudo-random positions in the unit square, so the dots stay put while a slider moves
  let seed = 20231;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pts = []; for (let i = 0; i < 160; i++) pts.push([rnd(), rnd()]);
  const sA = ctl.slider({ label: 'A 的物质的量', min: 0.01, max: 0.40, step: 0.01, value: nA, fmt: v => v.toFixed(2) + ' mol' }, v => { nA = v; p.redraw(); });
  const sB = ctl.slider({ label: 'B 的物质的量', min: 0.01, max: 0.40, step: 0.01, value: nB, fmt: v => v.toFixed(2) + ' mol' }, v => { nB = v; p.redraw(); });
  const sV = ctl.slider({ label: '容器体积', min: 2, max: 8, step: 0.1, value: V, fmt: v => v.toFixed(1) + ' L' }, v => { V = v; p.redraw(); });
  const sT = ctl.slider({ label: '温度', min: 273.15, max: 373.15, step: 1, value: T, fmt: v => v.toFixed(0) + ' K' }, v => { T = v; p.redraw(); });
  ctl.check('容器里有 A', true, v => { onA = v; p.redraw(); });
  ctl.check('容器里有 B', true, v => { onB = v; p.redraw(); });
  ctl.button('例 1-2 反应前（A 氧气，B 氢气）', () => { nA = 0.10; nB = 0.35; V = 3.0; T = 298.15; sA.set(nA); sB.set(nB); sV.set(V); sT.set(T); p.redraw(); });
  p.draw = g => {
    const x0 = 0.3, y0 = 0.45, h = 5.0, w = 0.74 * V;
    g.rect(x0, y0, w, h, { fill: g.c.grid, alpha: 0.3, stroke: g.c.ink2, width: 2 });
    const kA = onA ? Math.max(1, Math.round(nA * 160)) : 0, kB = onB ? Math.max(1, Math.round(nB * 160)) : 0;
    for (let i = 0; i < kA; i++) g.dot(x0 + 0.12 + pts[i][0] * (w - 0.24), y0 + 0.15 + pts[i][1] * (h - 0.3), { color: g.c.blue, r: 3.2 });
    for (let i = 0; i < kB; i++) g.dot(x0 + 0.12 + pts[80 + i][0] * (w - 0.24), y0 + 0.15 + pts[80 + i][1] * (h - 0.3), { color: g.c.orange, r: 3.2 });
    const pA = onA ? nA * R * T / V : 0, pB = onB ? nB * R * T / V : 0, tot = pA + pB;
    const top = [100, 200, 400, 800, 1600].find(v => v >= tot * 1.02) || 1600;
    // pressure bar with its own little axis
    const bx = 7.75, bw = 1.25, s = h / top;
    g.line(bx - 0.1, y0, bx - 0.1, y0 + h, { color: g.c.muted, width: 1.5 });
    for (let k = 0; k <= 4; k++) {
      const v = top * k / 4;
      g.line(bx - 0.22, y0 + v * s, bx - 0.1, y0 + v * s, { color: g.c.muted, width: 1.5 });
      g.text(bx - 0.3, y0 + v * s, String(v), { align: 'right', color: g.c.muted, size: 12 });
    }
    g.text(bx - 0.1, y0 + h, 'kPa', { dy: -12, dx: -2, align: 'right', color: g.c.muted, size: 12 });   // right-aligned, so the 总压 label can come up to the top of the bar without running into it
    if (pA > 0) g.rect(bx, y0, bw, pA * s, { fill: g.c.blue, alpha: 0.75 });
    if (pB > 0) g.rect(bx, y0 + pA * s, bw, pB * s, { fill: g.c.orange, alpha: 0.75 });
    g.line(bx, y0 + tot * s, bx + bw, y0 + tot * s, { color: g.c.ink, width: 2 });
    g.text(bx, y0 + tot * s, '总压 ' + tot.toFixed(0), { dy: -11, align: 'left', size: 12.5 });
    const parts = [];
    if (onA) parts.push({ tex: 'p_{\\mathrm A}=\\dfrac{n_{\\mathrm A}RT}{V}=' + pA.toFixed(1) + '\\,\\mathrm{kPa}' });
    if (onA && onB) parts.push('，');
    if (onB) parts.push({ tex: 'p_{\\mathrm B}=\\dfrac{n_{\\mathrm B}RT}{V}=' + pB.toFixed(1) + '\\,\\mathrm{kPa}' });
    if (onA && onB) {
      const xA = nA / (nA + nB);
      parts.push('，总压 ' + tot.toFixed(1) + ' kPa。', '\n', 'A 的摩尔分数是 ' + xA.toFixed(3) + '，乘以总压得 ' + (xA * tot).toFixed(1) + ' kPa，和上面按定义算的分压相同。');
    } else if (onA || onB) {
      parts.push('。容器里只剩一种气体，压力表读到的就是它的分压，数值和另一种气体还在的时候一样。');
    } else parts.push('容器抽空了，压力为零。');
    out.html(parts);
  };
  p.redraw();
});

W('c1-drill-gas', function (el, Plot) {
  const R = 8.314;
  const gases = [['CO_2', '二氧化碳', 44.01], ['O_2', '氧气', 32.00], ['N_2', '氮气', 28.01], ['CH_4', '甲烷', 16.04], ['H_2', '氢气', 2.016]];
  const water = { 15: 1.71, 20: 2.33, 25: 3.17, 30: 4.24, 35: 5.63 };
  Plot.drill(el, () => {
    const kind = Plot.pick(['mass', 'molar', 'partial', 'water']);
    const t = Plot.pick([15, 20, 25, 30, 35]), T = t + 273.15;
    if (kind === 'mass') {
      const gs = Plot.pick(gases), P = Plot.pick([95.0, 98.0, 100.0, 101.3, 105.0]), V = Plot.pick([150, 250, 400, 500, 750]);
      const m = P * (V / 1000) * gs[2] / (R * T);
      return {
        q: ['在 ', { tex: t + '\\,{}^\\circ\\mathrm{C}' }, '、', { tex: P.toFixed(1) + '\\,\\mathrm{kPa}' }, ' 下收集到 ', { tex: V + '\\,\\mathrm{mL}' }, ' ' + gs[1] + '（', { tex: 'M=' + gs[2] + '\\,\\mathrm{g\\cdot mol^{-1}}' }, '）。这些气体的质量是多少？'],
        ans: m, tol: 0.02, unit: 'g',
        sol: [{ tex: 'm=\\dfrac{pVM}{RT}=\\dfrac{' + P.toFixed(1) + '\\times' + (V / 1000).toFixed(3) + '\\times' + gs[2] + '}{8.314\\times' + T.toFixed(2) + '}=' + m.toPrecision(3) + '\\,\\mathrm{g}' }, '。', '\n', '毫升要先换成升，摄氏度要先换成开尔文。']
      };
    }
    if (kind === 'molar') {
      const M0 = Plot.pick([16.04, 28.01, 32.00, 44.01, 64.06, 70.90]), P = Plot.pick([98.0, 100.0, 101.3]);
      const rhoS = (P * M0 / (R * T)).toPrecision(3), rho = +rhoS, M = rho * R * T / P;
      return {
        q: ['某气体在 ', { tex: t + '\\,{}^\\circ\\mathrm{C}' }, '、', { tex: P.toFixed(1) + '\\,\\mathrm{kPa}' }, ' 下的密度是 ', { tex: rhoS + '\\,\\mathrm{g\\cdot L^{-1}}' }, '。求它的摩尔质量。'],
        ans: M, tol: 0.02, unit: 'g·mol⁻¹',
        sol: ['由 ', { tex: 'pM=\\rho RT' }, '，', { tex: 'M=\\dfrac{\\rho RT}{p}=\\dfrac{' + rhoS + '\\times8.314\\times' + T.toFixed(2) + '}{' + P.toFixed(1) + '}=' + M.toPrecision(3) + '\\,\\mathrm{g\\cdot mol^{-1}}' }, '。']
      };
    }
    if (kind === 'partial') {
      const a = Plot.pick([0.20, 0.30, 0.50, 0.78]), b = Plot.pick([0.10, 0.21, 0.25, 0.40]), c = Plot.pick([0.05, 0.10, 0.15]), P = Plot.pick([100, 150, 200, 500]);
      const x = b / (a + b + c), pb = x * P;
      return {
        q: ['某容器里有 ', { tex: a.toFixed(2) + '\\,\\mathrm{mol}' }, ' 氮气、', { tex: b.toFixed(2) + '\\,\\mathrm{mol}' }, ' 氧气和 ', { tex: c.toFixed(2) + '\\,\\mathrm{mol}' }, ' 二氧化碳，总压为 ', { tex: P + '\\,\\mathrm{kPa}' }, '。氧气的分压是多少？'],
        ans: pb, tol: 0.02, unit: 'kPa',
        sol: ['氧气的摩尔分数 ', { tex: 'x(\\mathrm{O_2})=\\dfrac{' + b.toFixed(2) + '}{' + a.toFixed(2) + '+' + b.toFixed(2) + '+' + c.toFixed(2) + '}=' + x.toFixed(4) }, '，', '\n', '分压 ', { tex: 'p(\\mathrm{O_2})=x(\\mathrm{O_2})\\,p=' + x.toFixed(4) + '\\times' + P + '=' + pb.toPrecision(3) + '\\,\\mathrm{kPa}' }, '。这一步用不着温度和体积。']
      };
    }
    const P = Plot.pick([98.6, 100.0, 101.3, 102.5]), V = Plot.pick([120, 180, 250, 320, 450]), pw = water[t];
    const n = (P - pw) * V / (R * T); // kPa·mL / (kPa·L·mol⁻¹) = mmol
    return {
      q: ['用排水法在 ', { tex: t + '\\,{}^\\circ\\mathrm{C}' }, '、大气压 ', { tex: P.toFixed(1) + '\\,\\mathrm{kPa}' }, ' 下收集到 ', { tex: V + '\\,\\mathrm{mL}' }, ' 氢气，集气瓶内外水面相平。这个温度下水的饱和蒸气压是 ', { tex: pw.toFixed(2) + '\\,\\mathrm{kPa}' }, '。收集到的氢气是多少毫摩尔？'],
      ans: n, tol: 0.02, unit: 'mmol',
      sol: ['先扣掉水蒸气：', { tex: 'p(\\mathrm{H_2})=' + P.toFixed(1) + '-' + pw.toFixed(2) + '=' + (P - pw).toFixed(2) + '\\,\\mathrm{kPa}' }, '。', '\n', { tex: 'n=\\dfrac{pV}{RT}=\\dfrac{' + (P - pw).toFixed(2) + '\\times' + (V / 1000).toFixed(3) + '}{8.314\\times' + T.toFixed(2) + '}=' + (n / 1000).toPrecision(3) + '\\,\\mathrm{mol}=' + n.toPrecision(3) + '\\,\\mathrm{mmol}' }, '。', '\n', '不扣水蒸气的话，结果会偏大 ' + (pw / (P - pw) * 100).toFixed(1) + '%。']
    };
  });
});
