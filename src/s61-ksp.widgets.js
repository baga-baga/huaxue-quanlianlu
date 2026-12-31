/* 6.1 溶度积：随机练手 */
W('c6-drill-ksp', function (el, Plot) {
  const AB = [['AgCl', '\\mathrm{AgCl}', 1.77e-10], ['AgBr', '\\mathrm{AgBr}', 5.35e-13], ['AgI', '\\mathrm{AgI}', 8.52e-17], ['BaSO4', '\\mathrm{BaSO_4}', 1.08e-10], ['AgSCN', '\\mathrm{AgSCN}', 1.03e-12]];
  const AB2 = [['\\mathrm{Ag_2CrO_4}', 1.12e-12, '[\\mathrm{Ag^+}]=2s,\\ [\\mathrm{CrO_4^{2-}}]=s'], ['\\mathrm{CaF_2}', 3.45e-11, '[\\mathrm{Ca^{2+}}]=s,\\ [\\mathrm{F^-}]=2s'], ['\\mathrm{PbI_2}', 9.8e-9, '[\\mathrm{Pb^{2+}}]=s,\\ [\\mathrm{I^-}]=2s'], ['\\mathrm{Mg(OH)_2}', 5.61e-12, '[\\mathrm{Mg^{2+}}]=s,\\ [\\mathrm{OH^-}]=2s']];
  const KSP = 'K_{\\mathrm{sp}}', U = '\\,\\mathrm{mol\\cdot L^{-1}}';
  Plot.drill(el, () => {
    const kind = Plot.pick(['ab', 'ab2', 'back', 'mass', 'ab3']);
    if (kind === 'ab3') {
      // hypothetical AB3 / A3B salt with no side reactions: Ksp = 27 s^4
      const s0 = Math.pow(10, -5 + Math.random() * 2), k = +(27 * Math.pow(s0, 4)).toPrecision(3), s = Math.pow(k / 27, 0.25), three = Math.random() < 0.5;
      const f = three ? '\\mathrm{M_3X}' : '\\mathrm{MX_3}', ions = three ? '[\\mathrm{M^+}]=3s,\\ [\\mathrm{X^{3-}}]=s' : '[\\mathrm{M^{3+}}]=s,\\ [\\mathrm{X^-}]=3s';
      return { q: ['某难溶盐 ', { tex: f }, ' 的 ', { tex: KSP + '=' + Plot.sciTex(k) }, '，离子没有副反应，水自身解离出的离子可以忽略。求它在纯水中的溶解度。'], ans: s, tol: 0.03, unit: 'mol·L⁻¹',
        sol: ['每溶解 ', { tex: 's' }, '，', { tex: ions }, '，所以 ', { tex: KSP + '=27s^4' }, '。', '\n', { tex: 's=\\sqrt[4]{\\dfrac{' + Plot.sciTex(k) + '}{27}}=' + Plot.sciTex(s) + U }, '。', '\n', '27 来自 ', { tex: '(3s)^3' }, '，开的是四次方。'] };
    }
    if (kind === 'ab') {
      const a = Plot.pick(AB), s = Math.sqrt(a[2]);
      return { q: ['已知 ', { tex: KSP + '(' + a[1] + ')=' + Plot.sciTex(a[2]) }, '。求它在纯水中的溶解度。'], ans: s, tol: 0.03, unit: 'mol·L⁻¹',
        sol: ['AB 型，溶下来的两种离子浓度都是 ', { tex: 's' }, '：', { tex: KSP + '=s^2' }, '。', '\n', { tex: 's=\\sqrt{' + Plot.sciTex(a[2]) + '}=' + Plot.sciTex(s) + U }, '。'] };
    }
    if (kind === 'ab2') {
      const a = Plot.pick(AB2), s = Math.pow(a[1] / 4, 1 / 3);
      return { q: ['已知 ', { tex: KSP + '(' + a[0] + ')=' + Plot.sciTex(a[1]) }, '。求它在纯水中的溶解度（不考虑离子的副反应）。'], ans: s, tol: 0.03, unit: 'mol·L⁻¹',
        sol: ['每溶解 ', { tex: 's' }, '，', { tex: a[2] }, '，所以 ', { tex: KSP + '=4s^3' }, '。', '\n', { tex: 's=\\sqrt[3]{\\dfrac{' + Plot.sciTex(a[1]) + '}{4}}=' + Plot.sciTex(s) + U }, '。', '\n', '开的是三次方，4 不能漏。'] };
    }
    if (kind === 'back') {
      const s = +(Math.pow(10, -5 + Math.random() * 2.5)).toPrecision(3), two = Math.random() < 0.5, k = 4 * s * s * s;
      const f = two ? '\\mathrm{M_2X}' : '\\mathrm{MX_2}', ions = two ? '[\\mathrm{M^+}]=2s,\\ [\\mathrm{X^{2-}}]=s' : '[\\mathrm{M^{2+}}]=s,\\ [\\mathrm{X^-}]=2s';
      return { q: ['某难溶盐 ', { tex: f }, ' 在纯水中的溶解度是 ', { tex: Plot.sciTex(s) + U }, '，离子没有副反应。求它的溶度积。'], ans: k, tol: 0.04, unit: '',
        sol: [{ tex: ions }, '，代入溶度积的表达式：', '\n', { tex: KSP + '=4s^3=4\\times(' + Plot.sciTex(s) + ')^3=' + Plot.sciTex(k) }, '。'] };
    }
    const M = Plot.pick([143.3, 187.8, 233.4, 100.1, 128.1]), s = +(Math.pow(10, -5.3 + Math.random() * 1.6)).toPrecision(3);
    const mg = +(s * M * 1000).toPrecision(3), s2 = mg / 1000 / M, k = s2 * s2;
    return { q: ['某 AB 型难溶盐的摩尔质量是 ', { tex: M + '\\,\\mathrm{g\\cdot mol^{-1}}' }, '，', { tex: '1\\,\\mathrm L' }, ' 饱和溶液里溶有 ', { tex: mg + '\\,\\mathrm{mg}' }, ' 这种盐。求它的溶度积。'], ans: k, tol: 0.04, unit: '',
      sol: ['先把质量换成物质的量浓度：', { tex: 's=\\dfrac{' + mg + '\\times10^{-3}}{' + M + '}=' + Plot.sciTex(s2) + U }, '。', '\n', 'AB 型：', { tex: KSP + '=s^2=' + Plot.sciTex(k) }, '。', '\n', '溶度积里用的是以 mol·L⁻¹ 计的浓度，直接拿毫克数去平方是最常见的错。'] };
  });
});
