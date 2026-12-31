W('c1-vapor-curves', function (el, Plot) {
  const MA = 0.018015, KF = 1.86, KB = 0.512, PEXT = 101.325;
  // saturation pressure in Pa (T in K): liquid water after Wagner and Pruss, ice after Murphy and Koop
  const wag = T => { const Tc = 647.096, t = 1 - T / Tc; return 22.064e6 * Math.exp(Tc / T * (-7.85951783 * t + 1.84408259 * Math.pow(t, 1.5) - 11.7866497 * Math.pow(t, 3) + 22.6807411 * Math.pow(t, 3.5) - 15.9618719 * Math.pow(t, 4) + 1.80122502 * Math.pow(t, 7.5))); };
  const iceP = T => Math.exp(9.550426 - 5723.265 / T + 3.53068 * Math.log(T) - 0.00728332 * T);
  // rescaled by less than 0.1 % so that in the figure pure water freezes at exactly 0 °C and boils at exactly 100 °C under 101.325 kPa
  const kF = iceP(273.15) / wag(273.15), kB = PEXT * 1000 / wag(373.15);
  const waterF = t => wag(t + 273.15) * kF;          // Pa, used near 0 °C
  const ice = t => iceP(t + 273.15);                 // Pa
  const waterB = t => wag(t + 273.15) * kB / 1000;   // kPa, used near 100 °C
  const views = { f: { x: [-9.6, 2.7], y: [245, 735] }, b: { x: [94.85, 104.3], y: [80.1, 123.5] } };
  let view = 'f', b = 1.0;
  const p = Plot.make(el, { x: views.f.x, y: views.f.y, height: 340, axes: false, grid: false });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  ctl.select({ label: '看哪一段', options: [['f', '凝固点附近（0 ℃）'], ['b', '沸点附近（100 ℃）']], value: 'f' }, v => { view = v === 'b' ? 'b' : 'f'; p.setView(views[view].x, views[view].y); });
  ctl.slider({ label: '溶质的质量摩尔浓度 b', min: 0, max: 3, step: 0.05, value: b, fmt: v => v.toFixed(2) + ' mol/kg' }, v => { b = v; p.redraw(); });
  const root = (f, lo, hi) => { for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; } return (lo + hi) / 2; };
  const frame = (g, X0, X1, Y0, Y1, xt, yt, xl, yl) => {
    xt.forEach(x => g.line(x, Y0, x, Y1, { color: g.c.grid, width: 1 }));
    yt.forEach(y => g.line(X0, y, X1, y, { color: g.c.grid, width: 1 }));
    g.line(X0, Y0, X1, Y0, { color: g.c.muted, width: 1.5 });
    g.line(X0, Y0, X0, Y1, { color: g.c.muted, width: 1.5 });
    xt.forEach(x => g.text(x, Y0, String(x), { dy: 12, align: 'center', color: g.c.muted, size: 12, halo: false }));
    yt.forEach(y => g.text(X0, y, String(y), { dx: -6, align: 'right', color: g.c.muted, size: 12, halo: false }));
    g.text(X1, Y0, xl, { dy: 28, align: 'right', color: g.c.muted, size: 12, halo: false });
    g.text(X0, Y1, yl, { dy: -11, dx: -4, align: 'left', color: g.c.muted, size: 12, halo: false });
  };
  p.draw = g => {
    const xB = b * MA / (1 + b * MA);
    const perPx = 1 / (p.toPx(1, 0)[0] - p.toPx(0, 0)[0]);   // degrees per pixel: labels are set against the curve at their far end, so a rising curve cannot run through them
    if (view === 'f') {
      frame(g, -8, 2, 300, 700, [-8, -6, -4, -2, 0, 2], [300, 400, 500, 600, 700], '温度 / ℃', '蒸气压 / Pa');
      const sol = t => waterF(t) * (1 - xB);
      g.fn(ice, { color: g.c.green, width: 2.5, from: -8, to: 0 });
      g.fn(waterF, { color: g.c.blue, width: 2, from: -8, to: 0, dash: true });
      g.fn(waterF, { color: g.c.blue, width: 2.5, from: 0, to: 1.95 });
      g.fn(sol, { color: g.c.red, width: 2.5, from: -8, to: 1.95 });
      const tf = b > 0 ? root(t => sol(t) - ice(t), -40, 0) : 0, pf = ice(tf);
      g.line(tf, 300, tf, pf, { color: g.c.red, width: 1.5, dash: true });
      g.line(0, 300, 0, ice(0), { color: g.c.blue, width: 1.5, dash: true });
      if (tf < -0.25) g.arrow(0, 322, tf, 322, { color: g.c.ink, width: 1.5, head: 7 });
      g.dot(0, ice(0), { color: g.c.blue, r: 5 });
      g.dot(tf, pf, { color: g.c.red, r: 5 });
      g.text(-6.6, ice(-6.6), '冰', { color: g.c.green, dy: 13 });
      g.text(-7.8, waterF(-7.8 + 46 * perPx), '过冷水', { color: g.c.blue, base: 'bottom', dy: -4 });
      g.text(1.9, waterF(1.9), '纯水', { color: g.c.blue, align: 'right', dy: -6, dx: -22 });
      if (b >= 0.5) g.text(1.9, sol(1.9 - 32 * perPx), '溶液', { color: g.c.red, align: 'right', base: 'top', dy: 5 });
      const dT = -tf;
      out.html(['b = ' + b.toFixed(2) + ' mol·kg⁻¹，溶质的摩尔分数 ', { tex: 'x_{\\mathrm B}=' + xB.toFixed(4) }, '。0 ℃ 时溶液的蒸气压比纯水低 ' + (waterF(0) * xB).toFixed(1) + ' Pa。', '\n', '红线和绿线交在 ' + (tf < -0.004 ? '−' + dT.toFixed(2) : '0.00') + ' ℃，凝固点降低 ' + dT.toFixed(2) + ' K；按 ', { tex: 'K_{\\mathrm f}b' }, ' 算是 ' + (KF * b).toFixed(2) + ' K。']);
    } else {
      frame(g, 96, 104, 85, 120, [96, 98, 100, 102, 104], [90, 100, 110, 120], '温度 / ℃', '蒸气压 / kPa');
      const sol = t => waterB(t) * (1 - xB);
      g.line(96, PEXT, 104, PEXT, { color: g.c.muted, width: 1.5, dash: true });
      g.text(96.15, PEXT, '外压 101.325 kPa', { color: g.c.muted, dy: -9, size: 12 });
      g.fn(waterB, { color: g.c.blue, width: 2.5, from: 96, to: 104 });
      g.fn(sol, { color: g.c.red, width: 2.5, from: sol(96) >= 85 ? 96 : root(t => sol(t) - 85, 96, 104), to: 104 });   // a concentrated solution starts below the frame: the curve begins where it enters it
      const tb = b > 0 ? root(t => sol(t) - PEXT, 100, 120) : 100;
      g.line(100, 85, 100, PEXT, { color: g.c.blue, width: 1.5, dash: true });
      g.line(tb, 85, tb, PEXT, { color: g.c.red, width: 1.5, dash: true });
      if (tb > 100.25) g.arrow(100, 87, tb, 87, { color: g.c.ink, width: 1.5, head: 7 });
      g.dot(100, PEXT, { color: g.c.blue, r: 5 });
      g.dot(tb, PEXT, { color: g.c.red, r: 5 });
      g.text(103.9, waterB(103.9), '纯水', { color: g.c.blue, align: 'right', dy: -4, dx: -16 });
      if (b >= 0.5) g.text(103.9, sol(103.9 - 32 * perPx), '溶液', { color: g.c.red, align: 'right', base: 'top', dy: 5 });
      out.html(['b = ' + b.toFixed(2) + ' mol·kg⁻¹，溶质的摩尔分数 ', { tex: 'x_{\\mathrm B}=' + xB.toFixed(4) }, '。100 ℃ 时溶液的蒸气压比纯水低 ' + (PEXT * xB).toFixed(2) + ' kPa。', '\n', '红线在 ' + tb.toFixed(2) + ' ℃ 碰到外压线，沸点升高 ' + (tb - 100).toFixed(2) + ' K；按 ', { tex: 'K_{\\mathrm b}b' }, ' 算是 ' + (KB * b).toFixed(2) + ' K。']);
    }
  };
  p.redraw();
});

W('c1-drill-solution', function (el, Plot) {
  const R = 8.314;
  const acids = [['浓盐酸', 'HCl', 36.46, 37, 1.19], ['浓硫酸', 'H_2SO_4', 98.08, 98, 1.84], ['浓硝酸', 'HNO_3', 63.01, 68, 1.41], ['浓氨水', 'NH_3', 17.03, 28, 0.90], ['浓磷酸', 'H_3PO_4', 98.00, 85, 1.69]];
  const solutes = [['尿素', 60.06], ['葡萄糖', 180.2], ['蔗糖', 342.3], ['甘油', 92.09], ['乙二醇', 62.07]];
  Plot.drill(el, () => {
    const kind = Plot.pick(['conc', 'shift', 'shift', 'ion', 'molar', 'pi', 'mpi']);
    if (kind === 'conc') {
      const a = Plot.pick(acids), c = 1000 * a[4] * a[3] / 100 / a[2];
      return {
        q: ['市售' + a[0] + '的质量分数是 ' + a[3] + '%，密度是 ', { tex: a[4].toFixed(2) + '\\,\\mathrm{g\\cdot mL^{-1}}' }, '。求 ', { tex: 'c(\\mathrm{' + a[1] + '})' }, '。已知 ', { tex: 'M(\\mathrm{' + a[1] + '})=' + a[2] + '\\,\\mathrm{g\\cdot mol^{-1}}' }, '。'],
        ans: c, tol: 0.02, unit: 'mol·L⁻¹',
        sol: ['取 1 L 溶液，质量 ' + (1000 * a[4]).toFixed(0) + ' g，其中溶质 ', { tex: (1000 * a[4]).toFixed(0) + '\\times' + (a[3] / 100).toFixed(2) + '=' + (10 * a[4] * a[3]).toFixed(0) + '\\,\\mathrm g' }, '。', '\n', { tex: 'c=\\dfrac{' + (10 * a[4] * a[3]).toFixed(0) + '}{' + a[2] + '}=' + c.toPrecision(3) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。']
      };
    }
    if (kind === 'shift') {
      const s = Plot.pick(solutes), mA = Plot.pick([50.0, 100.0, 200.0, 250.0]), bT = Plot.pick([0.05, 0.08, 0.10, 0.15, 0.20, 0.30]);
      const mB = +(bT * s[1] * mA / 1000).toPrecision(3), b = mB / s[1] / (mA / 1000);
      const up = Math.random() < 0.4, K = up ? 0.512 : 1.86, dT = K * b;
      return {
        q: ['把 ', { tex: mB + '\\,\\mathrm g' }, ' ' + s[0] + '（', { tex: 'M=' + s[1] + '\\,\\mathrm{g\\cdot mol^{-1}}' }, '）溶于 ', { tex: mA.toFixed(1) + '\\,\\mathrm g' }, ' 水中。溶液的' + (up ? '沸点比纯水升高' : '凝固点比纯水降低') + '多少？水的 ', { tex: (up ? 'K_{\\mathrm b}' : 'K_{\\mathrm f}') + '=' + K + '\\,\\mathrm{K\\cdot kg\\cdot mol^{-1}}' }, '。'],
        ans: dT, tol: 0.03, unit: 'K',
        sol: [{ tex: 'b=\\dfrac{' + mB + '/' + s[1] + '}{' + (mA / 1000).toFixed(4) + '}=' + b.toPrecision(3) + '\\,\\mathrm{mol\\cdot kg^{-1}}' }, '，', '\n', { tex: (up ? '\\Delta T_{\\mathrm b}=K_{\\mathrm b}b=' : '\\Delta T_{\\mathrm f}=K_{\\mathrm f}b=') + K + '\\times' + b.toPrecision(3) + '=' + dT.toPrecision(3) + '\\,\\mathrm K' }, '。分母是溶剂的质量，单位要换成千克。']
      };
    }
    if (kind === 'ion') {
      const e = Plot.pick([['NaCl', 'NaCl', 2, '\\mathrm{Na^+}\\text{ 和 }\\mathrm{Cl^-}'], ['KNO_3', 'KNO₃', 2, '\\mathrm{K^+}\\text{ 和 }\\mathrm{NO_3^-}'], ['CaCl_2', 'CaCl₂', 3, '\\mathrm{Ca^{2+}}\\text{ 和 }2\\,\\mathrm{Cl^-}'], ['Na_2SO_4', 'Na₂SO₄', 3, '2\\,\\mathrm{Na^+}\\text{ 和 }\\mathrm{SO_4^{2-}}']]);
      const b = Plot.pick([0.010, 0.020, 0.050, 0.10]), dT = e[2] * 1.86 * b;
      return {
        q: ['按完全解离估算：', { tex: b.toFixed(3) + '\\,\\mathrm{mol\\cdot kg^{-1}}' }, ' 的 ', { tex: '\\mathrm{' + e[0] + '}' }, ' 水溶液，凝固点比纯水降低多少？水的 ', { tex: 'K_{\\mathrm f}=1.86\\,\\mathrm{K\\cdot kg\\cdot mol^{-1}}' }, '。'],
        ans: dT, tol: 0.03, unit: 'K',
        sol: ['一个化学式单元解离成 ', { tex: e[3] }, '，共 ' + e[2] + ' 个粒子，取 ', { tex: 'i=' + e[2] }, '。', '\n', { tex: '\\Delta T_{\\mathrm f}=iK_{\\mathrm f}b=' + e[2] + '\\times1.86\\times' + b.toFixed(3) + '=' + dT.toPrecision(3) + '\\,\\mathrm K' }, '。实测值会略小一些，因为离子之间互相牵制，i 不到整数。']
      };
    }
    if (kind === 'molar') {
      const benz = Math.random() < 0.4, K = benz ? 5.12 : 1.86, M0 = Plot.pick([58, 92, 128, 154, 180, 228, 342]);
      const mA = Plot.pick([50.0, 100.0, 150.0]), mB = Plot.pick([1.00, 2.00, 2.50, 5.00]);
      const dT = +(K * mB / M0 / (mA / 1000)).toPrecision(3), M = K * mB / ((mA / 1000) * dT);
      return {
        q: ['把 ', { tex: mB.toFixed(2) + '\\,\\mathrm g' }, ' 某非电解质溶于 ', { tex: mA.toFixed(1) + '\\,\\mathrm g' }, ' ' + (benz ? '苯' : '水') + '中，测得凝固点降低了 ', { tex: dT + '\\,\\mathrm K' }, '。求它的摩尔质量。' + (benz ? '苯' : '水') + '的 ', { tex: 'K_{\\mathrm f}=' + K + '\\,\\mathrm{K\\cdot kg\\cdot mol^{-1}}' }, '。'],
        ans: M, tol: 0.03, unit: 'g·mol⁻¹',
        sol: [{ tex: 'M=\\dfrac{K_{\\mathrm f}\\,m_{\\mathrm B}}{m_{\\mathrm A}\\,\\Delta T_{\\mathrm f}}=\\dfrac{' + K + '\\times' + mB.toFixed(2) + '}{' + (mA / 1000).toFixed(4) + '\\times' + dT + '}=' + M.toPrecision(3) + '\\,\\mathrm{g\\cdot mol^{-1}}' }, '。']
      };
    }
    const t = Plot.pick([20, 25, 37]), T = t + 273.15;
    if (kind === 'pi') {
      const c = Plot.pick([0.010, 0.020, 0.050, 0.10, 0.15, 0.20, 0.28]), Pi = c * R * T;
      return {
        q: [{ tex: t + '\\,{}^\\circ\\mathrm{C}' }, ' 时，', { tex: c + '\\,\\mathrm{mol\\cdot L^{-1}}' }, ' 蔗糖溶液的渗透压是多少？'],
        ans: Pi, tol: 0.02, unit: 'kPa',
        sol: [{ tex: '\\Pi=cRT=' + c + '\\times8.314\\times' + T.toFixed(2) + '=' + Pi.toPrecision(3) + '\\,\\mathrm{kPa}' }, '。浓度用 mol·L⁻¹、R 取 8.314 时，结果的单位是 kPa。']
      };
    }
    const M0 = Plot.pick([1.2e4, 2.5e4, 4.0e4, 6.8e4, 1.5e5]), m = Plot.pick([1.0, 2.0, 5.0]), V = Plot.pick([100, 250, 500]);
    const Pi = +(m / M0 / (V / 1000) * R * T * 1000).toPrecision(3), M = m * R * T / (Pi / 1000 * V / 1000); // Pi in Pa
    return {
      q: [{ tex: V + '\\,\\mathrm{mL}' }, ' 溶液中含有某种蛋白质 ', { tex: m.toFixed(1) + '\\,\\mathrm g' }, '，', { tex: t + '\\,{}^\\circ\\mathrm{C}' }, ' 时测得渗透压为 ', { tex: Pi + '\\,\\mathrm{Pa}' }, '。求这种蛋白质的摩尔质量。'],
      ans: M, tol: 0.03, unit: 'g·mol⁻¹',
      sol: ['渗透压换成 kPa，体积换成 L：', { tex: 'M=\\dfrac{mRT}{\\Pi V}=\\dfrac{' + m.toFixed(1) + '\\times8.314\\times' + T.toFixed(2) + '}{' + +(Pi / 1000).toPrecision(3) + '\\times' + (V / 1000) + '}=' + Plot.sciTex(M, 3) + '\\,\\mathrm{g\\cdot mol^{-1}}' }, '。']
    };
  });
});
