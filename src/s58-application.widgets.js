W('c5-drill-titration', function (el, Plot) {
  const Kw = 1e-14, S = (v, sig) => Plot.sciTex(+(+v).toPrecision(sig || 3), sig), M = '\\,\\mathrm{mol\\cdot L^{-1}}', mL = '\\,\\mathrm{mL}';
  const WEAK = [
    { name: '\\mathrm{HAc}', Ka: 1.76e-5, given: 'K_{\\mathrm a}(\\mathrm{HAc})=1.76\\times10^{-5}', base: '\\mathrm{Ac^-}' },
    { name: '\\mathrm{HCOOH}', Ka: 1.77e-4, given: 'K_{\\mathrm a}(\\mathrm{HCOOH})=1.77\\times10^{-4}', base: '\\mathrm{HCOO^-}' }
  ];
  const NH3 = { Kb: 1.77e-5, given: 'K_{\\mathrm b}(\\mathrm{NH_3})=1.77\\times10^{-5}' };
  const cs = v => v.toFixed(4), p2 = v => v.toFixed(2);
  const lg = Math.log10;

  // 1. 强碱滴定强酸某一点的 pH
  function strong() {
    const c = Plot.pick([0.1000, 0.2000, 0.05000]), V = Plot.pick([10.00, 18.00, 19.80, 19.98, 20.02, 20.20, 22.00]);
    const D = (c * 20 - c * V) / (20 + V), before = D > 0;
    const ans = before ? -lg(D) : 14 + lg(-D);
    return { q: ['用 ', { tex: cs(c) + M }, ' NaOH 滴定 ', { tex: '20.00' + mL }, ' 同浓度的 HCl。加入 ', { tex: V.toFixed(2) + mL }, ' NaOH 时，溶液的 pH 是多少？'], ans: ans, abs: 0.02, unit: '',
      sol: [before ? '还在计量点前，剩余的 HCl 决定 pH：' : '已过计量点，过量的 NaOH 决定 pH：', '\n',
        { tex: (before ? '[\\mathrm{H^+}]=' : '[\\mathrm{OH^-}]=') + '\\dfrac{' + cs(c) + '\\times' + (before ? '(20.00-' + V.toFixed(2) + ')' : '(' + V.toFixed(2) + '-20.00)') + '}{20.00+' + V.toFixed(2) + '}=' + S(Math.abs(D), 2) + M }, '\n',
        { tex: before ? '\\mathrm{pH}=' + p2(ans) : '\\mathrm{pOH}=' + p2(14 - ans) + ',\\quad\\mathrm{pH}=' + p2(ans) }] };
  }

  // 2. 弱酸（或弱碱）滴定到计量点前某一点的 pH：缓冲公式
  function buffer() {
    const isBase = Math.random() < 0.35, c = Plot.pick([0.1000, 0.2000]), V = Plot.pick([5.00, 10.00, 15.00, 18.00, 19.80, 19.98]);
    const a = V / 20;
    if (isBase) {
      const pKa = 14 + lg(NH3.Kb), ans = pKa + lg((1 - a) / a);
      return { q: ['用 ', { tex: cs(c) + M }, ' HCl 滴定 ', { tex: '20.00' + mL }, ' 同浓度的氨水，加入 ', { tex: V.toFixed(2) + mL }, ' HCl 时 pH 是多少？已知 ', { tex: NH3.given }, '。'], ans: ans, abs: 0.02, unit: '',
        sol: ['计量点前溶液是 ', { tex: '\\mathrm{NH_3}' }, '–', { tex: '\\mathrm{NH_4^+}' }, ' 缓冲溶液，', { tex: 'n(\\mathrm{NH_4^+}):n(\\mathrm{NH_3})=' + V.toFixed(2) + ':' + (20 - V).toFixed(2) }, '。', '\n',
          { tex: '\\mathrm pK_{\\mathrm a}(\\mathrm{NH_4^+})=14.00-' + (-lg(NH3.Kb)).toFixed(2) + '=' + pKa.toFixed(2) + ',\\quad \\mathrm{pH}=' + pKa.toFixed(2) + '+\\lg\\dfrac{' + (20 - V).toFixed(2) + '}{' + V.toFixed(2) + '}=' + p2(ans) }] };
    }
    const P = V < 10 ? WEAK[0] : Plot.pick(WEAK), pKa = -lg(P.Ka), ans = pKa + lg(a / (1 - a));
    return { q: ['用 ', { tex: cs(c) + M }, ' NaOH 滴定 ', { tex: '20.00' + mL }, ' 同浓度的 ', { tex: P.name }, '，加入 ', { tex: V.toFixed(2) + mL }, ' NaOH 时 pH 是多少？已知 ', { tex: P.given }, '。'], ans: ans, abs: 0.02, unit: '',
      sol: ['计量点前溶液是缓冲溶液，', { tex: 'n(' + P.base + '):n(' + P.name + ')=' + V.toFixed(2) + ':' + (20 - V).toFixed(2) }, '，体积约去。', '\n',
        { tex: '\\mathrm{pH}=\\mathrm pK_{\\mathrm a}+\\lg\\dfrac{a}{1-a}=' + pKa.toFixed(2) + '+\\lg\\dfrac{' + V.toFixed(2) + '}{' + (20 - V).toFixed(2) + '}=' + p2(ans) }] };
  }

  // 3. 计量点的 pH
  function sp() {
    const c = Plot.pick([0.1000, 0.2000, 0.05000]), csp = c / 2;
    if (Math.random() < 0.35) {
      const Ka = Kw / NH3.Kb, h = Math.sqrt(csp * Ka), ans = -lg(h);
      return { q: ['用 ', { tex: cs(c) + M }, ' HCl 滴定同浓度的氨水，求化学计量点的 pH。已知 ', { tex: NH3.given }, '。'], ans: ans, abs: 0.02, unit: '',
        sol: ['计量点溶液是 ', { tex: '\\mathrm{NH_4Cl}' }, '，体积加倍，浓度 ', { tex: (csp).toFixed(4) + M }, '。', { tex: 'K_{\\mathrm a}=K_{\\mathrm w}/K_{\\mathrm b}=' + S(Ka) }, '。', '\n',
          { tex: '[\\mathrm{H^+}]=\\sqrt{c_{\\mathrm{sp}}K_{\\mathrm a}}=\\sqrt{' + csp.toFixed(4) + '\\times' + S(Ka) + '}=' + S(h) + ',\\quad\\mathrm{pH}=' + p2(ans) }] };
    }
    const P = Plot.pick(WEAK), Kb = Kw / P.Ka, oh = Math.sqrt(csp * Kb), ans = 14 + lg(oh);
    return { q: ['用 ', { tex: cs(c) + M }, ' NaOH 滴定同浓度的 ', { tex: P.name }, '，求化学计量点的 pH。已知 ', { tex: P.given }, '。'], ans: ans, abs: 0.02, unit: '',
      sol: ['计量点溶液是共轭碱 ', { tex: P.base }, '，体积加倍，浓度 ', { tex: csp.toFixed(4) + M }, '。', { tex: 'K_{\\mathrm b}=K_{\\mathrm w}/K_{\\mathrm a}=' + S(Kb) }, '。', '\n',
        { tex: '[\\mathrm{OH^-}]=\\sqrt{c_{\\mathrm{sp}}K_{\\mathrm b}}=' + S(oh) + ',\\quad\\mathrm{pOH}=' + p2(14 - ans) + ',\\quad\\mathrm{pH}=' + p2(ans) }, '。在碱性区。'] };
  }

  // 4. 突跃范围的一端
  function jump() {
    // 弱酸只出 0.1 和 0.2：更稀时计量点附近共轭碱的解离不能再略，两端的简化式偏差超过 0.02
    const weak = Math.random() < 0.6, c = weak ? Plot.pick([0.1000, 0.2000]) : Plot.pick([0.1000, 0.2000, 0.01000]), upper = Math.random() < 0.5;
    const P = Plot.pick(WEAK);
    const exc = c * 0.02 / 40.02, left = c * 0.02 / 39.98;
    const ans = upper ? 14 + lg(exc) : (weak ? -lg(P.Ka) + lg(19.98 / 0.02) : -lg(left));
    const what = weak ? [' 同浓度的 ', { tex: P.name }, '（', { tex: P.given }, '）'] : [' 同浓度的 HCl'];
    const sol = upper
      ? ['上端是 NaOH 过量 0.1%（加入 20.02 mL），由过量的强碱决定，与被滴定的酸强弱无关：', '\n', { tex: '[\\mathrm{OH^-}]=\\dfrac{' + cs(c) + '\\times0.02}{40.02}=' + S(exc) + ',\\quad\\mathrm{pH}=' + p2(ans) }]
      : weak
        ? ['下端是酸还剩 0.1%（加入 19.98 mL），溶液是缓冲溶液，与浓度无关：', '\n', { tex: '\\mathrm{pH}=\\mathrm pK_{\\mathrm a}+\\lg\\dfrac{19.98}{0.02}=' + (-lg(P.Ka)).toFixed(2) + '+3.00=' + p2(ans) }]
        : ['下端是酸还剩 0.1%（加入 19.98 mL），由剩余的 HCl 决定：', '\n', { tex: '[\\mathrm{H^+}]=\\dfrac{' + cs(c) + '\\times0.02}{39.98}=' + S(left) + ',\\quad\\mathrm{pH}=' + p2(ans) }];
    return { q: ['用 ', { tex: cs(c) + M }, ' NaOH 滴定 ', { tex: '20.00' + mL }].concat(what, ['。求滴定突跃的', upper ? '上端（滴定剂过量 0.1%）' : '下端（滴定剂不足 0.1%）', '的 pH。']), ans: ans, abs: 0.02, unit: '', sol: sol };
  }

  // 5. 双指示剂法测混合碱
  function mixed() {
    const MM = { NaOH: 40.00, Na2CO3: 105.99, NaHCO3: 84.01 };
    const TEX = { NaOH: '\\mathrm{NaOH}', Na2CO3: '\\mathrm{Na_2CO_3}', NaHCO3: '\\mathrm{NaHCO_3}' };
    const c = 0.2000, m = Plot.pick([0.3000, 0.4000, 0.5000]), withOH = Math.random() < 0.5;
    let V1, V2;
    for (let k = 0; k < 50; k++) {
      const wC = 0.2 + Math.random() * 0.45, wX = 0.1 + Math.random() * (0.85 - wC);
      const nC = m * wC / MM.Na2CO3 * 1000, nX = m * wX / MM[withOH ? 'NaOH' : 'NaHCO3'] * 1000;
      V1 = Math.round((withOH ? nC + nX : nC) / c * 100) / 100; V2 = Math.round((withOH ? nC : nC + nX) / c * 100) / 100;
      if (V1 + V2 <= 48 && Math.abs(V1 - V2) >= 2) break;
    }
    const other = withOH ? 'NaOH' : 'NaHCO3', ask = Plot.pick(['Na2CO3', other]);
    const nC = c * (withOH ? V2 : V1), nX = c * Math.abs(V1 - V2);
    const n = ask === 'Na2CO3' ? nC : nX, ans = n * MM[ask] / 1000 / m * 100;
    const vexpr = ask === 'Na2CO3' ? (withOH ? V2 : V1).toFixed(2) : (withOH ? '(' + V1.toFixed(2) + '-' + V2.toFixed(2) + ')' : '(' + V2.toFixed(2) + '-' + V1.toFixed(2) + ')');
    return { q: ['称取混合碱试样 ', { tex: m.toFixed(4) + '\\,\\mathrm g' }, '，用 ', { tex: c.toFixed(4) + M }, ' HCl 滴定，酚酞终点消耗 ', { tex: V1.toFixed(2) + mL }, '，再加甲基橙继续滴定，又消耗 ', { tex: V2.toFixed(2) + mL }, '。求 ', { tex: 'w(' + TEX[ask] + ')' }, '（以 % 计）。', { tex: 'M(' + TEX[ask] + ')=' + MM[ask].toFixed(2) + '\\,\\mathrm{g\\cdot mol^{-1}}' }, '。'], ans: ans, abs: 0.05, unit: '%',
      sol: [{ tex: V1 > V2 ? 'V_1>V_2' : 'V_1<V_2' }, '，组成是 ', { tex: withOH ? '\\mathrm{NaOH}+\\mathrm{Na_2CO_3}' : '\\mathrm{Na_2CO_3}+\\mathrm{NaHCO_3}' }, '。',
        withOH ? '碳酸钠第二步消耗的就是 V₂，第一步也消耗同样多，V₁ 里多出来的是 NaOH。' : '碳酸钠第一步消耗的就是 V₁，第二步也消耗同样多，V₂ 里多出来的是原有的 NaHCO₃。', '\n',
        { tex: 'w(' + TEX[ask] + ')=\\dfrac{' + c.toFixed(4) + '\\times' + vexpr + '\\times10^{-3}\\times' + MM[ask].toFixed(2) + '}{' + m.toFixed(4) + '}=' + ans.toFixed(2) + '\\%' }] };
  }

  // 6. 铵盐中的氮
  function nitrogen() {
    const way = Plot.pick(['boric', 'hcho', 'back']), m = Plot.pick([0.1500, 0.2000, 0.2500]), w0 = 0.17 + Math.random() * 0.045;
    const nN = m * w0 / 14.01 * 1000;
    if (way === 'back') {
      const cH = 0.1000, VH = 50.00, cB = 0.1000, VB = Math.round((cH * VH - nN) / cB * 100) / 100, ans = (cH * VH - cB * VB) * 14.01 / 1000 / m * 100;
      return { q: ['称取铵盐试样 ', { tex: m.toFixed(4) + '\\,\\mathrm g' }, '，加浓碱蒸馏，蒸出的氨用 ', { tex: VH.toFixed(2) + mL + '\\ ' + cH.toFixed(4) + M }, ' HCl 吸收，剩余的酸用 ', { tex: cB.toFixed(4) + M }, ' NaOH 返滴定，消耗 ', { tex: VB.toFixed(2) + mL }, '（甲基红）。求 ', { tex: 'w(\\mathrm N)' }, '（以 % 计）。'], ans: ans, abs: 0.05, unit: '%',
        sol: ['氨消耗的盐酸等于加入的减去返滴定的：', '\n', { tex: 'w(\\mathrm N)=\\dfrac{(' + cH.toFixed(4) + '\\times' + VH.toFixed(2) + '-' + cB.toFixed(4) + '\\times' + VB.toFixed(2) + ')\\times10^{-3}\\times14.01}{' + m.toFixed(4) + '}=' + ans.toFixed(2) + '\\%' }] };
    }
    const c = 0.1000, V = Math.round(nN / c * 100) / 100, ans = c * V * 14.01 / 1000 / m * 100;
    const q = way === 'boric'
      ? ['称取铵盐试样 ', { tex: m.toFixed(4) + '\\,\\mathrm g' }, '，加浓碱蒸馏，蒸出的氨用硼酸溶液吸收，以甲基红为指示剂用 ', { tex: c.toFixed(4) + M }, ' HCl 滴定，消耗 ', { tex: V.toFixed(2) + mL }, '。求 ', { tex: 'w(\\mathrm N)' }, '（以 % 计）。']
      : ['称取铵盐试样 ', { tex: m.toFixed(4) + '\\,\\mathrm g' }, '，用甲醛法测定，以酚酞为指示剂消耗 ', { tex: c.toFixed(4) + M }, ' NaOH ', { tex: V.toFixed(2) + mL }, '。求 ', { tex: 'w(\\mathrm N)' }, '（以 % 计）。'];
    return { q: q, ans: ans, abs: 0.05, unit: '%',
      sol: [way === 'boric' ? '每个 NH₃ 换成一个 H₂BO₃⁻，被一个 H⁺ 滴定，硼酸的量不进入计算：' : '4 个 NH₄⁺ 放出 3 个 H⁺ 和 1 个 (CH₂)₆N₄H⁺，一共 4 个可滴定的质子，n(N) = n(NaOH)：', '\n',
        { tex: 'w(\\mathrm N)=\\dfrac{' + c.toFixed(4) + '\\times' + V.toFixed(2) + '\\times10^{-3}\\times14.01}{' + m.toFixed(4) + '}=' + ans.toFixed(2) + '\\%' }] };
  }

  Plot.drill(el, () => Plot.pick([strong, buffer, sp, jump, mixed, nitrogen])());
});
