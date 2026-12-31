W('c4-drill-titration', function (el, Plot) {
  const f4 = v => v.toPrecision(4);
  Plot.drill(el, () => {
    const kind = Plot.pick(['khp', 'soda', 'titer', 'back']);
    if (kind === 'khp') {
      const m = Math.round((0.40 + Math.random() * 0.21) * 1e4) / 1e4, V = Math.round((20 + Math.random() * 10) * 100) / 100, c = m / (204.22 * V / 1000);
      return { q: ['称取邻苯二甲酸氢钾（', { tex: 'M=204.22\\,\\mathrm{g\\cdot mol^{-1}}' }, '）', { tex: m.toFixed(4) + '\\,\\mathrm g' }, '，溶解后用氢氧化钠溶液滴定到终点，消耗 ', { tex: V.toFixed(2) + '\\,\\mathrm{mL}' }, '。求氢氧化钠溶液的浓度。'], ans: c, tol: 0.003, unit: 'mol·L⁻¹',
        sol: ['邻苯二甲酸氢钾与氢氧化钠按 1:1 反应。', '\n', { tex: 'c(\\mathrm{NaOH})=\\dfrac{m}{MV}=\\dfrac{' + m.toFixed(4) + '}{204.22\\times' + V.toFixed(2) + '\\times10^{-3}}=' + f4(c) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。'] };
    }
    if (kind === 'soda') {
      const m = Math.round((0.11 + Math.random() * 0.05) * 1e4) / 1e4, V = Math.round((20 + Math.random() * 10) * 100) / 100, c = 2 * m / (105.99 * V / 1000);
      return { q: ['称取无水碳酸钠（', { tex: 'M=105.99\\,\\mathrm{g\\cdot mol^{-1}}' }, '）', { tex: m.toFixed(4) + '\\,\\mathrm g' }, '，用盐酸滴定到生成二氧化碳的终点，消耗 ', { tex: V.toFixed(2) + '\\,\\mathrm{mL}' }, '。求盐酸的浓度。'], ans: c, tol: 0.003, unit: 'mol·L⁻¹',
        sol: [{ tex: '\\mathrm{Na_2CO_3+2HCl}\\to\\mathrm{2NaCl+CO_2+H_2O}' }, '，一份碳酸钠消耗两份盐酸。', '\n', { tex: 'c(\\mathrm{HCl})=\\dfrac{2m}{MV}=\\dfrac{2\\times' + m.toFixed(4) + '}{105.99\\times' + V.toFixed(2) + '\\times10^{-3}}=' + f4(c) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。'] };
    }
    if (kind === 'titer') {
      if (Math.random() < 0.5) {
        const c = Math.round((0.015 + Math.random() * 0.006) * 1e5) / 1e5, T = 6 * c * 55.85e-3;
        return { q: ['重铬酸钾标准溶液的浓度是 ', { tex: c.toFixed(5) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。求它对铁的滴定度（', { tex: 'M(\\mathrm{Fe})=55.85\\,\\mathrm{g\\cdot mol^{-1}}' }, '，一个重铬酸根氧化六个亚铁离子）。'], ans: T, tol: 0.003, unit: 'g·mL⁻¹',
          sol: [{ tex: 'T=\\dfrac at\\,c\\,M\\times10^{-3}=6\\times' + c.toFixed(5) + '\\times55.85\\times10^{-3}=' + f4(T) + '\\,\\mathrm{g\\cdot mL^{-1}}' }, '。'] };
      }
      const c = Math.round((0.09 + Math.random() * 0.03) * 1e4) / 1e4, T = 0.5 * c * 105.99e-3;
      return { q: ['盐酸标准溶液的浓度是 ', { tex: c.toFixed(4) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。求它对碳酸钠的滴定度（', { tex: 'M(\\mathrm{Na_2CO_3})=105.99\\,\\mathrm{g\\cdot mol^{-1}}' }, '，滴定到生成二氧化碳）。'], ans: T, tol: 0.003, unit: 'g·mL⁻¹',
        sol: ['一份碳酸钠消耗两份盐酸，', { tex: 'a/t=1/2' }, '。', '\n', { tex: 'T=\\dfrac12\\times' + c.toFixed(4) + '\\times105.99\\times10^{-3}=' + f4(T) + '\\,\\mathrm{g\\cdot mL^{-1}}' }, '。'] };
    }
    let ms, cH, cB, VB, w;
    do {
      ms = Math.round((0.15 + Math.random() * 0.1) * 1e4) / 1e4; cH = Math.round((0.24 + Math.random() * 0.04) * 1e4) / 1e4; cB = Math.round((0.22 + Math.random() * 0.05) * 1e4) / 1e4;
      const target = 0.80 + Math.random() * 0.19;
      VB = Math.round((cH * 25 - 2 * target * ms / 100.09 * 1000) / cB * 100) / 100;
      w = (cH * 25 - cB * VB) / 2000 * 100.09 / ms * 100;
    } while (!(VB >= 5 && VB <= 20 && w > 60 && w < 100));
    const nH = cH * 25, nB = cB * VB;
    return { q: ['称取石灰石试样 ', { tex: ms.toFixed(4) + '\\,\\mathrm g' }, '，加入 ', { tex: cH.toFixed(4) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, ' 盐酸 ', { tex: '25.00\\,\\mathrm{mL}' }, '，反应完全后用 ', { tex: cB.toFixed(4) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, ' 氢氧化钠溶液返滴定剩余的盐酸，消耗 ', { tex: VB.toFixed(2) + '\\,\\mathrm{mL}' }, '。求碳酸钙的质量分数（', { tex: 'M=100.09\\,\\mathrm{g\\cdot mol^{-1}}' }, '）。'], ans: w, tol: 0.003, unit: '%',
      sol: ['盐酸总量 ', { tex: cH.toFixed(4) + '\\times25.00=' + nH.toFixed(4) + '\\,\\mathrm{mmol}' }, '，氢氧化钠中和掉 ', { tex: cB.toFixed(4) + '\\times' + VB.toFixed(2) + '=' + nB.toFixed(4) + '\\,\\mathrm{mmol}' }, '。', '\n', '碳酸钙消耗的盐酸是两者之差，一份碳酸钙消耗两份盐酸：', { tex: 'n(\\mathrm{CaCO_3})=\\tfrac12(' + nH.toFixed(4) + '-' + nB.toFixed(4) + ')=' + ((nH - nB) / 2).toFixed(4) + '\\,\\mathrm{mmol}' }, '。', '\n', { tex: 'w=\\dfrac{' + ((nH - nB) / 2).toFixed(4) + '\\times10^{-3}\\times100.09}{' + ms.toFixed(4) + '}=' + w.toFixed(2) + '\\%' }, '。'] };
  });
});
