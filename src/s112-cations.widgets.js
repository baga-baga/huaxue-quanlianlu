// c11-h2s-flow: the five steps of the H2S scheme. Every constant and every printed number follows s112-cations.sec
// (prop-hcl-group, prop-h2s-group, prop-ammonia-buffer-groups); every printed number is computed here from these constants.
W('c11-h2s-flow', function (el, Plot) {
  const C0 = 0.010, FULL = 1.0e-5;
  const KSP = { AgCl: 1.77e-10, Hg2Cl2: 1.43e-18, PbCl2: 1.70e-5, CuS: 6.3e-36, PbS: 8.0e-28, CdS: 8.0e-27, ZnS: 2.5e-22, CoS: 4.0e-21, NiS: 3.2e-19, FeS: 6.3e-18, MnS: 2.5e-13,
    MgOH2: 5.61e-12, CaCO3: 3.36e-9, SrCO3: 5.60e-10, BaCO3: 2.58e-9, MgCO3: 6.82e-6 };
  const CL = 0.30;                                    // excess chloride in group 1
  const S2 = 1.0e-20 / (0.30 * 0.30);                 // [S2-] in 0.30 mol/L HCl saturated with H2S
  const delta2 = (h, a1, a2) => a1 * a2 / (h * h + a1 * h + a1 * a2);
  const S3 = 1.1e-4;                                  // 0.10 × δ(S2-) at pH 9.0 (H2S Ka1 9.1e-8, Ka2 1.1e-12), as printed in the text
  const D3 = delta2(1e-9, 9.1e-8, 1.1e-12);
  const dC = h => delta2(h, 4.30e-7, 5.61e-11);       // carbonic acid Ka1 4.30e-7, Ka2 5.61e-11
  const CO3 = 0.10 * dC(1e-9), CO3b = 0.10 * dC(1e-8), CO3c = 0.10 * dC(Math.pow(10, -7.5));   // group 4 at pH 9.0 (the usual condition), 8.0 and 7.5 (too much ammonium salt)
  const PH2S = 1.0e-20, PALT = 1.3e-7 * 7.1e-15 * 0.10;   // [H+]^2[S2-] with this site's constants and with the other common handbook set
  const PB1 = KSP.PbCl2 / (CL * CL);                  // Pb2+ left after group 1
  const pHbuf = 14 + Math.log10(1.77e-5 / 2), pHmg = 14 + 0.5 * Math.log10(KSP.MgOH2 / C0);
  // number formatting: two significant figures, half-up, with unicode exponents
  const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  const sig = (v, n) => { n = n || 2; let e = Math.floor(Math.log10(v)); let m = Math.round(v / Math.pow(10, e - n + 1) * (1 + 1e-12)) / Math.pow(10, n - 1); if (m >= 10) { m /= 10; e++; } return { m: m.toFixed(n - 1), e }; };
  const plain = (s, n) => (+s.m * Math.pow(10, s.e)).toFixed(Math.max(0, (n || 2) - 1 - s.e));   // 0.053, 0.28, 4.4
  const sci = (v, n) => { const s = sig(v, n); return s.e >= -2 && s.e <= 3 ? plain(s, n) : s.m + '×10' + String(s.e).split('').map(ch => SUP[ch]).join(''); };
  const tsci = (v, n) => { const s = sig(v, n); return s.e >= -2 && s.e <= 3 ? plain(s, n) : s.m + '\\times10^{' + s.e + '}'; };
  const kt = v => tsci(v, 3);                          // a constant as printed in the text (three figures where the text has three)
  const ksp2 = v => tsci(v, 2);

  // rows of the bar chart: lab, start concentration, residual (null = no precipitate), kind
  //   kind: full (red bar), part (pale red bar: precipitates, not complete), kin (orange outline: should precipitate, does not), none (blue dot)
  const row = (lab, c, res, kind, note) => ({ lab, c, res, kind, note });
  const steps = [
    { name: '原试液', head: ['原试液：每种阳离子都按 ', { tex: '0.010\\,\\mathrm{mol\\cdot L^{-1}}' }, ' 计。依次加入四种组试剂，次序不能颠倒。'],
      ppt: [], stay: ['全部离子'],
      calc: [
        ['后面的每一种组试剂都会把前面各组的离子一起沉淀，例如 ', { tex: '\\mathrm{H_2S}' }, ' 会把 ', { tex: '\\mathrm{Ag^+}' }, ' 沉淀成 ', { tex: '\\mathrm{Ag_2S}' }, '，所以前面的组必须先分出去。'],
        ['两条判据：平衡时残留浓度 ', { tex: '\\le1.0\\times10^{-5}' }, ' 算沉淀完全；离子积 ', { tex: 'Q<K_{\\mathrm{sp}}' }, ' 不沉淀。图中两条竖线就是 ', { tex: '0.010' }, ' 和 ', { tex: '1.0\\times10^{-5}' }, '。']],
      rows: [row('第一组', C0, null, 'over', '稀 HCl'), row('第二组', C0, null, 'over', '0.3 mol/L HCl，H₂S'), row('第三组', C0, null, 'over', 'NH₃–NH₄Cl，(NH₄)₂S'), row('第四组', C0, null, 'over', 'NH₃–NH₄Cl，(NH₄)₂CO₃'), row('第五组', C0, null, 'over', '不加组试剂')] },
    { name: '第一组', head: ['第一组：加稀 ', { tex: '\\mathrm{HCl}' }, '，设过量的 ', { tex: '[\\mathrm{Cl^-}]\\approx0.30\\,\\mathrm{mol\\cdot L^{-1}}' }, '。'],
      ppt: ['Ag⁺（AgCl 白）', 'Hg₂²⁺（Hg₂Cl₂ 白）', 'Pb²⁺（PbCl₂ 白，不完全）'], stay: ['第二至第五组全部', '剩下约 2% 的 Pb²⁺'],
      calc: [
        ['残留浓度为 ', { tex: 'K_{\\mathrm{sp}}/[\\mathrm{Cl^-}]' }, '（AgCl）或 ', { tex: 'K_{\\mathrm{sp}}/[\\mathrm{Cl^-}]^2' }, '（另两种）：'],
        [{ tex: '\\mathrm{AgCl}:\\ ' + kt(KSP.AgCl) + '/0.30=' + ksp2(KSP.AgCl / CL) }, '，完全。'],
        [{ tex: '\\mathrm{Hg_2Cl_2}:\\ ' + kt(KSP.Hg2Cl2) + '/0.090=' + ksp2(KSP.Hg2Cl2 / CL / CL) }, '，完全。'],
        [{ tex: '\\mathrm{PbCl_2}:\\ ' + kt(KSP.PbCl2) + '/0.090=' + ksp2(PB1) }, '，高于 ', { tex: '10^{-5}' }, '，不完全，剩下的 ', { tex: '\\mathrm{Pb^{2+}}' }, ' 到第二组以 PbS 沉淀，所以铅在两组都出现。'],
        ['其余常见金属的氯化物都易溶。在室温下沉淀（PbCl₂ 溶于热水）；盐酸过量太多时 AgCl、PbCl₂ 会生成氯配离子而部分溶解；酸度太低时 Bi³⁺、Sb³⁺ 水解成白色碱式盐混进来。'],
        ['组内：热水溶出 PbCl₂；氨水溶解 AgCl；Hg₂Cl₂ 遇氨水变黑（HgNH₂Cl 和 Hg）。']],
      rows: [row('AgCl', C0, KSP.AgCl / CL, 'full'), row('Hg₂Cl₂', C0, KSP.Hg2Cl2 / CL / CL, 'full'), row('PbCl₂', C0, PB1, 'part')] },
    { name: '第二组', head: ['第二组：', { tex: '0.30\\,\\mathrm{mol\\cdot L^{-1}}' }, ' 盐酸中通 ', { tex: '\\mathrm{H_2S}' }, ' 至饱和，', { tex: '[\\mathrm{S^{2-}}]=1.0\\times10^{-20}/0.30^2=' + ksp2(S2) + '\\,\\mathrm{mol\\cdot L^{-1}}' }, '。'],
      ppt: ['Cu²⁺（CuS 黑）', 'Pb²⁺（PbS 黑）', 'Hg²⁺（HgS 黑）', 'Bi³⁺（Bi₂S₃ 黑褐）', 'Cd²⁺（CdS 黄）', 'As（As₂S₃ 黄）', 'Sb（Sb₂S₃ 橙红）', 'Sn（SnS 棕，SnS₂ 黄）'], stay: ['第三至第五组全部（Zn²⁺ 实验上不析出）'],
      calc: [
        ['沉淀完全要求 ', { tex: 'K_{\\mathrm{sp}}\\le1.0\\times10^{-5}\\times' + ksp2(S2) + '=' + ksp2(FULL * S2) }, '；不沉淀要求 ', { tex: 'K_{\\mathrm{sp}}>0.010\\times' + ksp2(S2) + '=' + ksp2(C0 * S2) }, '。'],
        ['CuS、PbS、CdS 的 ', { tex: 'K_{\\mathrm{sp}}' }, ' 为 ', { tex: ksp2(KSP.CuS) + '、' + ksp2(KSP.PbS) + '、' + ksp2(KSP.CdS) }, '，残留 ', { tex: '[\\mathrm{M^{2+}}]=K_{\\mathrm{sp}}/[\\mathrm{S^{2-}}]' }, ' 分别为 ', { tex: ksp2(KSP.CuS / S2) + '、' + ksp2(KSP.PbS / S2) + '、' + ksp2(KSP.CdS / S2) }, '，都完全。HgS 的溶度积比 CuS 小得多，SnS 在 10⁻²⁵ 量级，也完全；Bi₂S₃ 和 As、Sb 的硫化物化学式类型不同，不逐个算，它们沉淀完全是实验事实。'],
        ['ZnS（', { tex: ksp2(KSP.ZnS) }, '）：', { tex: 'Q/K_{\\mathrm{sp}}=' + sci(C0 * S2 / KSP.ZnS) }, '，按平衡应沉淀约 ' + Math.floor((1 - KSP.ZnS / S2 / C0) * 100) + '%，残留 ', { tex: ksp2(KSP.ZnS / S2) }, '。实验上它在这个酸度下短时间内不析出，及时过滤就留在溶液里（图中橙色虚框）。'],
        ['酸度的界限：CdS 沉淀完全要求 ', { tex: '[\\mathrm{H^+}]\\le' + ksp2(Math.sqrt(PH2S * FULL / KSP.CdS)) }, '，ZnS 不沉淀要求 ', { tex: '[\\mathrm{H^+}]>' + ksp2(Math.sqrt(PH2S * C0 / KSP.ZnS)) }, '。换另一套手册值（', { tex: 'K_{\\mathrm{a2}}=7.1\\times10^{-15}' }, '，', { tex: '[\\mathrm{H^+}]^2[\\mathrm{S^{2-}}]=' + ksp2(PALT) }, '），两个界限是 ', { tex: ksp2(Math.sqrt(PALT * FULL / KSP.CdS)) }, ' 和 ', { tex: ksp2(Math.sqrt(PALT * C0 / KSP.ZnS)) }, '，0.30 盐酸里 ZnS 的 ', { tex: 'Q/K_{\\mathrm{sp}}=' + ksp2(C0 * PALT / 0.09 / KSP.ZnS) }, '，不到溶度积。这类计算只能定数量级，0.3 是实验定的：酸度低了 ZnS、CoS、NiS 混进来，高了 CdS、PbS、SnS 沉淀不完全。'],
        ['不沉淀的：CoS ', { tex: 'Q/K_{\\mathrm{sp}}=' + ksp2(C0 * S2 / KSP.CoS) }, '，NiS ', { tex: ksp2(C0 * S2 / KSP.NiS) }, '，FeS ', { tex: ksp2(C0 * S2 / KSP.FeS) }, '，MnS ', { tex: ksp2(C0 * S2 / KSP.MnS) }, '，都小于 1。'],
        ['组内：沉淀用 Na₂S 溶液处理，As、Sb、Sn(IV) 的硫化物和 HgS 溶解（锡组），PbS、Bi₂S₃、CuS、CdS 不溶（铜组）；铜组硫化物溶于热的稀硝酸，HgS 要王水才溶。']],
      rows: [row('CuS', C0, KSP.CuS / S2, 'full'), row('PbS', PB1, KSP.PbS / S2, 'full'), row('CdS', C0, KSP.CdS / S2, 'full'), row('ZnS', C0, KSP.ZnS / S2, 'kin'),
        row('CoS', C0, null, 'none', 'Q/Ksp = ' + sci(C0 * S2 / KSP.CoS)), row('NiS', C0, null, 'none', 'Q/Ksp = ' + sci(C0 * S2 / KSP.NiS)), row('FeS', C0, null, 'none', 'Q/Ksp = ' + sci(C0 * S2 / KSP.FeS)), row('MnS', C0, null, 'none', 'Q/Ksp = ' + sci(C0 * S2 / KSP.MnS))] },
    { name: '第三组', head: ['第三组：', { tex: '\\mathrm{NH_3}' }, '–', { tex: '\\mathrm{NH_4Cl}' }, ' 缓冲溶液把 pH 控制在 9 左右，加热，加 ', { tex: '\\mathrm{(NH_4)_2S}' }, '（总硫按 0.10 计）。'],
      ppt: ['Mn²⁺（MnS 肉色）', 'Zn²⁺（ZnS 白）', 'Fe（FeS 黑）', 'Co²⁺（CoS 黑）', 'Ni²⁺（NiS 黑）', 'Al³⁺（Al(OH)₃ 白）', 'Cr³⁺（Cr(OH)₃ 灰绿）'], stay: ['Ba²⁺', 'Sr²⁺', 'Ca²⁺', 'Mg²⁺', 'K⁺', 'Na⁺', 'NH₄⁺'],
      calc: [
        ['pH = 9.0 时 ', { tex: '\\delta(\\mathrm{S^{2-}})=' + ksp2(D3) }, '，', { tex: '[\\mathrm{S^{2-}}]=' + ksp2(S3) }, '。溶度积最大的 MnS 残留 ', { tex: ksp2(KSP.MnS) + '/' + ksp2(S3) + '=' + ksp2(KSP.MnS / S3) }, '，其余硫化物残留更少，见图。'],
        [{ tex: '\\mathrm{Fe^{3+}}' }, ' 在第二组通 ', { tex: '\\mathrm{H_2S}' }, ' 时已被还原成 ', { tex: '\\mathrm{Fe^{2+}}' }, '，这里以 FeS 沉淀；', { tex: '\\mathrm{Al^{3+}}' }, '、', { tex: '\\mathrm{Cr^{3+}}' }, ' 在水溶液里没有稳定的硫化物，以氢氧化物沉淀。'],
        [{ tex: 'c(\\mathrm{NH_3}):c(\\mathrm{NH_4^+})=1:2' }, ' 时 pH = ' + pHbuf.toFixed(2) + '；0.010 的 ', { tex: '\\mathrm{Mg^{2+}}' }, ' 开始沉淀的 pH 是 ', { tex: '14.00+\\tfrac12\\lg(' + kt(KSP.MgOH2) + '/0.010)=' + pHmg.toFixed(2) }, '。缓冲溶液把 pH 卡在它下面，Mg(OH)₂ 不沉淀；pH 再高 Al(OH)₃ 也会溶成 [Al(OH)₄]⁻。铵盐还是电解质，促使硫化物和氢氧化物的胶体凝聚。']],
      rows: [row('MnS', C0, KSP.MnS / S3, 'full'), row('FeS', C0, KSP.FeS / S3, 'full'), row('ZnS', C0, KSP.ZnS / S3, 'full'), row('CoS', C0, KSP.CoS / S3, 'full'), row('NiS', C0, KSP.NiS / S3, 'full'),
        row('Mg(OH)₂', C0, null, 'none', 'pH ' + pHbuf.toFixed(2) + ' < ' + pHmg.toFixed(2))] },
    { name: '第四组', head: ['第四组：仍在 ', { tex: '\\mathrm{NH_3}' }, '–', { tex: '\\mathrm{NH_4Cl}' }, ' 溶液（pH 约 9）里加 ', { tex: '\\mathrm{(NH_4)_2CO_3}' }, '（总碳酸按 0.10 计），温热到 60–70 ℃，', { tex: '[\\mathrm{CO_3^{2-}}]=' + ksp2(CO3) }, '。'],
      ppt: ['Ba²⁺（BaCO₃ 白）', 'Sr²⁺（SrCO₃ 白）', 'Ca²⁺（CaCO₃ 白）'], stay: ['Mg²⁺', 'K⁺', 'Na⁺', 'NH₄⁺'],
      calc: [
        ['pH = 9.0 时 ', { tex: '\\delta(\\mathrm{CO_3^{2-}})=' + ksp2(CO3 / 0.10) }, '，', { tex: '[\\mathrm{CO_3^{2-}}]=' + ksp2(CO3) }, '。残留 ', { tex: '[\\mathrm{Ca^{2+}}]=' + ksp2(KSP.CaCO3 / CO3) }, '，', { tex: '[\\mathrm{Sr^{2+}}]=' + ksp2(KSP.SrCO3 / CO3) }, '，', { tex: '[\\mathrm{Ba^{2+}}]=' + ksp2(KSP.BaCO3 / CO3) }, '，都已完全。pH 低于 ' + pHmg.toFixed(2) + '，Mg(OH)₂ 不沉淀。'],
        ['MgCO₃（', { tex: kt(KSP.MgCO3) }, '）：', { tex: 'Q/K_{\\mathrm{sp}}=' + ksp2(C0 * CO3 / KSP.MgCO3) }, '，按浓度算已过饱和。它很容易保持过饱和，铵盐浓时离子强度又大，实际上基本留在溶液里（图中橙色虚框）。'],
        ['窗口：CaCO₃ 沉淀完全要求 ', { tex: '[\\mathrm{CO_3^{2-}}]\\ge' + kt(KSP.CaCO3) + '/1.0\\times10^{-5}=' + ksp2(KSP.CaCO3 / FULL) }, '；MgCO₃ 不沉淀要求 ', { tex: '[\\mathrm{CO_3^{2-}}]<' + kt(KSP.MgCO3) + '/0.010=' + ksp2(KSP.MgCO3 / C0) }, '。只有两倍宽。'],
        ['铵盐加到 ', { tex: 'c(\\mathrm{NH_3}):c(\\mathrm{NH_4^+})\\approx1:' + Math.round(1.77e-5 / 1e-6) }, '，pH 降到 8.0，', { tex: '[\\mathrm{CO_3^{2-}}]=' + ksp2(CO3b) }, '，MgCO₃ 的 ', { tex: 'Q/K_{\\mathrm{sp}}=' + ksp2(C0 * CO3b / KSP.MgCO3) }, '，可是残留 ', { tex: '[\\mathrm{Ca^{2+}}]=' + ksp2(KSP.CaCO3 / CO3b) }, '，已贴近 ', { tex: '10^{-5}' }, '；pH 7.5 时残留 ', { tex: ksp2(KSP.CaCO3 / CO3c) }, '，不完全。铵盐太少 Mg²⁺ 会沉淀，太多本组沉淀不完全，所以要适量。']],
      rows: [row('CaCO₃', C0, KSP.CaCO3 / CO3, 'full'), row('SrCO₃', C0, KSP.SrCO3 / CO3, 'full'), row('BaCO₃', C0, KSP.BaCO3 / CO3, 'full'), row('MgCO₃', C0, KSP.MgCO3 / CO3, 'kin')] },
    { name: '第五组', head: ['第五组：不加组试剂。'],
      ppt: [], stay: ['Mg²⁺', 'K⁺', 'Na⁺', 'NH₄⁺（另取原试液鉴定）'],
      calc: [
        [{ tex: '\\mathrm{Mg^{2+}}' }, '、', { tex: '\\mathrm{K^+}' }, '、', { tex: '\\mathrm{Na^+}' }, ' 的氯化物、硫化物、碳酸盐在前面各步的条件下都不沉淀，留在最后的溶液里逐个鉴定。'],
        [{ tex: '\\mathrm{NH_4^+}' }, ' 要另取原试液鉴定，因为分离过程中加进了大量铵盐。铁的价态也要取原试液鉴定：', { tex: '\\mathrm{H_2S}' }, ' 把 ', { tex: '\\mathrm{Fe^{3+}}' }, ' 还原了。']],
      rows: [row('Mg²⁺', C0, null, 'none', '留在溶液'), row('K⁺', C0, null, 'none', '留在溶液'), row('Na⁺', C0, null, 'none', '留在溶液')] }
  ];

  let cur = 0;
  const ctl = Plot.controls(el);
  const btns = steps.map((s, i) => ctl.button(s.name, () => go(i)));
  ctl.button('下一步', () => go((cur + 1) % steps.length));
  const headBox = Plot.readout(el);
  const p = Plot.make(el, { x: [-23, 0], y: [0, 9.6], height: 330, axes: false, grid: false });
  const body = Plot.readout(el);
  const fill = Plot.fill;
  const LG0 = -23, LAB = -19.4, NOTE = -5.3;   // NOTE: right edge of the row annotations, just left of the red 10⁻⁵ line, so that line never runs through them
  p.draw = g => {
    const st = steps[cur], n = st.rows.length, small = g.W < 520, top = g.y1;
    const fs = small ? 11 : 12.5;
    // frame: ticks every three decades, the two reference lines
    for (let e = -18; e <= -3; e += 3) {
      g.line(e, 0.75, e, top - 0.9, { color: g.c.grid, width: 1 });
      g.text(e, 0.35, '10' + String(e).split('').map(ch => SUP[ch]).join(''), { align: 'center', color: g.c.muted, size: fs - 0.5 });
    }
    g.line(-2, 0.75, -2, top - 0.9, { color: g.c.muted, width: 1.4, dash: [5, 4] });
    g.line(-5, 0.75, -5, top - 0.9, { color: g.c.red, width: 1.4, dash: [5, 4] });
    g.text(-1.85, top - 0.55, '起始', { color: g.c.muted, size: fs });
    g.text(-5.15, top - 0.55, '完全 10⁻⁵', { align: 'right', color: g.c.red, size: fs });
    g.text(LG0 + 0.2, top - 0.55, small ? '浓度 / mol·L⁻¹' : '平衡浓度 / mol·L⁻¹（对数坐标）', { color: g.c.muted, size: fs - 0.5 });
    const dy = (top - 1.9) / Math.max(n, 4), y0 = top - 1.25 - dy / 2;
    st.rows.forEach((r, i) => {
      const y = y0 - i * dy, a = Math.log10(r.c), h = Math.min(0.42, dy * 0.38);
      g.text(LAB, y, r.lab, { align: 'right', color: r.kind === 'full' || r.kind === 'part' ? g.c.red : g.c.ink, size: fs + 0.5 });
      if (r.kind === 'over') {
        g.dot(-2, y, { color: g.c.blue, r: 4.5 });
        g.text(NOTE, y, r.note, { align: 'right', color: g.c.ink2, size: fs });
        return;
      }
      if (r.kind === 'none') {
        g.dot(a, y, { color: g.c.blue, r: 4.5 });
        g.text(Math.min(a - 0.5, NOTE), y, r.note + (r.note === '留在溶液' ? '' : '，不沉淀'), { align: 'right', color: g.c.blue, size: fs });
        return;
      }
      const b = Math.log10(r.res);
      if (r.kind === 'kin') {
        g.rect(b, y - h / 2, a - b, h, { stroke: g.c.orange, width: 1.6, dash: [4, 3], fill: g.c.orange, alpha: 0.08 });
        g.dot(a, y, { color: g.c.blue, r: 4.5 });
        g.text(Math.min(b - 0.35, NOTE), y, '按本页常数残留 ' + sci(r.res) + '，未析出', { align: 'right', color: g.c.orange, size: fs });
        return;
      }
      g.rect(b, y - h / 2, a - b, h, { fill: g.c.red, alpha: r.kind === 'part' ? 0.3 : 0.75, stroke: g.c.red, width: 1.2 });
      if (Math.abs(a + 2) > 0.05) g.dot(a, y, { color: g.c.muted, r: 3, hollow: true });
      const vt = sci(r.res) + (r.kind === 'part' ? '，不完全' : '');
      if (b > -12) g.text(Math.min(b - 0.35, NOTE), y, vt, { align: 'right', color: g.c.red, size: fs });   // short bar: value to its left
      else g.text(b, y + h / 2 + 0.05, vt, { align: 'left', base: 'bottom', color: g.c.red, size: fs });
    });
  };
  function go(i) {
    cur = i; const st = steps[i];
    btns.forEach((b, k) => { b.style.borderColor = k === i ? 'var(--l1)' : ''; b.style.color = k === i ? 'var(--l1)' : ''; b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
    headBox.el.innerHTML = ''; fill(headBox.el, st.head);
    const d = body.el; d.innerHTML = '';
    const line = (lab, items, red) => { const q = document.createElement('div'); const b = document.createElement('b'); b.textContent = lab; q.appendChild(b); const s = document.createElement('span'); s.textContent = items.length ? items.join('、') : '无'; if (red && items.length) s.style.color = 'var(--l1)'; q.appendChild(s); d.appendChild(q); };
    line('沉淀下去（红）：', st.ppt, true);
    line('留在溶液：', st.stay, false);
    const ul = document.createElement('ul'); ul.style.margin = '6px 0 0'; ul.style.paddingLeft = '1.2em';
    st.calc.forEach(c => { const li = document.createElement('li'); fill(li, c); ul.appendChild(li); });
    d.appendChild(ul);
    const lg = document.createElement('div'); lg.style.color = 'var(--muted)'; lg.style.fontSize = '13px'; lg.style.marginTop = '6px';
    lg.textContent = '图中红条从起始浓度画到平衡时的残留浓度，越过红色虚线就算沉淀完全；淡红条是沉淀了但不完全；蓝点是不沉淀、留在溶液里的离子；橙色虚框是按本页常数算已过饱和、实际留在溶液里的。';
    d.appendChild(lg);
    p.redraw();
  }
  go(0);
});
