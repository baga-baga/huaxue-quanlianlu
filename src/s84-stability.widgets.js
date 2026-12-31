W('c8-drill-complex', function (el, Plot) {
  // data of the section (lg beta of the highest complex) and of chapters 6 and 7
  const L = {
    cu: { M: 'Cu^{2+}', ML: '[Cu(NH_3)_4]^{2+}', lig: 'NH_3', n: 4, lgb: 13.32, lgbm: 11.02, name: '氨水' },
    agn: { M: 'Ag^{+}', ML: '[Ag(NH_3)_2]^{+}', lig: 'NH_3', n: 2, lgb: 7.05, lgbm: 3.24, name: '氨水' },
    ags: { M: 'Ag^{+}', ML: '[Ag(S_2O_3)_2]^{3-}', lig: 'S_2O_3^{2-}', n: 2, lgb: 13.46, lgbm: 8.82, name: '硫代硫酸钠溶液' }
  };
  const Ksp = { AgCl: 1.77e-10, AgBr: 5.35e-13, AgI: 8.52e-17 };
  const ch = s => '\\mathrm{' + s + '}';
  const make = () => {
    const kind = Plot.pick(['free', 'free', 'sol', 'sol', 'pot']);
    if (kind === 'free') {
      const k = Plot.pick(['cu', 'agn', 'ags']), d = L[k];
      const cM = Plot.pick([0.010, 0.020, 0.050, 0.10]);
      const cL = k === 'ags' ? Plot.pick([0.50, 1.0]) : Plot.pick([1.0, 2.0, 3.0, 4.0]);
      const Lf = cL - d.n * cM, b = Math.pow(10, d.lgb), M = cM / (b * Math.pow(Lf, d.n));
      const Kn = Math.pow(10, d.lgb - d.lgbm), chk = 1 / (Kn * Lf);
      return {
        q: ['溶液中 ', { tex: ch(d.M) }, ' 的分析浓度为 ', { tex: cM.toFixed(3) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '，', { tex: ch(d.lig) }, ' 的分析浓度为 ', { tex: cL.toFixed(2) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '（都是混合后的浓度）。已知 ', { tex: '\\lg\\beta_' + d.n + '(' + ch(d.ML) + ')=' + d.lgb }, '。求游离 ', { tex: ch(d.M) }, ' 的浓度。'],
        ans: M, tol: 0.03, unit: 'mol·L⁻¹',
        sol: ['配体大量过量，金属几乎全部是 ', { tex: ch(d.ML) }, '：', { tex: '[\\mathrm L]\\approx' + cL.toFixed(2) + '-' + d.n + '\\times' + cM.toFixed(3) + '=' + Lf.toFixed(2) }, '。', '\n',
          { tex: '[' + ch(d.M) + ']=\\dfrac{c_{\\mathrm M}}{\\beta_' + d.n + '[\\mathrm L]^' + d.n + '}=\\dfrac{' + cM.toFixed(3) + '}{10^{' + d.lgb + '}\\times' + Lf.toFixed(2) + '^{' + d.n + '}}=' + Plot.sciTex(M) }, '。', '\n',
          '检验：', { tex: '\\delta_{n-1}/\\delta_n=1/(K_' + d.n + '[\\mathrm L])=' + Plot.sciTex(chk, 2) }, '，次高一级可以忽略。']
      };
    }
    if (kind === 'sol') {
      const opt = Plot.pick([['AgCl', 'agn'], ['AgBr', 'agn'], ['AgBr', 'ags'], ['AgI', 'ags']]);
      const salt = opt[0], d = L[opt[1]];
      const c = opt[1] === 'agn' ? Plot.pick([1.0, 2.0, 3.0, 6.0]) : Plot.pick([0.10, 0.20, 0.50, 1.0]);
      const K = Ksp[salt] * Math.pow(10, d.lgb), r = Math.sqrt(K), s = c * r / (1 + 2 * r);
      const X = salt.slice(2);
      return {
        q: ['求 ', { tex: ch(salt) }, ' 在 ', { tex: c.toFixed(2) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, ' ' + d.name + '中的溶解度。已知 ', { tex: 'K_{\\mathrm{sp}}(' + ch(salt) + ')=' + Plot.sciTex(Ksp[salt]) }, '，', { tex: '\\lg\\beta_2(' + ch(d.ML) + ')=' + d.lgb }, '。'],
        ans: s, tol: 0.03, unit: 'mol·L⁻¹',
        sol: ['总反应 ', { tex: ch(salt + '(s)') + '+2\\,' + ch(d.lig) + '\\rightleftharpoons' + ch(d.ML) + '+' + ch(X + '^-') }, '，', { tex: 'K^{\\ominus}=K_{\\mathrm{sp}}\\beta_2=' + Plot.sciTex(K) }, '。', '\n',
          '设溶解度为 s：', { tex: '\\dfrac{s^2}{(' + c.toFixed(2) + '-2s)^2}=K^{\\ominus}' }, '，开方得 ', { tex: '\\dfrac{s}{' + c.toFixed(2) + '-2s}=' + Plot.sciTex(r) }, '，', { tex: 's=\\dfrac{' + c.toFixed(2) + '\\times' + Plot.sciTex(r) + '}{1+2\\times' + Plot.sciTex(r) + '}=' + Plot.sciTex(s) }, '。',
          2 * r < 0.03 ? ' 这里 2s 远小于配体浓度，略去它误差不到 3%。' : 2 * r < 1 ? ' 略去 2s 会使结果偏高约 ' + (200 * r).toFixed(0) + '%，所以要保留。' : ' 这里平衡常数大于 1，配体大半被消耗；略去 2s 会算出比配体总量的一半还多的溶解度，必须保留。']
      };
    }
    const opt = Plot.pick([
      { ML: '[Ag(NH_3)_2]^{+}', M: 'Ag^+', z: 1, E0: 0.7996, lgb: 7.05, L: 'NH_3', n: 2 },
      { ML: '[Ag(S_2O_3)_2]^{3-}', M: 'Ag^+', z: 1, E0: 0.7996, lgb: 13.46, L: 'S_2O_3^{2-}', n: 2 },
      { ML: '[Cu(NH_3)_4]^{2+}', M: 'Cu^{2+}', z: 2, E0: 0.337, lgb: 13.32, L: 'NH_3', n: 4 }]);
    const zt = opt.z === 1 ? '' : String(opt.z), fr = opt.z === 1 ? '0.0592' : '\\dfrac{0.0592}{' + opt.z + '}';
    const E = opt.E0 - 0.0592 / opt.z * opt.lgb, metal = opt.M.replace(/\^.*$/, '');
    return {
      q: ['已知 ', { tex: '\\ph^{\\ominus}(' + ch(opt.M) + '/' + ch(metal) + ')=' + opt.E0 + '\\,\\mathrm V' }, '，', { tex: '\\lg\\beta(' + ch(opt.ML) + ')=' + opt.lgb }, '。求 298 K 时 ', { tex: '\\ph^{\\ominus}(' + ch(opt.ML) + '/' + ch(metal) + ')' }, '。'],
      ans: E, abs: 0.003, unit: 'V',
      sol: ['半反应 ', { tex: ch(opt.ML) + '+' + zt + '\\mathrm e^-\\rightleftharpoons' + ch(metal) + '+' + opt.n + '\\,' + ch(opt.L) }, '。由多重平衡规则：', '\n',
        { tex: '\\ph^{\\ominus}=\\ph^{\\ominus}(' + ch(opt.M) + '/' + ch(metal) + ')-' + fr + '\\lg\\beta=' + opt.E0 + '-' + fr + '\\times' + opt.lgb + '=' + E.toFixed(3) + '\\,\\mathrm V' }, '。', '\n',
        '配离子越稳定，电势降得越多。']
    };
  };
  // only 59 different problems: redraw when the new one is word for word the one just shown
  let last = '';
  Plot.drill(el, () => {
    let o, k, i = 0;
    do { o = make(); k = JSON.stringify(o.q); } while (k === last && ++i < 20);
    last = k; return o;
  });
});
