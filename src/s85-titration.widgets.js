// EDTA data used throughout section 8.5 (pKa of H6Y2+ and lgK(MY)); keep in step with the tables in s85-titration.sec
const C8_PKA = [0.90, 1.60, 2.00, 2.67, 6.16, 10.26];
const C8_METALS = [['Mg', 'Mg^{2+}', 8.70], ['Ca', 'Ca^{2+}', 10.69], ['Mn', 'Mn^{2+}', 13.87], ['Fe²⁺', 'Fe^{2+}', 14.32], ['Al', 'Al^{3+}', 16.3], ['Zn', 'Zn^{2+}', 16.50], ['Pb', 'Pb^{2+}', 18.04], ['Cu', 'Cu^{2+}', 18.80], ['Hg', 'Hg^{2+}', 21.7], ['Fe³⁺', 'Fe^{3+}', 25.1], ['Bi', 'Bi^{3+}', 27.94]];
// terms of alpha_Y(H): 1, [H]/Ka6, [H]^2/(Ka6Ka5), ..., in log10 form
// highest pH at which each ion is still titrated without hydrolysis getting in the way (used by the drill only)
const C8_PHMAX = { 'Mg': 10, 'Ca': 12, 'Mn': 8, 'Fe²⁺': 6, 'Al': 6, 'Zn': 6, 'Pb': 6, 'Cu': 5, 'Hg': 6, 'Fe³⁺': 2, 'Bi': 2 };
function c8Terms(pH) {
  const t = [0]; let s = 0;
  for (let i = 0; i < 6; i++) { s += C8_PKA[5 - i]; t.push(s - (i + 1) * pH); }
  return t;   // log10 of each term
}
function c8LgAlpha(pH) {
  const t = c8Terms(pH), m = Math.max.apply(null, t);
  return m + Math.log10(t.reduce((a, x) => a + Math.pow(10, x - m), 0));
}
function c8MinPH(target) {   // pH where lg alpha = target (alpha falls monotonically with pH)
  if (target <= c8LgAlpha(14)) return null;
  let lo = -2, hi = 14;
  for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (c8LgAlpha(m) > target) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

W('c8-alpha-y', function (el, Plot) {
  let pH = 5.0, mi = 5, lgc = -2;
  const narrow = (el.clientWidth || 800) < 520;   // narrow: room on the left so the y tick numbers sit outside the axis, clear of the steep start of the curve
  const p = Plot.make(el, { x: narrow ? [-2, 15.5] : [-0.8, 14.9], y: [-2.5, 25.5], height: 380, xlabel: 'pH', ylabel: 'lg αY(H)', xstep: 2, ystep: 4 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  ctl.select({ label: '金属离子', value: String(mi), options: C8_METALS.map((m, i) => [String(i), m[0] + '（lgK = ' + m[2] + '）']) }, v => { mi = +v; p.redraw(); });
  ctl.slider({ label: 'pH', min: 0, max: 14, step: 0.05, value: pH, fmt: v => v.toFixed(2) }, v => { pH = v; p.redraw(); });
  ctl.slider({ label: '计量点浓度 c_sp', min: -3, max: -1, step: 0.05, value: lgc, fmt: v => Plot.fmt(Math.pow(10, v), 3) + ' mol/L' }, v => { lgc = v; p.redraw(); });
  p.draw = g => {
    g.fn(c8LgAlpha, { color: g.c.blue, width: 3, from: 0, to: 14 });
    const need = 6 - lgc;   // lgK' must reach 6 − lg c_sp
    const xSel = c8MinPH(C8_METALS[mi][2] - need);
    C8_METALS.forEach((m, i) => {
      if (i === mi) return;
      const y = m[2] - need, x = c8MinPH(y);
      if (x == null || x < 0) return;
      g.dot(x, y, { color: g.c.muted, r: 3.5 });
      if (xSel != null && Math.abs(x - xSel) < 0.25) return;   // its label would sit under the red one
      const side = g.W < 520 && x < 1.5;   // narrow screens: keep labels near pH 0 clear of the y-axis ticks
      g.text(x, y, m[0], { dx: side ? 8 : i % 2 ? -6 : 6, dy: side ? 4 : i % 2 ? 10 : -9, align: side || !(i % 2) ? 'left' : 'right', color: g.c.muted, size: 11.5 });
    });
    const M = C8_METALS[mi], yT = M[2] - need, xT = c8MinPH(yT);
    if (yT > -2.5) g.hline(yT, { color: g.c.red, width: 1.6, dash: [5, 4] });
    if (xT != null && xT >= 0) g.dot(xT, yT, { color: g.c.red, r: 5.5, label: M[0] + ' 最低 pH ' + xT.toFixed(2), dx: 8, dy: -12, align: xT > 10 ? 'right' : 'left' });
    g.line(pH, 0, pH, g.y1, { color: g.c.ink, width: 1.2, dash: true });   // starts at the axis: does not strike through the tick numbers below it
    const la = c8LgAlpha(pH), lk = M[2] - la, ok = lk + lgc >= 6 - 1e-9;
    g.dot(pH, la, { color: g.c.blue, r: 4.5 });
    out.html(['pH ' + pH.toFixed(2) + '：', { tex: '\\lg\\alpha_{\\mathrm{Y(H)}}=' + la.toFixed(2) }, '，', { tex: '\\delta(\\mathrm{Y^{4-}})=1/\\alpha_{\\mathrm{Y(H)}}=' + Plot.sciTex(Math.pow(10, -la), 2) }, '。',
      { tex: '\\lg K\'(\\mathrm{' + M[1] + 'Y})=' + M[2] + '-' + la.toFixed(2) + '=' + lk.toFixed(2) }, '，', { tex: '\\lg(c_{\\mathrm{sp}}K\')=' + (lk + lgc).toFixed(2) }, ok ? '，判据满足（这里只算了酸效应，pH 偏高时还要看金属离子是否水解）。' : '，不到 6，不能准确滴定。',
      xT == null ? '这个浓度下任何 pH 都达不到要求。' : '最低 pH 为 ' + Math.max(0, xT).toFixed(2) + '。']);
  };
  p.redraw();
});

W('c8-edta-curve', function (el, Plot) {
  let pH = 10, lgK = 10.69, lgc0 = Math.log10(0.02);
  const narrow = (el.clientWidth || 800) < 520;   // narrow: room on the left so the pM tick numbers sit outside the axis, clear of the curve's start
  const p = Plot.make(el, { x: [narrow ? -26 : -12, 205], y: [-1, 14], height: 370, xlabel: '滴定百分数 / %', ylabel: 'pM', xstep: 25 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  // [M'] for titration fraction f (V/Vsp) with equal concentrations c0 of metal and EDTA, V0 = Vsp
  const freeM = (f, Kp, c0) => {
    const cM = c0 / (1 + f), cY = c0 * f / (1 + f), b = Kp * (cY - cM) + 1, disc = Math.sqrt(b * b + 4 * Kp * cM);
    return b > 0 ? 2 * cM / (b + disc) : (-b + disc) / (2 * Kp);
  };
  const state = () => { const la = c8LgAlpha(pH), lkp = lgK - la; return { la, lkp, Kp: Math.pow(10, lkp), c0: Math.pow(10, lgc0) }; };
  const fit = () => { const s = state(); const top = Math.max(s.lkp, -lgc0 + 3) + 1.5; p.setView(null, [-0.12 * top, top]); };
  const sK = ctl.slider({ label: 'lg K(MY)', min: 6, max: 28, step: 0.01, value: lgK, fmt: v => v.toFixed(2) }, v => { lgK = v; fit(); });
  ctl.slider({ label: 'pH', min: 1, max: 13, step: 0.05, value: pH, fmt: v => v.toFixed(2) }, v => { pH = v; fit(); });
  ctl.slider({ label: '金属离子起始浓度', min: -3, max: -1, step: 0.05, value: lgc0, fmt: v => Plot.fmt(Math.pow(10, v), 3) + ' mol/L' }, v => { lgc0 = v; fit(); });
  [['Ca²⁺', 10.69], ['Mg²⁺', 8.70], ['Zn²⁺', 16.50], ['Cu²⁺', 18.80], ['Fe³⁺', 25.1]].forEach(m => ctl.button(m[0], () => { lgK = m[1]; sK.set(lgK); fit(); }));
  p.draw = g => {
    const s = state();
    const pM = x => -Math.log10(freeM(x / 100, s.Kp, s.c0));
    const w = Math.max(0.1, 4 * g.px);
    g.vband(100 - w, 100 + w, { fill: g.c.orange, alpha: 0.35 });
    g.fn(pM, { color: g.c.blue, width: 3, from: 0, to: 200, n: 1600 });
    const a = pM(99.9), b = pM(100.1), sp = pM(100);
    g.line(100, a, 100, b, { color: g.c.red, width: 3 });
    g.dot(100, sp, { color: g.c.red, r: 4.5 });
    g.text(100, (a + b) / 2, '突跃 ' + (b - a).toFixed(2), { dx: 10, dy: (b - a) / g.py < 26 ? 14 : 0, color: g.c.red, size: 12.5 });   // small jump: the curve is nearly flat here, so the label goes below it
    const csp = s.c0 / 2, lcK = s.lkp + Math.log10(csp);
    out.html([{ tex: '\\lg\\alpha_{\\mathrm{Y(H)}}=' + s.la.toFixed(2) + ',\\ \\lg K\'=' + s.lkp.toFixed(2) + ',\\ c_{\\mathrm{sp}}=' + Plot.sciTex(csp) + ',\\ \\lg(c_{\\mathrm{sp}}K\')=' + lcK.toFixed(2) }, '。',
      '±0.1% 处 pM 从 ' + a.toFixed(2) + ' 跳到 ' + b.toFixed(2) + '，计量点 ' + sp.toFixed(2) + '，突跃 ' + (b - a).toFixed(2) + ' 个单位。',
      lcK >= 6 ? '满足 lg(c_sp·K′) ≥ 6。' : '不满足 lg(c_sp·K′) ≥ 6，目测终点的误差会超过 0.1%。']);
  };
  fit();
});

W('c8-drill-alpha', function (el, Plot) {
  const r2 = v => (Math.round(v * 100) / 100).toFixed(2);
  const alphaSol = pH => {
    const t = c8Terms(pH), parts = [];
    t.forEach((x, i) => { if (x > -2.5) parts.push(i === 0 ? '1' : '10^{' + r2(x) + '}'); });
    return { tex: '\\alpha_{\\mathrm{Y(H)}}=' + parts.join('+') + (t.some(x => x <= -2.5) ? '+\\cdots' : '') + '=10^{' + r2(c8LgAlpha(pH)) + '}' };
  };
  const pka = 'EDTA 的 pKa₁～pKa₆ 为 0.90、1.60、2.00、2.67、6.16、10.26。';
  const make = () => {
    const kind = Plot.pick(['alpha', 'kp', 'kp', 'ck', 'cu']);
    if (kind === 'alpha') {
      const pH = Plot.pick([2.0, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 7.0, 8.0, 9.0, 10.0, 11.0]);
      const la = c8LgAlpha(pH);
      return { q: ['求 pH ' + pH.toFixed(1) + ' 时 EDTA 的 ', { tex: '\\lg\\alpha_{\\mathrm{Y(H)}}' }, '。' + pka], ans: la, abs: 0.02, unit: '',
        sol: ['逐项计算 ', { tex: '[\\mathrm H^+]^i/(K_{\\mathrm a6}\\cdots K_{\\mathrm a,7-i})' }, '，指数是 ', { tex: '\\mathrm pK_{\\mathrm a6}+\\cdots-i\\cdot\\mathrm{pH}' }, '：', '\n', alphaSol(pH), '，', '\n', '所以 ', { tex: '\\lg\\alpha_{\\mathrm{Y(H)}}=' + r2(la) }, '。小于 0.01 的项略去。'] };
    }
    const m = Plot.pick(C8_METALS);
    if (kind === 'kp' || kind === 'ck') {
      const pH = Plot.pick([1.0, 1.5, 2.0, 3.0, 4.0, 5.0, 5.5, 6.0, 8.0, 9.0, 10.0, 12.0].filter(x => x <= C8_PHMAX[m[0]] && m[2] - c8LgAlpha(x) >= 1.5));
      const la = c8LgAlpha(pH), lk = m[2] - la;
      if (kind === 'kp') return { q: ['只考虑酸效应，求 pH ' + pH.toFixed(1) + ' 时 ', { tex: '\\lg K\'(\\mathrm{' + m[1] + 'Y})' }, '。已知 ', { tex: '\\lg K_{\\mathrm{MY}}=' + m[2] }, '，' + pka], ans: lk, abs: 0.02, unit: '',
        sol: [alphaSol(pH), '，', '\n', { tex: '\\lg K\'=\\lg K_{\\mathrm{MY}}-\\lg\\alpha_{\\mathrm{Y(H)}}=' + m[2] + '-' + r2(la) + '=' + r2(lk) }, '。'] };
      const c0 = Plot.pick([0.010, 0.020, 0.050]), csp = c0 / 2, v = Math.log10(csp) + lk;
      return { q: ['用 ', { tex: c0.toFixed(3) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, ' EDTA 在 pH ' + pH.toFixed(1) + ' 滴定同浓度的 ', { tex: '\\mathrm{' + m[1] + '}' }, '（', { tex: '\\lg K_{\\mathrm{MY}}=' + m[2] }, '，只考虑酸效应）。求 ', { tex: '\\lg(c_{\\mathrm{sp}}K\')' }, '，并判断能否准确滴定。' + pka], ans: v, abs: 0.02, unit: '',
        sol: [alphaSol(pH), '，', { tex: '\\lg K\'=' + m[2] + '-' + r2(la) + '=' + r2(lk) }, '。', '\n', '等浓度滴定，计量点时体积加倍，', { tex: 'c_{\\mathrm{sp}}=' + csp.toFixed(csp < 0.01 ? 4 : 3) }, '，', { tex: '\\lg(c_{\\mathrm{sp}}K\')=' + r2(Math.log10(csp)) + '+' + r2(lk) + '=' + r2(v) }, '。', '\n', v >= 6 ? '不小于 6，可以准确滴定。' : '小于 6，不能准确滴定。'] };
    }
    // Cu2+ in ammonia buffer at pH 10: alpha_M(NH3) + acid effect
    const Lf = Plot.pick([0.010, 0.020, 0.050, 0.10, 0.20]), lb = [0, 4.31, 7.98, 11.02, 13.32];
    const terms = lb.map((b, i) => b + i * Math.log10(Lf)), aM = Math.log10(terms.reduce((s, x) => s + Math.pow(10, x), 0));
    const la = c8LgAlpha(10), lk = 18.80 - la - aM;
    return { q: ['pH 10.0 的氨缓冲溶液中游离 ', { tex: '[\\mathrm{NH_3}]=' + Lf.toFixed(Lf < 0.1 ? 3 : 2) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '，求 ', { tex: '\\lg K\'(\\mathrm{CuY})' }, '。已知 ', { tex: '\\lg K(\\mathrm{CuY})=18.80' }, '，铜氨配离子 ', { tex: '\\lg\\beta_1\\sim\\lg\\beta_4' }, ' 为 4.31、7.98、11.02、13.32，pH 10.0 时 ', { tex: '\\lg\\alpha_{\\mathrm{Y(H)}}=0.45' }, '，铜的水解不计。'], ans: lk, abs: 0.02, unit: '',
      sol: [{ tex: '\\alpha_{\\mathrm{Cu(NH_3)}}=1+' + terms.slice(1).map(x => '10^{' + r2(x) + '}').join('+') + '=10^{' + r2(aM) + '}' }, '，', '\n', { tex: '\\lg K\'=18.80-0.45-' + r2(aM) + '=' + r2(18.80 - 0.45 - aM) }, '。'] };
  };
  // redraw when the new problem is word for word the one just shown (happened about once in 70 draws)
  let last = '';
  Plot.drill(el, () => {
    let o, k, i = 0;
    do { o = make(); k = JSON.stringify(o.q); } while (k === last && ++i < 20);
    last = k; return o;
  });
});

W('c8-drill-hardness', function (el, Plot) {
  const r = (v, d) => (+v).toFixed(d);
  const cs = c => c < 0.01 ? c.toFixed(6) : c.toFixed(5);   // four significant figures
  const vs = v => v >= 100 ? v.toFixed(1) : v.toFixed(2);
  Plot.drill(el, () => {
    const kind = Plot.pick(['total', 'total', 'mg', 'zn', 'al']);
    if (kind === 'total' || kind === 'mg') {
      const c = Plot.pick([0.01000, 0.01012, 0.009865, 0.02000]), Vw = Plot.pick([50.00, 100.0]);
      const V1 = +(c > 0.015 ? 3 + Math.random() * 7 : 6 + Math.random() * 16).toFixed(2);
      const tot = c * V1 / Vw * 1000;   // mmol/L
      if (kind === 'total') {
        const unit = Plot.pick(['mmol', 'caco3', 'deg']);
        const ans = unit === 'mmol' ? tot : unit === 'caco3' ? tot * 100.09 : tot * 56.08 / 10;
        const ask = unit === 'mmol' ? '以 mmol·L⁻¹ 表示' : unit === 'caco3' ? '以 CaCO₃ 的 mg·L⁻¹ 表示（M(CaCO₃) = 100.09）' : '以德国度表示（1° = 10 mg CaO·L⁻¹，M(CaO) = 56.08）';
        return { q: ['取水样 ' + vs(Vw) + ' mL，pH 10 以铬黑 T 为指示剂，用 ', { tex: cs(c) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, ' EDTA 滴定，消耗 ' + r(V1, 2) + ' mL。求总硬度，' + ask + '。'], ans, tol: 0.02, unit: unit === 'mmol' ? 'mmol·L⁻¹' : unit === 'caco3' ? 'mg·L⁻¹' : '°',
          sol: ['钙、镁都与 EDTA 1∶1 反应：', { tex: 'c=\\dfrac{' + cs(c) + '\\times' + r(V1, 2) + '}{' + vs(Vw) + '}\\,\\mathrm{mol\\cdot L^{-1}}=' + Plot.sciTex(tot / 1000, 4) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '，即 ' + tot.toFixed(3) + ' mmol·L⁻¹。'].concat(unit === 'mmol' ? [] : ['\n',
            unit === 'caco3' ? '乘以 100.09 mg·mmol⁻¹：' + (tot * 100.09).toFixed(1) + ' mg·L⁻¹。' : '折合 CaO ' + (tot * 56.08).toFixed(1) + ' mg·L⁻¹，除以 10，得 ' + (tot * 5.608).toFixed(2) + '°。']) };
      }
      const V2 = +(V1 * (0.55 + Math.random() * 0.3)).toFixed(2), ca = c * V2 / Vw * 1000, mg = tot - ca;
      return { q: ['取两份各 ' + vs(Vw) + ' mL 水样，用 ', { tex: cs(c) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, ' EDTA 滴定：pH 10、铬黑 T 消耗 ' + r(V1, 2) + ' mL；pH 12、钙指示剂消耗 ' + r(V2, 2) + ' mL。求水中镁的质量浓度（M(Mg) = 24.31）。'], ans: mg * 24.31, tol: 0.02, unit: 'mg·L⁻¹',
        sol: ['pH 10 测的是钙加镁，pH 12 时镁沉淀为 Mg(OH)₂，只测钙。', '\n', '镁消耗 ' + r(V1, 2) + ' − ' + r(V2, 2) + ' = ' + (V1 - V2).toFixed(2) + ' mL，', { tex: 'c(\\mathrm{Mg})=\\dfrac{' + cs(c) + '\\times' + (V1 - V2).toFixed(2) + '}{' + vs(Vw) + '}\\times10^3=' + mg.toFixed(3) + '\\,\\mathrm{mmol\\cdot L^{-1}}' }, '，', '\n', { tex: '\\rho(\\mathrm{Mg})=' + mg.toFixed(3) + '\\times24.31=' + (mg * 24.31).toFixed(2) + '\\,\\mathrm{mg\\cdot L^{-1}}' }, '。'] };
    }
    if (kind === 'zn') {
      const c = Plot.pick([0.01000, 0.01024, 0.02000]), V = +(15 + Math.random() * 15).toFixed(2), w0 = 0.3 + Math.random() * 0.5;
      const m = +(c * V / 1000 * 10 * 65.38 / w0).toFixed(4), ans = c * V / 1000 * 10 * 65.38 / m * 100;
      return { q: ['称取含锌试样 ' + m.toFixed(4) + ' g，溶解后定容为 250.0 mL。移取 25.00 mL，在 pH 5.5 以二甲酚橙为指示剂，用 ', { tex: cs(c) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, ' EDTA 滴定，消耗 ' + V.toFixed(2) + ' mL。求锌的质量分数（M(Zn) = 65.38）。'], ans, tol: 0.02, unit: '%',
        sol: [{ tex: 'n(\\mathrm{Zn})=cV\\times\\dfrac{250.0}{25.00}=' + cs(c) + '\\times' + V.toFixed(2) + '\\times10^{-3}\\times10=' + Plot.sciTex(c * V / 100, 4) + '\\,\\mathrm{mol}' }, '，', '\n', { tex: 'w(\\mathrm{Zn})=\\dfrac{' + Plot.sciTex(c * V / 100, 4) + '\\times65.38}{' + m.toFixed(4) + '}\\times100\\%=' + ans.toFixed(2) + '\\%' }, '。'] };
    }
    // back titration of Al3+
    const m = +(0.20 + Math.random() * 0.2).toFixed(4), cE = 0.02000, VE = 25.00, cZ = Plot.pick([0.02000, 0.01980, 0.02015]);
    const nAl = 1.5e-4 + Math.random() * 2.0e-4;   // mol of Al in the 25 mL aliquot; EDTA added is 5.0e-4 mol, so it stays in excess
    const VZ = +((cE * VE / 1000 - nAl) / cZ * 1000).toFixed(2), nAlr = cE * VE / 1000 - cZ * VZ / 1000;
    const ans = nAlr * 10 / 2 * 101.96 / m * 100;
    return { q: ['称取含铝试样 ' + m.toFixed(4) + ' g，溶解后定容为 250.0 mL。移取 25.00 mL，加入 ', { tex: '0.02000\\,\\mathrm{mol\\cdot L^{-1}}' }, ' EDTA 25.00 mL，煮沸使反应完全，在 pH 5～6 以二甲酚橙为指示剂，用 ', { tex: cs(cZ) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, ' Zn²⁺ 标准溶液返滴定，消耗 ' + VZ.toFixed(2) + ' mL。求试样中 Al₂O₃ 的质量分数（M(Al₂O₃) = 101.96）。'], ans, tol: 0.02, unit: '%',
      sol: ['与铝反应的 EDTA 等于加入的总量减去被锌滴定的剩余量：', '\n', { tex: 'n(\\mathrm{Al})=0.02000\\times25.00\\times10^{-3}-' + cs(cZ) + '\\times' + VZ.toFixed(2) + '\\times10^{-3}=' + Plot.sciTex(nAlr, 4) + '\\,\\mathrm{mol}' }, '。', '\n', '换算回整个试样并折成 Al₂O₃（2 个 Al 对应 1 个 Al₂O₃）：', { tex: 'w=\\dfrac{' + Plot.sciTex(nAlr, 4) + '\\times10\\times\\frac12\\times101.96}{' + m.toFixed(4) + '}\\times100\\%=' + ans.toFixed(2) + '\\%' }, '。'] };
  });
});
