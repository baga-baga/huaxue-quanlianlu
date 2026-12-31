W('c4-drill-sigfig', function (el, Plot) {
  // a number with exactly k significant figures whose first digit is 1–7 (8 and 9 would invite the "count one more figure" habit)
  const sig = (k, lo, hi) => { let v; do { v = +(lo + Math.random() * (hi - lo)).toPrecision(k); } while (+String(v.toPrecision(k)).replace(/^[0.]+/, '')[0] > 7 || /0$/.test(v.toPrecision(k))); return v; };
  const ROUND = [['12.345', 4, '12.34', '被舍去的是恰好的 5，前一位 4 是偶数，舍去。'], ['12.355', 4, '12.36', '被舍去的是恰好的 5，前一位 5 是奇数，进位成偶数 6。'], ['0.24650', 3, '0.246', '5 后面只有 0，前一位 6 是偶数，舍去。'], ['0.24750', 3, '0.248', '5 后面只有 0，前一位 7 是奇数，进位。'], ['7.2851', 3, '7.29', '5 后面还有非零数字 1，被舍去的部分超过半个单位，进位。'], ['101.25', 4, '101.2', '被舍去的是恰好的 5，前一位 2 是偶数，舍去。'], ['101.35', 4, '101.4', '被舍去的是恰好的 5，前一位 3 是奇数，进位。'], ['2.5491', 2, '2.5', '看被舍去的第一位 4，小于 5，舍去。不能先修成 2.55 再进位。'], ['0.036250', 3, '0.0362', '5 后面只有 0，前一位 2 是偶数，舍去。'], ['6.0451', 3, '6.05', '5 后面还有非零数字，进位。'], ['15.4546', 4, '15.45', '看被舍去的第一位 4，小于 5，舍去。分两次修约会错成 15.46。'], ['0.57350', 3, '0.574', '5 后面只有 0，前一位 3 是奇数，进位。']];
  Plot.drill(el, () => {
    const kind = Plot.pick(['mul', 'add', 'round', 'ph']);
    if (kind === 'round') {
      const r = Plot.pick(ROUND), unit = Math.pow(10, -(r[2].split('.')[1] || '').length);
      return { q: ['把 ' + r[0] + ' 修约成 ' + r[1] + ' 位有效数字。'], ans: +r[2], abs: 0.04 * unit, unit: '', sol: [r[0] + ' → ' + r[2] + '。' + r[3]] };
    }
    if (kind === 'ph') {
      let pH, h, m;
      do { pH = Math.round((2 + Math.random() * 10.9) * 100) / 100; h = Math.pow(10, -pH); m = h / Math.pow(10, Math.floor(Math.log10(h))) * 10; } while (Math.abs(m - Math.floor(m) - 0.5) < 0.04 || Number.isInteger(pH));
      const e = Math.floor(Math.log10(h)), ans = +h.toPrecision(2);
      return { q: ['某溶液 ', { tex: '\\mathrm{pH}=' + pH.toFixed(2) }, '。求 ', { tex: '[\\mathrm{H^+}]' }, '，按有效数字规则写出。'], ans, abs: 0.04 * Math.pow(10, e - 1), unit: 'mol·L⁻¹',
        sol: [{ tex: '[\\mathrm{H^+}]=10^{-' + pH.toFixed(2) + '}=' + Plot.sciTex(h, 4) }, '。pH 的小数部分是两位，所以结果取两位有效数字：', { tex: Plot.sciTex(ans, 2) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。'] };
    }
    if (kind === 'add') {
      let a, b, c, S, d;
      do { d = Plot.pick([1, 2]); a = Math.round((10 + Math.random() * 80) * Math.pow(10, d)); b = Math.round((1 + Math.random() * 8) * Math.pow(10, d + 1)); c = Math.round((0.1 + Math.random() * 0.8) * Math.pow(10, d + 2)); S = a * 100 + b * 10 + c; } while (S % 100 === 50 || b % 10 === 0 || c % 10 === 0 || a % 10 === 0);
      const A = a / Math.pow(10, d), B = b / Math.pow(10, d + 1), C = c / Math.pow(10, d + 2), raw = S / Math.pow(10, d + 2), ans = Math.round(S / 100) / Math.pow(10, d);
      return { q: ['按有效数字运算规则计算：', { tex: A.toFixed(d) + '+' + B.toFixed(d + 1) + '+' + C.toFixed(d + 2) }, ' 等于多少？'], ans, abs: 0.04 * Math.pow(10, -d), unit: '',
        sol: ['直接相加得 ' + raw.toFixed(d + 2) + '。三个数里小数位数最少的是 ' + A.toFixed(d) + '，只到小数点后 ' + d + ' 位，结果也只保留到这一位：' + ans.toFixed(d) + '。'] };
    }
    let k, a, b, c, v, m;
    do { k = Plot.pick([2, 3]); a = sig(k, 0.012, 0.079); b = sig(4, 1.2, 7.9); c = sig(4, 12, 79); v = a * b / c; m = v / Math.pow(10, Math.floor(Math.log10(v)) - k + 1); } while (Math.abs(m - Math.floor(m) - 0.5) < 0.03);
    const e = Math.floor(Math.log10(v)), ans = +v.toPrecision(k);
    return { q: ['按有效数字运算规则计算：', { tex: '\\dfrac{' + a.toPrecision(k) + '\\times' + b.toPrecision(4) + '}{' + c.toPrecision(4) + '}' }, ' 等于多少？'], ans, abs: 0.04 * Math.pow(10, e - k + 1), unit: '',
      sol: ['计算器给出 ', { tex: Plot.sciTex(v, 6) }, '。三个数里有效数字最少的是 ' + a.toPrecision(k) + '，只有 ' + k + ' 位，结果保留 ' + k + ' 位：', { tex: Plot.sciTex(ans, k) }, '。'] };
  });
});
