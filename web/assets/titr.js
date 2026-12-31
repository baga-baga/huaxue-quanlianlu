/* titr.js：滴定台。
   前半段 TitrCore 不碰 DOM：十九种滴定的平衡计算（全部用二分解严格的平衡式）、指示剂、颜色成分，node 里 require 就能用，自测在 tools/titr-test.js。
   后半段是画面：滴定管、锥形瓶、坐标纸、练手和考核。 */
(function (root, make) { const T = make(); if (typeof module === 'object' && module.exports) module.exports = T; else root.TitrCore = T; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const S = .0592, p10 = x => Math.pow(10, x), lg = Math.log10, KW = 1e-14;
  const bis = (f, lo, hi, n = 56) => { for (let i = 0; i < n; i++) { const m = (lo + hi) / 2; f(m) > 0 ? lo = m : hi = m; } return (lo + hi) / 2; };   // f 递减

  /* ---------- 酸碱：电荷平衡 ----------
     parts：[{n 毫摩尔, pk 各级 pKa, z0 全质子化时的电荷}]，strong：强碱阳离子减强酸阴离子（毫摩尔），V 毫升 */
  function meanZ(q, pH) { let t = 1, a = 1, b = 0; q.pk.forEach((k, i) => { t *= p10(pH - k); a += t; b += (i + 1) * t; }); return q.z0 - b / a; }
  const solvePH = (parts, strong, V) => bis(x => { let f = (p10(-x) - KW * p10(x)) * V + strong; for (const q of parts) f += q.n * meanZ(q, x); return f; }, -1.5, 15.5);

  /* ---------- 配位：EDTA 的物料平衡 ---------- */
  const PKY = [.90, 1.60, 2.00, 2.67, 6.16, 10.26], ZNH3 = [2.37, 4.81, 7.31, 9.46];
  function lgAlphaY(pH) { let s = 0, a = 1; for (let i = 5; i >= 0; i--) { s += PKY[i]; a += p10(s - (6 - i) * pH); } return lg(a); }
  const nh3 = pH => .118 / (1 + p10(9.248 - pH));                       // 氨缓冲液里的游离氨，pH 10 时是 0.10 mol/L
  const lgAlphaM = (m, pH) => m.id === 'Zn' && pH >= 7 ? lg(1 + ZNH3.reduce((s, b, i) => s + p10(b + (i + 1) * lg(nh3(pH))), 0)) : 0;
  // ms：[{id, lgK, n}]；返回 {y:[Y'], m:{id:[M']}}
  function solveY(ms, nY, V, pH) {
    const aY = lgAlphaY(pH), k = ms.map(m => p10(m.lgK - aY - lgAlphaM(m, pH))), m = {}; let y = 0;
    if (nY > 0) y = p10(bis(u => { const w = p10(u); let f = nY / V - w; ms.forEach((q, i) => { f -= q.n / V * k[i] * w / (1 + k[i] * w); }); return f; }, -30, 1, 70));
    ms.forEach((q, i) => { m[q.id] = q.n / V / (1 + k[i] * y); }); return { y, m };
  }

  /* ---------- 沉淀：银的物料平衡，几种沉淀可以同时在 ---------- */
  const KSP = { Cl: 1.77e-10, SCN: 1.03e-12, Cr: 1.12e-12, OH: 2e-8 };
  function solveAg(o) {                                                  // o：{Ag, Cl, SCN, Cr（游离铬酸根的总量）, oh, q：β1[Fe3+]，溶着的 SCN- 有 q/(1+q) 在红色配离子里}，都是 mol/L
    const fr = a => ({ Cl: Math.min(o.Cl || 0, KSP.Cl / a), SCN: Math.min(o.SCN || 0, (1 + (o.q || 0)) * KSP.SCN / a), Cr: Math.min(o.Cr || 0, KSP.Cr / a / a) });
    let a = p10(bis(u => { const x = p10(u), f = fr(x); return o.Ag - x - ((o.Cl || 0) - f.Cl) - ((o.SCN || 0) - f.SCN) - 2 * ((o.Cr || 0) - f.Cr); }, -16, 1, 64)), brown = 0;
    if (o.oh && a > KSP.OH / o.oh) { a = KSP.OH / o.oh; const f = fr(a); brown = o.Ag - a - (o.Cl || 0) + f.Cl - 2 * ((o.Cr || 0) - f.Cr); }
    const f = fr(a); return { ag: a, cl: f.Cl, scn: f.SCN, agcl: (o.Cl || 0) - f.Cl, agscn: (o.SCN || 0) - f.SCN, brick: (o.Cr || 0) - f.Cr, brown };
  }

  /* ---------- 氧化还原：得失电子相等，解 E ---------- */
  const fOx = (E, E0, n) => 1 / (1 + p10(-n * (E - E0) / S));            // 对称电对里氧化型占多少
  const E0 = { Mn: 1.45, Ce: 1.44, FeS: .68, FeCl: .70, FeP: .51, Cr: 1.00, I: .5355, SO: .08, Ox: -.49 };
  // 铬电对不对称：2c = 2[Cr2O7] + [Cr3+]
  const cr3 = (E, cT) => { const R = p10(6 * (E - E0.Cr) / S); if (!(R > 1e-200)) return 2 * cT; const d = Math.sqrt(1 + 16 * R * cT); return 4 * cT / (1 + d); };
  function solveE(k, c1, c2) {                                            // c1 滴定剂、c2 被滴定物在瓶里的总浓度（没反应时）
    if (c1 <= 0) c1 = c2 * 1e-7;
    return bis(E => {
      let got; if (k.ox === 'Cr') got = 3 * cr3(E, c1); else got = k.n1 * c1 * (1 - fOx(E, k.E1, k.n1));
      const gave = k.red === 'Ox' ? 2 * Math.max(0, c2 - Math.min(c2, p10(-2 * (E - E0.Ox) / S + 2 * lg(.01)))) : c2 * fOx(E, k.E2, 1);
      return got - gave;
    }, -1.2, 2, 60);
  }
  function solveI(cT, cI2, cKI) {                                         // Na2S2O3 滴 I2：I2 和 I3- 合并算
    if (cT <= 0) cT = cI2 * 1e-7; const at = E => { const R = p10(2 * (E - E0.SO) / S), x = 2 * cT / (1 + Math.sqrt(1 + 8 * R * cT)), r = R * x * x, i = cKI + 2 * r; return { x, r, i2: p10(2 * (E - E0.I) / S) * i * i }; };
    const E = bis(E => { const q = at(E); return cI2 - q.r - q.i2; }, -.4, 1.2, 60), q = at(E); return { E, i2: Math.max(0, Math.min(cI2, q.i2)), s2: q.x };
  }

  /* ---------- 指示剂 ----------
     up、down：用碱（氧化剂、滴定剂）往上滴、往下滴时，通常停在哪一点。a、b 是酸式（低端）和碱式（高端）的颜色 */
  const IND = {
    MO: { n: '甲基橙', pk: 3.4, r: [3.1, 4.4], up: 4.4, down: 4.0, a: '红', b: '黄', toUp: '黄色', toDown: '橙色', A: 'HMO', B: 'MO' },
    BCG: { n: '溴甲酚绿', pk: 4.9, r: [4.0, 5.6], up: 5.2, down: 4.6, a: '黄', b: '蓝', toUp: '蓝绿色', toDown: '黄绿色', A: 'tBCGa', B: 'tBCGb' },
    MR: { n: '甲基红', pk: 5.0, r: [4.4, 6.2], up: 6.2, down: 5.0, a: '红', b: '黄', toUp: '黄色', toDown: '橙色', A: 'HMR', B: 'MR' },
    BTB: { n: '溴百里酚蓝', pk: 7.3, r: [6.2, 7.6], up: 7.6, down: 6.6, a: '黄', b: '蓝', toUp: '蓝色', toDown: '黄绿色', A: 'HBTB', B: 'BTB' },
    PP: { n: '酚酞', pk: 9.1, r: [8.0, 10.0], up: 9.0, down: 8.0, a: '无', b: '红', toUp: '浅粉红色', toDown: '无色', A: '', B: 'PP' },
    TP: { n: '百里酚酞', pk: 10.0, r: [9.4, 10.6], up: 10.0, down: 9.4, a: '无', b: '蓝', toUp: '浅蓝色', toDown: '无色', A: '', B: 'tTP' },
    PM: { n: '酚酞，再加甲基橙', a: '无', b: '红', toDown: '无色，加甲基橙后再到橙色' },
    EBT: { n: '铬黑 T', use: 'pH 8～10', toUp: '纯蓝色', from: '酒红色' }, NN: { n: '钙指示剂', use: 'pH 12～13', toUp: '纯蓝色', from: '酒红色' }, XO: { n: '二甲酚橙', use: 'pH 小于 6', toUp: '亮黄色', from: '紫红色' },
    SELF: { n: '高锰酸钾自身', toUp: '浅粉红色' }, DPS: { n: '二苯胺磺酸钠', E: .84, ne: 2, toUp: '紫色', from: '无色' }, FER: { n: '邻二氮菲–亚铁', E: 1.06, ne: 1, toUp: '浅蓝色', from: '红色' },
    ST: { n: '淀粉', toUp: '无色', from: '蓝色' }, CR: { n: '铬酸钾', toUp: '砖红色' }, FE: { n: '铁铵矾', toUp: '浅红色' }
  };
  // 金属指示剂的条件稳定常数（对游离的 M）。没有显色作用时返回 null
  function lgKin(ind, m, pH) {
    if (ind === 'EBT') { const k = { Mg: 7.0, Ca: 5.4, Zn: 12.9 }[m]; return k - lg(1 + p10(11.6 - pH) + p10(17.9 - 2 * pH)); }
    if (ind === 'NN') return m === 'Ca' ? 5.85 - lg(1 + p10(13.67 - pH) + p10(22.93 - 2 * pH)) : null;
    if (ind === 'XO') return m === 'Zn' && pH <= 6.4 ? 4.8 + 1.7 * (pH - 5) : null;
    return null;
  }

  /* ---------- 十九种滴定 ----------
     c 滴定剂浓度，s 样品浓度，V0 样品体积；x 一份样品要几份滴定剂（计量点，可以有几个）；ratio = n(样品)/n(滴定剂) */
  const ab = o => Object.assign({ g: '酸碱', yl: 'pH', yr: [0, 14], ys: 2, c: .1, s: .1, V0: 20, x: [1], up: o.dir > 0 }, o);
  const ed = o => Object.assign({ g: '配位', yr: [0, 12], ys: 2, c: .02, s: .02, V0: 20, x: [1], up: true, T: 'EDTA', tf: 'EDTA', opt: { pH: 10 } }, o);
  const rx = o => Object.assign({ g: '氧化还原', yl: 'E / V', yr: [.4, 1.6], ys: .2, V0: 20, up: true }, o);
  const ag = o => Object.assign({ g: '沉淀', yl: 'pAg', yr: [0, 10], ys: 2, c: .1, s: .1, V0: 20, x: [1] }, o);
  const KIND = {
    'naoh-hcl': ab({ t: 'NaOH 滴 HCl', T: 'NaOH', S: 'HCl', dir: 1, parts: () => [], st: P => -P.s * P.V0, inds: ['PP', 'MR', 'MO', 'BTB'], sl: ['c'] }),
    'hcl-naoh': ab({ t: 'HCl 滴 NaOH', T: 'HCl', S: 'NaOH', dir: -1, parts: () => [], st: P => P.s * P.V0, inds: ['MR', 'MO', 'PP', 'BTB'], sl: ['c'] }),
    'naoh-hac': ab({ t: 'NaOH 滴 HAc', T: 'NaOH', S: 'HAc', dir: 1, pK: 4.754, pn: 'pKa', parts: P => [{ n: P.s * P.V0, pk: [P.pK], z0: 0 }], st: () => 0, inds: ['PP', 'TP', 'MR', 'MO'], sl: ['c', 'pK'] }),
    'hcl-nh3': ab({ t: 'HCl 滴 NH3', T: 'HCl', S: 'NH_3', dir: -1, pK: 4.752, pn: 'pKb', parts: P => [{ n: P.s * P.V0, pk: [14 - P.pK], z0: 1 }], st: () => 0, inds: ['MR', 'BCG', 'MO', 'PP'], sl: ['c', 'pK'] }),
    'naoh-h3po4': ab({ t: 'NaOH 滴 H3PO4', T: 'NaOH', S: 'H_3PO_4', dir: 1, x: [1, 2], tol: .01, parts: P => [{ n: P.s * P.V0, pk: [2.124, 7.205, 12.658], z0: 0 }], st: () => 0, inds: ['BCG', 'MO', 'TP', 'PP'], sl: ['c'] }),
    'naoh-h2c2o4': ab({ t: 'NaOH 滴 H2C2O4', T: 'NaOH', S: 'H_2C_2O_4', dir: 1, s: .05, x: [2], parts: P => [{ n: P.s * P.V0, pk: [1.229, 4.194], z0: 0 }], st: () => 0, inds: ['PP', 'TP', 'MR', 'MO'], sl: ['c'] }),
    'hcl-na2co3': ab({ t: 'HCl 滴混合碱', T: 'HCl', S: 'Na_2CO_3', dir: -1, tol: .01, mix: 1, opt: { mix: 'a' }, comp: P => P.mm || { a: [.05, .02, 0], b: [.05, 0, .02], c: [.06, 0, 0] }[P.mix].map(v => v * P.s / .1),
      parts: P => { const m = KIND['hcl-na2co3'].comp(P); return [{ n: (m[0] + m[2]) * P.V0, pk: [6.367, 10.251], z0: 0 }]; }, st: P => { const m = KIND['hcl-na2co3'].comp(P); return (2 * m[0] + m[1] + m[2]) * P.V0; }, inds: ['PM'], sl: ['c'] }),
    'edta-ca': ed({ t: 'EDTA 滴 Ca2+', S: 'Ca^{2+}', yl: 'pCa', M: 'Ca', ms: P => [{ id: 'Ca', lgK: 10.69, n: P.s * P.V0 }], opt: { pH: 13 }, pHs: [6, 8, 10, 12, 13], inds: ['NN', 'EBT'], sl: ['c', 'pH'] }),
    'edta-mg': ed({ t: 'EDTA 滴 Mg2+', S: 'Mg^{2+}', yl: 'pMg', M: 'Mg', ms: P => [{ id: 'Mg', lgK: 8.70, n: P.s * P.V0 }], pHs: [6, 8, 9, 10], inds: ['EBT', 'XO'], sl: ['c', 'pH'], pHm: 10.4 }),
    'edta-zn': ed({ t: 'EDTA 滴 Zn2+', S: 'Zn^{2+}', yl: "pZn'", yr: [0, 14], M: 'Zn', ms: P => [{ id: 'Zn', lgK: 16.50, n: P.s * P.V0 }], opt: { pH: 5.5 }, pHs: [2, 4, 5.5, 10], inds: ['XO', 'EBT'], sl: ['c', 'pH'], pHm: 10.4 }),
    'edta-hard': ed({ t: 'EDTA 测水的硬度', S: 'Ca^{2+} + Mg^{2+}', c: .01, s: .0016, V0: 100, hard: 1, comp: P => P.mm || [.0012, .0004], ms: P => { const m = KIND['edta-hard'].comp(P); return P.pH >= 12 ? [{ id: 'Ca', lgK: 10.69, n: m[0] * P.V0 }] : [{ id: 'Ca', lgK: 10.69, n: m[0] * P.V0 }, { id: 'Mg', lgK: 8.70, n: m[1] * P.V0 }]; }, pHs: [10, 13], inds: ['EBT', 'NN'], sl: [] }),
    'kmno4-fe': rx({ t: 'KMnO4 滴 Fe2+', T: 'KMnO_4', S: 'Fe^{2+}', c: .02, s: .1, x: [.2], ox: 'Mn', n1: 5, E1: E0.Mn, E2: E0.FeS, inds: ['SELF', 'DPS'], sl: ['c'], dark: 1 }),
    'kmno4-c2o4': rx({ t: 'KMnO4 滴 H2C2O4', T: 'KMnO_4', S: 'H_2C_2O_4', c: .02, s: .05, x: [.4], ox: 'Mn', red: 'Ox', n1: 5, E1: E0.Mn, yr: [-1, 2], ys: .5, inds: ['SELF'], sl: [], opt: { temp: 25 }, dark: 1 }),
    'k2cr2o7-fe': rx({ t: 'K2Cr2O7 滴 Fe2+', T: 'K_2Cr_2O_7', S: 'Fe^{2+}', c: .01667, s: .1, x: [1 / 6], ox: 'Cr', inds: ['DPS', 'FER'], sl: ['c'], opt: { acid: 0 }, dark: 1 }),
    'ce-fe': rx({ t: 'Ce4+ 滴 Fe2+', T: 'Ce^{4+}', S: 'Fe^{2+}', c: .1, s: .1, x: [1], ox: 'Ce', n1: 1, E1: E0.Ce, E2: E0.FeS, inds: ['FER', 'DPS'], sl: ['c'], dark: 1 }),
    'na2s2o3-i2': rx({ t: 'Na2S2O3 滴 I2', T: 'Na_2S_2O_3', S: 'I_2', c: .1, s: .05, x: [2], up: false, yr: [0, .8], inds: ['ST'], sl: ['c'] }),
    'agno3-cl': ag({ t: 'AgNO3 滴 Cl−（莫尔法）', T: 'AgNO_3', S: 'Cl^-', up: false, inds: ['CR'], opt: { pH: 8, cr: .005 }, pHs: [4, 8, 12], sl: ['c'] }),
    'scn-ag': ag({ t: 'NH4SCN 滴 Ag+（佛尔哈德法）', T: 'NH_4SCN', S: 'Ag^+', up: true, yr: [0, 12], inds: ['FE'], sl: ['c'] }),
    'scn-cl': ag({ t: 'NH4SCN 返滴 Cl−（佛尔哈德法）', T: 'NH_4SCN', S: 'Cl^-', up: true, yr: [0, 12], s: .06, cAg: .1, VAg: 25, back: 1, inds: ['FE'], opt: { oil: 0 }, sl: [] })
  };
  Object.keys(KIND).forEach(k => { KIND[k].id = k; }); [KIND, IND].forEach(o => Object.setPrototypeOf(o, null));   // 地址里写 constructor 之类的字，查表得是没有
  const params = (id, o) => { const k = KIND[id]; return Object.assign({ c: k.c, s: k.s, V0: k.V0 }, k.pK ? { pK: k.pK } : {}, k.opt, k.back ? { cAg: k.cAg, VAg: k.VAg } : {}, k.inds ? { ind: k.inds[0] } : {}, o); };

  // 计量点体积，可以有几个
  function eq(id, P) {
    const k = KIND[id]; if (k.mix) { const m = k.comp(P); return [(m[0] + m[1]) * P.V0 / P.c, (2 * m[0] + m[1] + m[2]) * P.V0 / P.c]; }
    if (k.ms) return [k.ms(P).reduce((s, m) => s + m.n, 0) / P.c]; if (k.back) return [(P.cAg * P.VAg - P.s * P.V0) / P.c];
    return k.x.map(x => x * P.s * P.V0 / P.c);
  }
  const vol = (id, P, V) => P.V0 + V + (KIND[id].back ? P.VAg : 0);
  const redK = (k, P) => k.ox === 'Cr' ? { ox: 'Cr', E2: P.acid ? E0.FeP : E0.FeCl } : k;
  const crFree = P => 1 / (1 + p10(6.495 - P.pH));
  // 这一刻瓶里是什么。free：返滴氯离子时氯化银不参加（滤掉了、包住了，或者还没来得及转化）
  function state(id, P, V, free) {
    const k = KIND[id], Vt = vol(id, P, V), nT = P.c * V;
    if (k.g === '酸碱') { const y = solvePH(k.parts(P), k.st(P) + k.dir * nT, Vt); return { y, pH: y, Vt }; }
    if (k.g === '配位') { const ms = k.ms(P), r = solveY(ms, nT, Vt, P.pH), w = k.M || (P.pH >= 12 ? 'Ca' : 'Mg'); return { y: -lg(r.m[w]), m: r.m, ms, w, Vt }; }
    if (k.g === '氧化还原') { if (id === 'na2s2o3-i2') { const r = solveI(nT / Vt, P.s * P.V0 / Vt, .2 * P.V0 / Vt); return Object.assign(r, { y: r.E, Vt }); } const y = solveE(redK(k, P), nT / Vt, P.s * P.V0 / Vt); return { y, E: y, Vt, c1: nT / Vt, c2: P.s * P.V0 / Vt }; }
    let r; const q = p10(2.95) * .015 * 45 / Vt, Clt = P.s * P.V0 / Vt;
    if (id === 'agno3-cl') { const oh = P.pH > 9 ? p10(P.pH - 14) : 0; r = solveAg({ Ag: nT / Vt, Cl: Clt, Cr: P.cr * 40 / Vt * crFree(P), oh }); r.ag0 = solveAg({ Ag: nT / Vt, Cl: Clt, oh }).ag; }   // 曲线照书上画，不计指示剂耗掉的那一点银
    else if (id === 'scn-ag') { r = solveAg({ Ag: Clt, SCN: nT / Vt, q }); r.ag0 = solveAg({ Ag: Clt, SCN: nT / Vt }).ag; }
    else { const Cl = P.s * P.V0, Ag = P.cAg * P.VAg; r = P.oil || free ? solveAg({ Ag: (Ag - Cl) / Vt, SCN: nT / Vt, q }) : solveAg({ Ag: Ag / Vt, Cl: Cl / Vt, SCN: nT / Vt, q }); if (P.oil || free) r.agcl = Cl / Vt; }
    return Object.assign(r, { y: Math.min(16, -lg(r.ag0 || r.ag)), Vt, fescn: r.scn * q / (1 + q) });
  }
  const value = (id, P, V) => state(id, P, V).y;

  // 指示剂变完了没有（V 越大越“完”）
  function changed(id, P, V, step) {
    const k = KIND[id], s = state(id, P, V), I = IND[P.ind];
    if (k.g === '酸碱') { if (P.ind === 'PM') return s.pH <= (step === 1 ? 4.0 : 8.3); return k.dir > 0 ? s.pH >= I.up : s.pH <= I.down; }
    if (k.g === '配位') { const e = pMep(id, P); return e == null || s.y >= e; }
    if (P.ind === 'SELF') return s.c1 * fOx(s.E, k.E1, 5) >= 2e-6 || s.c1 > s.c2 * k.x[0] * 1.02; if (P.ind === 'ST') return s.i2 <= 5e-6;
    if (P.ind === 'DPS' || P.ind === 'FER') return s.E >= I.E; if (P.ind === 'CR') return s.brick >= 1.5e-5; return s.fescn >= 6e-6;
  }
  // 金属指示剂的变色点，换算成图上那个 pM'
  function pMep(id, P) { const k = KIND[id], w = k.M || (P.pH >= 12 ? 'Ca' : 'Mg'), l = lgKin(P.ind, w, P.pH); return l == null ? null : l - lgAlphaM({ id: w }, P.pH); }
  // 指示剂本身能不能分辨：游离的颜色和结合的颜色一样时，看不到终点
  function blind(id, P) { const k = KIND[id]; if (k.g !== '配位') return ''; if (P.ind === 'EBT' && P.pH < 7) return `pH ${P.pH} 时游离的铬黑 T 自己就是红色，和配合物分不开`; if (P.ind === 'EBT' && P.pH > 11) return `pH ${P.pH} 时游离的铬黑 T 是橙色，和酒红色分不清`; if (P.ind === 'NN' && P.pH < 11) return `pH ${P.pH} 时钙指示剂不和钙显色`; if (P.ind === 'XO' && P.pH > 6.3) return 'pH 高于 6.3 时二甲酚橙自己就是红色，分不出终点'; if (P.ind === 'XO' && k.M !== 'Zn') return '二甲酚橙不和镁显色'; return ''; }
  // 指示剂在哪个体积变色。滴到 50 mL 也不变是 Infinity，一开始就变是 0
  function endpoint(id, P, step) {
    if (blind(id, P)) return NaN; if (changed(id, P, 0, step)) return 0; if (!changed(id, P, 50, step)) return Infinity; let a = 0, b = 50; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; changed(id, P, m, step) ? b = m : a = m; } return b;
  }
  // 突跃、计量点、终点误差，一次算齐
  function report(id, P) {
    const k = KIND[id], v = eq(id, P), tol = k.tol || .001, last = v[v.length - 1], sp = v.map((V, i) => { const d = tol * V; return { V, y: value(id, P, V), lo: value(id, P, V - d), hi: value(id, P, V + d) }; });
    const ep = k.mix ? [endpoint(id, P, 0), endpoint(id, P, 1)] : [endpoint(id, P)], near = V => { let j = 0; v.forEach((q, i) => { if (Math.abs(q - V) < Math.abs(v[j] - V)) j = i; }); return j; };
    const at = k.mix ? [0, 1] : [isFinite(ep[0]) ? near(ep[0]) : v.length - 1];
    return { sp, tol, last, ep, at, err: ep.map((e, i) => e / v[at[i]] - 1), blind: blind(id, P) };
  }

  /* ---------- 颜色成分：[[吸收带, mol/L]…]，和浑浊 ----------
     d：{I2 被淀粉裹住的碘, mno4 还没反应的高锰酸根 mol/L, starch, mo} */
  const BAND = { tBCGa: [[444, 16000, 84]], tBCGb: [[616, 38000, 92]], tTP: [[598, 36000, 92]], tXO: [[420, 18000, 80]], tXOM: [[560, 26000, 80], [490, 12000, 90]], tXOr: [[578, 28000, 96], [490, 12000, 90]], tNN: [[636, 19000, 118], [580, 9000, 90]], tNNM: [[540, 20000, 100], [480, 13000, 90]], tDPS: [[550, 21000, 95]], tFERo: [[600, 2400, 130]], tFe: [[396, 2.2, 90]], tFeSCN: [[494, 4800, 116]] };
  function look(id, P, V, d = {}) {
    const k = KIND[id], s = state(id, P, V, d.free), b = [], ci = 5e-4 / s.Vt, out = { b, turb: 0, brick: 0, brown: 0, s };
    if (k.g === '酸碱') {
      const put = (n, q = 1) => { const I = IND[n], x = 1 / (1 + p10((I.A ? 1 : 2) * (I.pk - s.pH))); if (I.A) b.push([I.A, ci * q * (1 - x)]); b.push([I.B, ci * q * x]); };
      if (P.ind === 'PM') { put('PP', .22); if (d.mo) put('MO'); } else put(P.ind, { PP: .22, TP: .4 }[P.ind]);   // 单色指示剂只加一两滴，终点才是浅色
    } else if (k.g === '配位') {
      const pH = P.pH; let q = 0; const f = {}; for (const m of s.ms) { const l = lgKin(P.ind, m.id, pH); f[m.id] = l == null ? 0 : p10(l - lgAlphaM(m, pH)) * s.m[m.id]; q += f[m.id]; } const free = 1 / (1 + q), c = ci * 1.6;
      if (P.ind === 'EBT') { const a = p10(17.9 - 2 * pH), h = p10(11.6 - pH), t = 1 + a + h; b.push(['H2EBT', c * free * a / t], ['HEBT', c * free * h / t], ['EBT', c * free / t]); for (const m in f) b.push([m + 'EBT', c * free * f[m]]); }
      else if (P.ind === 'NN') b.push(['tNN', c * free], ['tNNM', c * (1 - free)]); else b.push([pH > 6.3 ? 'tXOr' : 'tXO', c * free], ['tXOM', c * (1 - free)]);
      if (k.hard && pH >= 12) out.turb = .25;
    } else if (id === 'na2s2o3-i2') { const i = s.i2 + (d.i2 || 0); b.push(['I3', d.starch ? i * .08 : i * .3]); if (d.starch) b.push(['StI', Math.min(6e-5, i * i / (i + 4e-6))]); }
    else if (k.g === '氧化还原') {
      const x = k.red === 'Ox' ? 0 : fOx(s.E, k.ox === 'Cr' ? redK(k, P).E2 : k.E2, 1); if (x) b.push(['tFe', (k.ox === 'Cr' ? P.acid ? 0 : .4 : .12) * x * s.c2]);
      if (k.ox === 'Mn') b.push(['MnO4', k.red === 'Ox' ? d.mno4 || 0 : s.c1 * fOx(s.E, k.E1, 5)]); if (k.ox === 'Ce') b.push(['Ce4', s.c1 * fOx(s.E, k.E1, 1)]); if (k.ox === 'Cr') { const c3 = cr3(s.E, s.c1); b.push(['Cr3', c3 * .4], ['Cr2O7', Math.max(0, s.c1 - c3 / 2) * .4]); }
      if (P.ind === 'DPS') b.push(['tDPS', 2.2 * ci * fOx(s.E, .84, 2)]); if (P.ind === 'FER') { const o = fOx(s.E, 1.06, 1); b.push(['FePhen', 3 * ci * (1 - o)], ['tFERo', 3 * ci * o]); }
    } else {
      out.turb = Math.min(1, (s.agcl + s.agscn) / .012); if (id === 'agno3-cl') { const cr = P.cr * 40 / s.Vt - s.brick, f = crFree(P); b.push(['CrO4', cr * f], ['HCrO4', cr * (1 - f)]); out.brick = s.brick; out.brown = s.brown; } else b.push(['tFeSCN', s.fescn]);
    }
    return out;
  }
  // 用化学内核的光谱算颜色：rgb 是色相（按能看清的厚度归一），a 是浓淡
  function color(C, b, path = 6) {
    const A = C.LAM.map(() => 0), kk = [1e7]; let any = 0;
    for (const [id, c] of b) { if (!(c > 1e-9)) continue; const own = BAND[id]; if (!own && !(C.D.band || {})[id]) continue; C.LAM.forEach((l, i) => { let e = 0; if (own) for (const [m, em, w] of own) { const t = (kk[0] / l - kk[0] / m) / ((kk[0] / (m - w / 2) - kk[0] / (m + w / 2)) / 2.3548); e += em * Math.exp(-.5 * t * t); } else e = C.epsAt(id, l); A[i] += e * c * path; }); }
    for (let i = 1; i < A.length - 1; i++) any = Math.max(any, A[i]); if (any < .004) return { rgb: [255, 255, 255], a: 0 };
    const f = any > 1.6 ? (1.6 + 1.1 * lg(any / 1.6)) / any : any < .9 ? .9 / any : 1; return { rgb: C.toRGB(A.map(v => p10(-v * f))), a: Math.min(1, 1 - Math.exp(-any * 2.6)) };
  }
  const TITR = { 'kmno4-fe': ['MnO4', .02], 'kmno4-c2o4': ['MnO4', .02], 'k2cr2o7-fe': ['Cr2O7', .0167], 'ce-fe': ['Ce4', .1] };   // 滴定管里有颜色的溶液
  return { KIND, IND, params, eq, state, value, changed, endpoint, report, look, color, pMep, lgKin, lgAlphaY, lgAlphaM, blind, vol, fOx, TITR, E0, KSP };
});

/* ---------------------------------------------------------------- 画面 ---------------------------------------------------------------- */
if (typeof window !== 'undefined' && window.App) (function () {
  'use strict';
  const { $, $$, esc, LS } = App, T = TitrCore, { KIND, IND } = T, clamp = Glass.clamp, lerp = Glass.lerp, f2 = v => v.toFixed(2), pc = (v, n = 2) => { const t = Math.abs(v * 100).toFixed(n); return (+t === 0 ? '' : v > 0 ? '+' : '−') + t + '%'; }, fx = s => `<span class="fx">${App.f(s)}</span>`;
  const MAX = 50, DROP = .04, KEY = 'hx-titr';

  /* ---------- 每一种滴定的文字 ----------
     see：终点看什么；how：操作上要留神的；why(r, P)：突跃为什么在这里；st：相关的站；r：n(样品)/n(滴定剂)（多个计量点时按计量点算）；rx：反应 */
  const conc = v => +v.toPrecision(3) + '', big = v => App.texsci ? App.texsci(v, 2) : v.toExponential(1);
  const half = (P, k = 1) => P.s * P.V0 / (P.V0 * (1 + P.s / P.c)) * .001 * k;      // 差 0.1% 时瓶里还剩的浓度
  const off = (want, got, why) => Math.abs(want - got) < .08 ? '' : `这是近似式。${why}，按平衡式解出来是 ${f2(got)}。`, narrow = s => Math.abs(s.hi - s.lo) < .4 ? `上下两端只差 ${f2(Math.abs(f2(s.hi) - f2(s.lo)))}，突跃看不出来了。` : '';
  const TXT = {
    'naoh-hcl': { see: '无色到浅粉红色，30 s 不褪', rx: 'H^+ + OH^- = H_2O', st: ['form-titration-strong-acid', 'def-titration-jump', 'meth-indicator-choice', 'form-endpoint-error-acid'],
      why: (r, P) => [`差 0.1% 到计量点时，瓶里还剩 $${big(half(P))}\\unit{mol\\cdot L^{-1}}$ 的 $\\ch{H^+}$，pH ${f2(r.sp[0].lo)}。多加 0.1%，过量的 $\\ch{OH^-}$ 差不多也是这么多，pH ${f2(r.sp[0].hi)}。两点只隔 ${f2(r.last * .002)} mL，一滴就跨过去了。`, 'pH 是对数。剩下的酸每少九成，pH 才升 1；越到后面剩得越少，同样一滴碱占的比例就越大，所以前面 19 mL 几乎不动，最后一滴跳几个单位。', '两种溶液的浓度每稀释 10 倍，两端各往 7 靠 1 个单位。强酸全部解离，式子里没有解离常数，突跃只由浓度定。'] },
    'hcl-naoh': { see: '甲基红由黄色到橙色', rx: 'H^+ + OH^- = H_2O', st: ['form-titration-strong-acid', 'def-titration-jump', 'meth-indicator-choice', 'prop-indicator-ph-range'],
      why: (r, P) => [`这条曲线是碱滴酸那条上下翻过来的。差 0.1% 时还剩 $${big(half(P))}\\unit{mol\\cdot L^{-1}}$ 的 $\\ch{OH^-}$，pH ${f2(r.sp[0].lo)}；过量 0.1% 时换成同样多的 $\\ch{H^+}$，pH ${f2(r.sp[0].hi)}。`, '用酸往下滴，甲基红由黄变橙，变浅变深都看得出来。酚酞由红变无色，褪色的那一刻不如显色好认，所以这里常用甲基红。'] },
    'naoh-hac': { see: '无色到浅粉红色，30 s 不褪', rx: 'HAc + OH^- = Ac^- + H_2O', st: ['form-titration-weak-acid', 'prop-titration-criterion', 'form-endpoint-error-acid', 'meth-indicator-choice'],
      why: (r, P) => [`计量点前瓶里是弱酸和它的共轭碱，是缓冲溶液，$\\mathrm{pH}=\\mathrm pK_{\\mathrm a}+\\lg\\dfrac{a}{1-a}$。差 0.1% 时 $\\dfrac{a}{1-a}=999$，突跃下端就是 $\\mathrm pK_{\\mathrm a}+3=${f2(P.pK + 3)}$，跟浓度没有关系。${off(P.pK + 3, r.sp[0].lo, '这时弱酸根的水解已经不能忽略')}`, `计量点时瓶里只有弱酸的共轭碱，它是碱，所以 pH 是 ${f2(r.sp[0].y)}，已经过了 7。`, `上端 ${f2(r.sp[0].hi)} 主要由过量的 NaOH 定，和滴盐酸一样看浓度。${narrow(r.sp[0])}酸越弱，下端抬得越高，突跃从下面被吃掉；$cK_{\\mathrm a}$ 小于 $10^{-8}$ 就准确不了。`] },
    'hcl-nh3': { see: '甲基红由黄色到橙色', rx: 'NH_3 + H^+ = NH_4^+', st: ['form-titration-weak-acid', 'thm-conjugate-pair', 'prop-titration-criterion', 'meth-indicator-choice'],
      why: (r, P) => [`氨水是弱碱，和用碱滴醋酸对称。计量点前是 $\\ch{NH_3}$–$\\ch{NH_4^+}$ 缓冲溶液，差 0.1% 时 $\\mathrm{pH}=\\mathrm pK_{\\mathrm a}(\\ch{NH_4^+})-3=${f2(14 - P.pK - 3)}$。${off(11 - P.pK, r.sp[0].lo, '这时弱碱的共轭酸也在解离，不能忽略')}${narrow(r.sp[0])}`, `计量点时瓶里是 $\\ch{NH_4^+}$，一种弱酸，pH ${f2(r.sp[0].y)}。突跃整个落在酸性区，酚酞在它前面老远就褪色了，要用甲基红。`] },
    'naoh-h3po4': { see: '溴甲酚绿由黄色到蓝绿色（第一计量点）', rx: 'H_3PO_4 + OH^- = H_2PO_4^- + H_2O', st: ['thm-stepwise-acid-titration', 'form-ph-amphoteric', 'form-distribution-polyprotic', 'meth-indicator-choice'],
      why: (r, P) => [`$K_{\\mathrm a1}/K_{\\mathrm a2}=1.2\\times10^5$，第一个质子差不多给完了，第二个才开始给，所以分成两步。第一计量点是 $\\ch{H_2PO_4^-}$ 溶液，两性物质，pH ${f2(r.sp[0].y)}，在 $\\mathrm pK_{\\mathrm a1}$ 和 $\\mathrm pK_{\\mathrm a2}$ 中间。第二计量点 pH ${f2(r.sp[1].y)}。`, '两步都有一点重叠：第一计量点时还有约 0.3% 没走完第一步，又有同样多已经走到第二步，曲线在这里是一段斜坡，准确度放宽到 1%。', '第三个质子的 $K_{\\mathrm a3}$ 只有 $2.2\\times10^{-13}$，比水强不了多少，加碱时 pH 几乎不动，没有第三个突跃。'], note: '突跃按 ±1% 取' },
    'naoh-h2c2o4': { see: '无色到浅粉红色，30 s 不褪', rx: 'H_2C_2O_4 + 2OH^- = C_2O_4^{2-} + 2H_2O', st: ['thm-stepwise-acid-titration', 'meth-standard-acid-base', 'form-titration-weak-acid'],
      why: r => [`草酸两级解离常数只差 $9.2\\times10^2$ 倍，不到 $10^4$，第一个质子还没给完第二个就开始给，中间那一步看不出突跃，两个质子合起来只有一个。`, `计量点是草酸根，弱碱，pH ${f2(r.sp[0].y)}。突跃下端是 $\\mathrm pK_{\\mathrm a2}+3$ 附近，减掉计量关系带来的 0.3，得 ${f2(r.sp[0].lo)}。用酚酞。标定 NaOH 就用这个反应。`] },
    'hcl-na2co3': { see: '酚酞刚好褪色，记下 V₁；加甲基橙，滴到橙色', rx: 'CO_3^{2-} + H^+ = HCO_3^-', st: ['meth-mixed-alkali', 'thm-stepwise-acid-titration', 'form-ph-amphoteric'], how: '第一段要慢，摇匀，免得局部的酸把碳酸氢根变成二氧化碳跑掉。',
      why: r => [`第一步 $\\ch{CO_3^{2-}}$ 变成 $\\ch{HCO_3^-}$，计量点是两性物质，pH ${f2(r.sp[0].y)}，酚酞滴到红色刚褪去，大约是 pH 8.3，正好在这里。碳酸的 $K_{\\mathrm a1}/K_{\\mathrm a2}=7.7\\times10^3$，略小于 $10^4$，这一步的曲线是斜坡，红色褪得慢，差 1% 左右是常事。`, `第二步 $\\ch{HCO_3^-}$ 变成 $\\ch{H_2CO_3}$，pH ${f2(r.sp[1].y)}，用甲基橙。`, '混着的 NaOH 在第一步就中和完，$V_1$ 比 $V_2$ 大；混着的 $\\ch{NaHCO_3}$ 要到第二步才反应，$V_2$ 比 $V_1$ 大。谁大谁小就说明了成分。'], note: '突跃按 ±1% 取' },
    'edta-ca': { see: '酒红色到纯蓝色', rx: 'Ca^{2+} + H_2Y^{2-} = CaY^{2-} + 2H^+', st: ['form-edta-titration-curve', 'thm-edta-criterion', 'form-alpha-y-h', 'prop-metal-indicator'], how: '钙指示剂和铬黑 T 的变色都慢半拍，近终点每加一滴摇几下再看。' },
    'edta-mg': { see: '酒红色到纯蓝色', rx: 'Mg^{2+} + HY^{3-} = MgY^{2-} + H^+', st: ['form-edta-titration-curve', 'meth-min-ph', 'prop-metal-indicator', 'form-alpha-y-h'], how: 'pH 10 用氨–氯化铵缓冲溶液。反应放出 H⁺，没有缓冲溶液 pH 会一路降。' },
    'edta-zn': { see: '紫红色到亮黄色（二甲酚橙）', rx: 'Zn^{2+} + H_2Y^{2-} = ZnY^{2-} + 2H^+', st: ['meth-min-ph', 'form-alpha-m', 'def-conditional-stability', 'prop-metal-indicator'], how: 'pH 5～6 用六亚甲基四胺缓冲溶液，pH 10 用氨–氯化铵缓冲溶液。' },
    'edta-hard': { see: '酒红色到纯蓝色', rx: 'M^{2+} + HY^{3-} = MY^{2-} + H^+', st: ['meth-water-hardness', 'prop-metal-indicator', 'form-edta-titration-curve'], how: '取水样 100.0 mL，加氨–氯化铵缓冲溶液到 pH 10。改用 NaOH 调到 pH 13，镁沉淀成 Mg(OH)₂，只滴到钙。',
      why: (r, P) => P.pH >= 12 ? ['pH 13 时镁都成了 $\\ch{Mg(OH)_2}$ 沉淀，EDTA 只和钙反应，终点换成钙指示剂来报。', '两次体积相减就是镁。'] : ['$\\lg K_{\\mathrm{CaY}}=10.69$ 比 $\\lg K_{\\mathrm{MgY}}=8.70$ 大，EDTA 先和钙反应，最后剩下镁。铬黑 T 也偏偏和镁结合得牢，所以红色一直守到最后那点镁被夺走才变蓝，终点由镁来报。', `水样很稀，镁的突跃只有 pMg ${f2(r.sp[0].lo)} 到 ${f2(r.sp[0].hi)}。铬黑 T 在 pMg 5.39 变色，稍早一点，误差约 ${pc(r.err[0], 1)}，测水够用了。`] },
    'kmno4-fe': { see: '浅粉红色，30 s 不褪', rx: 'MnO_4^- + 5Fe^{2+} + 8H^+ = Mn^{2+} + 5Fe^{3+} + 4H_2O', st: ['meth-permanganate', 'prop-redox-jump', 'form-equivalence-potential', 'emp-induced-reaction'], how: '在硫酸里滴。盐酸里氯离子会被带着一起氧化，多耗高锰酸钾。深色溶液读液面的上沿。',
      why: r => [`计量点前电势由铁电对定，差 0.1% 时 $c(\\ch{Fe^{3+}})/c(\\ch{Fe^{2+}})=10^3$，$\\ph=0.68+3\\times0.0592=${f2(r.sp[0].lo)}\\unit{V}$。计量点后由锰电对定，转移 5 个电子，$\\ph=1.45-3\\times0.0592/5=${f2(r.sp[0].hi)}\\unit{V}$。`, `两个端点都没有浓度，稀释十倍突跃也不变。计量点 ${f2(r.sp[0].y)} V 偏向上端，因为锰这一边电子数多。`, '高锰酸根只要 $2\\times10^{-6}\\unit{mol\\cdot L^{-1}}$ 就看得见粉红，过量半滴足够，用不着另加指示剂。'] },
    'kmno4-c2o4': { see: '浅粉红色，30 s 不褪', rx: '2MnO_4^- + 5H_2C_2O_4 + 6H^+ = 2Mn^{2+} + 10CO_2 + 8H_2O', st: ['meth-permanganate', 'emp-autocatalysis', 'prop-redox-rate-factors', 'def-standard-solution'], how: '先加热到 75～85 ℃。第一滴等紫色褪了再加第二滴。深色溶液读液面的上沿。',
      why: () => ['这个反应的麻烦在快慢。室温下草酸和高锰酸根几乎不动，加热到 75～85 ℃ 才来得及；超过 90 ℃ 草酸自己分解，结果就不准了。', '开头几滴褪得特别慢，因为瓶里还没有 $\\ch{Mn^{2+}}$。它是这个反应的催化剂，又是产物，滴进去几滴以后越滴越快，叫自动催化。', '开头滴快了，来不及反应的高锰酸根在热酸里自己分解，白白多耗，标出来的浓度偏低。', '草酸电对不可逆，实测的电势和这条算出来的曲线有出入，看它在计量点跳起来的位置就行。'] },
    'k2cr2o7-fe': { see: '绿色到紫色', rx: 'Cr_2O_7^{2-} + 6Fe^{2+} + 14H^+ = 2Cr^{3+} + 6Fe^{3+} + 7H_2O', st: ['meth-dichromate', 'prop-redox-indicator-range', 'prop-potential-complex', 'prop-redox-jump'],
      why: (r, P) => [P.acid ? `加了磷酸，$\\ch{Fe^{3+}}$ 被结合成无色的配合物，铁电对的条件电势从 0.70 V 降到 0.51 V，突跃下端跟着降到 ${f2(r.sp[0].lo)} V。二苯胺磺酸钠在 0.84 V 变色，落进了突跃。` : `在盐酸里铁电对的条件电势是 0.70 V，突跃下端 $0.70+0.18=${f2(r.sp[0].lo)}\\unit{V}$。二苯胺磺酸钠在 0.84 V 就变紫，还没到突跃，这时有 0.43% 的 $\\ch{Fe^{2+}}$ 没滴到。加磷酸能把下端拉下来。`, `上端由铬电对定，约 ${f2(r.sp[0].hi)} V。电子数是 6，这一端贴着铬电对的条件电势 1.00 V。`, '磷酸还顺手去掉了 $\\ch{Fe^{3+}}$ 的黄色，紫色更好认。'] },
    'ce-fe': { see: '红色到浅蓝色', rx: 'Ce^{4+} + Fe^{2+} = Ce^{3+} + Fe^{3+}', st: ['meth-redox-titration-curve', 'prop-redox-jump', 'form-equivalence-potential', 'prop-redox-indicator-range'],
      why: r => [`书上算曲线用的就是这个例子。计量点前按铁电对算，差 0.1% 是 $0.68+0.18=${f2(r.sp[0].lo)}\\unit{V}$；计量点后按铈电对算，过 0.1% 是 $1.44-0.18=${f2(r.sp[0].hi)}\\unit{V}$。`, `两边都是一个电子，计量点正好在中间，$(1.44+0.68)/2=${f2(r.sp[0].y)}\\unit{V}$。邻二氮菲–亚铁的 1.06 V 和它重合。`] },
    'na2s2o3-i2': { see: '蓝色刚好褪去', rx: 'I_2 + 2S_2O_3^{2-} = 2I^- + S_4O_6^{2-}', st: ['meth-iodometry', 'def-redox-indicator', 'meth-redox-titration-calc'], how: '先不加淀粉，滴到浅黄色再加。',
      why: r => [`计量点前电势由 $\\ch{I_2/I^-}$ 定，在 0.5 V 上下；计量点后由 $\\ch{S_4O_6^{2-}/S_2O_3^{2-}}$ 定，它的标准电势只有 0.08 V。两头差四百多毫伏，反应完全，突跃从 ${f2(r.sp[0].lo)} V 掉到 ${f2(r.sp[0].hi)} V。`, '淀粉遇到一点点碘就显深蓝，碘一没有蓝色就没了。加早了，淀粉把大量的碘裹在里面，到终点还在一点一点往外放，蓝色拖着不褪，人就会滴过头。等溶液变成浅黄色再加。'] },
    'agno3-cl': { see: '出现砖红色，摇动不消失', rx: 'Ag^+ + Cl^- = AgCl↓', st: ['meth-mohr', 'form-precip-titration-curve', 'meth-fractional-precipitation', 'thm-precipitate-conversion'], how: '每滴一滴都要用力摇，把局部生成的铬酸银摇散。',
      why: (r, P) => [`差 0.1% 时剩下的 $\\ch{Cl^-}$ 压着氯化银，$[\\ch{Ag^+}]=K_{\\mathrm{sp}}/[\\ch{Cl^-}]$，pAg ${f2(r.sp[0].lo)}；过 0.1% 时 $\\ch{Ag^+}$ 多出来，pAg ${f2(r.sp[0].hi)}。计量点 $\\tfrac12\\mathrm pK_{\\mathrm{sp}}=4.88$。`, '$\\ch{Ag_2CrO_4}$ 要等 $[\\ch{Ag^+}]=\\sqrt{K_{\\mathrm{sp}}/[\\ch{CrO_4^{2-}}]}$ 才出来。铬酸根约 $5\\times10^{-3}\\unit{mol\\cdot L^{-1}}$ 时，这个点是 pAg 4.82，正好在突跃里。', P.pH < 6.5 ? `现在 pH ${P.pH}，铬酸根大半结合了 $\\ch{H^+}$，要更多的 $\\ch{Ag^+}$ 才沉淀，砖红色来得晚。` : P.pH > 10.5 ? `现在 pH ${P.pH}，$\\ch{Ag^+}$ 先变成棕黑色的 $\\ch{Ag_2O}$，盖住了终点。` : 'pH 要在 6.5～10.5。低了铬酸根变成铬酸氢根，高了出棕黑色的氧化银。'] },
    'scn-ag': { see: '白色浑浊里透出浅红色', rx: 'Ag^+ + SCN^- = AgSCN↓', st: ['meth-volhard', 'form-precip-titration-curve', 'def-argentometry'], how: '硫氰酸银会吸住 Ag⁺，要用力摇，不然红色来得早。',
      why: r => [`$K_{\\mathrm{sp}}(\\ch{AgSCN})=1.03\\times10^{-12}$，比氯化银小得多，突跃也宽：pAg 从 ${f2(r.sp[0].lo)} 到 ${f2(r.sp[0].hi)}。`, '$\\ch{Ag^+}$ 沉淀完，稍过量的 $\\ch{SCN^-}$ 就和 $\\ch{Fe^{3+}}$ 配成红色的 $\\ch{[FeSCN]^{2+}}$。', '这个方法在硝酸里做，$\\ch{Fe^{3+}}$ 不水解，碳酸根、磷酸根也不捣乱。'] },
    'scn-cl': { see: '白色浑浊里透出浅红色', rx: 'Ag^+ + SCN^- = AgSCN↓', st: ['meth-volhard', 'def-titration-modes', 'thm-precipitate-conversion'], how: '样品里先加了准确过量的 AgNO₃，现在滴的是剩下的 Ag⁺。',
      why: (r, P) => ['滴定管里的 $\\ch{SCN^-}$ 滴的是剩下的 $\\ch{Ag^+}$，氯的量等于加进去的银减去剩下的银。', P.oil ? '加了硝基苯，氯化银被油膜包住，碰不到 $\\ch{SCN^-}$，终点就停在计量点上。' : `$\\ch{AgCl}$ 比 $\\ch{AgSCN}$ 溶解度大，$\\ch{AgCl + SCN^-}\\rightleftharpoons\\ch{AgSCN + Cl^-}$ 的常数是 172。过量的 $\\ch{SCN^-}$ 会去换氯化银，刚出现的红色又慢慢褪掉，只好接着滴。这里多耗 ${(r.err[0] * 100).toFixed(1)}%，算出来的氯偏低。`, '滤掉氯化银，或者加硝基苯把它包起来，都是不让两者见面。'] }
  };
  const edtaWhy = (r, P) => {
    const k = KIND[P.id], m = k.M, lgK = k.ms(P)[0].lgK, aY = T.lgAlphaY(P.pH), aM = T.lgAlphaM({ id: m }, P.pH), K = lgK - aY - aM, c = P.s * P.V0 / (P.V0 + r.last), need = K + Math.log10(c);
    return [`突跃下端由浓度定：差 0.1% 时剩下的金属是 $${big(c * .001)}\\unit{mol\\cdot L^{-1}}$，$\\mathrm{pM}'=${f2(3 - Math.log10(c))}$。上端由条件稳定常数定，$\\lg K'-3$。${off(3 - Math.log10(c), r.sp[0].lo, '配合物自己还解离出一点金属')}${narrow(r.sp[0])}`, `pH ${P.pH} 时 $\\lg K'=${lgK}-${f2(aY)}${aM > .01 ? `-${f2(aM)}` : ''}=${f2(K)}$${aM > .01 ? '，后一项是氨和锌配位扣掉的' : ''}。$\\lg(c_{\\mathrm{sp}}K')=${f2(need)}$，${need >= 6 ? '过了 6，能准确滴定。' : '不到 6，突跃没有长出来，滴不准。'}`, 'pH 越低，$\\ch{Y^{4-}}$ 被 $\\ch{H^+}$ 占得越多，上端往下掉。每种金属都有一个最低的 pH。'];
  };
  ['edta-ca', 'edta-mg', 'edta-zn'].forEach(id => { TXT[id].why = edtaWhy; });
  const title = id => { const k = KIND[id]; return id === 'hcl-na2co3' ? `${App.f('HCl')} 滴混合碱` : id === 'edta-hard' ? 'EDTA 测水的硬度' : id === 'scn-cl' ? `${App.f('NH_4SCN')} 返滴 ${App.f('Cl^-')}` : `${App.f(k.T)} 滴 ${App.f(k.S)}`; };
  const plain = id => App.plain(KIND[id].T) + (id === 'hcl-na2co3' ? ' 滴混合碱' : id === 'edta-hard' ? ' 测水的硬度' : (id === 'scn-cl' ? ' 返滴 ' : ' 滴 ') + App.plain(KIND[id].S));
  const tail = { 'agno3-cl': '莫尔法', 'scn-ag': '佛尔哈德法，直接滴定', 'scn-cl': '佛尔哈德法，返滴定', 'hcl-na2co3': '双指示剂法', 'na2s2o3-i2': '碘量法' };
  // 可以换的条件：[参数, 名字, [[值, 说法]…]]
  function conds(id) {
    const k = KIND[id], o = []; if (k.pHs) o.push(['pH', id === 'agno3-cl' ? '溶液的 pH' : '缓冲溶液的 pH', k.pHs.map(v => [v, String(v)])]);
    if (id === 'agno3-cl') o.push(['cr', '铬酸钾用量（终点时的浓度）', [[.0005, '0.0005'], [.005, '0.005'], [.05, '0.05']]]); if (id === 'k2cr2o7-fe') o.push(['acid', '磷酸', [[0, '不加'], [1, '加']]]);
    if (id === 'kmno4-c2o4') o.push(['temp', '锥形瓶加热', [[25, '不加热'], [80, '75～85 ℃'], [95, '煮沸']]]); if (id === 'scn-cl') o.push(['oil', '硝基苯', [[0, '不加'], [1, '加']]]); if (id === 'hcl-na2co3') o.push(['mix', '样品是什么', [['c', '碳酸钠'], ['a', '加了 NaOH'], ['b', '加了 NaHCO₃']]]); return o;
  }
  const condTxt = (id, P) => conds(id).filter(c => c[0] !== 'mix' && c[0] !== 'cr').map(([k, , v]) => ({ pH: `pH ${P.pH}`, acid: P.acid ? '加磷酸' : '不加磷酸', temp: P.temp === 25 ? '不加热' : P.temp === 80 ? '80 ℃' : '煮沸', oil: P.oil ? '加硝基苯' : '不加硝基苯' }[k])).join('，');

  /* ---------- 存档 ----------
     hx-titr = {cur:{id, mode}, free:{id, P, V, guess, …}, ex:{进行中的考核}, log:[考核记录], did:{种类:练过几次}, paper:1} */
  let db; const recall = () => { db = LS.get(KEY, null); if (!db || typeof db !== 'object' || Array.isArray(db)) db = {}; if (!db.did || typeof db.did !== 'object') db.did = {}; if (!Array.isArray(db.log)) db.log = []; }; recall();
  const save = () => LS.set(KEY, db);

  const still = () => { const s = Ink.still; return s && typeof s === 'object' ? s.matches : !!s; };   // 系统要求少动画

  let root, el = {}, C = null, st = null, lay = null, raf = 0, slow = 0, lastT = 0, on = false, geo = null, thy = null, rep = null, sideKey = '';
  const isEx = () => db.cur.mode === 'test';
  const YL = (P = st.P) => st.id === 'edta-hard' ? (P.pH >= 12 ? 'pCa' : 'pMg') : KIND[st.id].yl;
  const kind = () => KIND[st.id], pay = () => Object.assign({ id: st.id }, st.P);

  /* 一瓶样品：id 种类，P 条件，V 放出的体积，v0 初读数，guess 猜的突跃，paper 曲线摊开没有，marks 标注，acts {starch, mo：在哪个体积加的}，
     pool、got、lost 高锰酸钾法里没反应、已反应、自己分解的毫摩尔数，gone 分解掉的草酸（比例），trap 被淀粉裹住的碘，lag 还没转化完的体积 */
  function fresh(id, P, o) { return Object.assign({ id, P, V: 0, v0: 0, guess: null, paper: 1, marks: 0, acts: {}, pool: 0, got: 0, lost: 0, gone: 0, trap: 0, lag: 0, stop: null }, o); }
  function valid(s) { try { if (!s || !KIND[s.id] || !s.P || !IND[s.P.ind] || !(s.V >= 0 && s.V <= MAX) || !(s.P.c > 0) || !(s.P.V0 > 0)) return false; return isFinite(T.value(s.id, s.P, Math.max(.01, s.V))); } catch (e) { return false; } }

  /* ---------- 此刻瓶里的样子 ---------- */
  const need = () => .4 * st.P.s * st.P.V0 * (1 - st.gone);                                     // 高锰酸钾法：草酸要用掉的毫摩尔数
  const skew = () => st.id === 'kmno4-c2o4' ? (st.lost - .4 * st.P.s * st.P.V0 * st.gone) / st.P.c : 0;   // 计量点被挪动了多少毫升
  function dyn(dV = 0) {
    const Vt = T.vol(st.id, st.P, st.V), d = { mo: st.acts.mo != null, starch: st.acts.starch != null, i2: st.trap / Vt }; if (st.id === 'scn-cl' && !st.P.oil) d.free = 1;
    if (st.id === 'kmno4-c2o4') d.mno4 = Math.max(0, st.pool + dV * st.P.c) / Vt; return d;
  }
  function tint(dV = 0) {                                                                        // 颜色：dV 是局部多出来的滴定剂
    if (!C) return { rgb: [255, 255, 255], a: 0 }; const V = clamp(st.V - air() - st.lag + dV, 0, 60), q = T.look(st.id, st.P, V, dyn(dV)), c = T.color(C, q.b); let rgb = c.rgb, a = c.a;
    if (q.turb > .02) { const w = [246, 245, 240], t = q.turb * .75; rgb = Glass.mix(w, rgb, a * (1 - t * .35)); a = Math.max(a, t); }
    if (q.brick > 4e-6) { const t = clamp(Math.pow(q.brick / 1.6e-4, .5)); rgb = Glass.mix(rgb, [172, 70, 40], t * .92); a = Math.max(a, t); } if (q.brown > 2e-5) { const t = clamp(q.brown / 6e-4); rgb = Glass.mix(rgb, [74, 52, 38], t); a = Math.max(a, t); }
    return { rgb, a };
  }

  /* ---------- 放液 ---------- */
  let flow = 0, held = 0, drops = [], blobs = [], since = 0, spin = 0;
  const left = () => MAX - st.v0 - st.V;
  function pour(dv, how) {
    dv = Math.min(dv, left()); if (dv <= 1e-6) { stopFlow(); say('滴定管放空了，这一份作废，换一瓶重来。', 1); return false; }
    if (st.V === 0) start(); st.V = +(st.V + dv).toFixed(4); if (st.id === 'kmno4-c2o4') { if (how !== 'drop' || still()) st.pool += dv * st.P.c; if (st.P.temp > 90 && st.gone < .03) st.gone += .0011 * dv; } if (st.stop) { st.stop = null; buttons(); out(); }
    if (st.id === 'scn-cl' && !st.P.oil) { const s = T.state(st.id, st.P, st.V); st.want = Math.max(0, s.cl * s.Vt - T.KSP.Cl) / st.P.c; }
    if (st.trap) { const q = T.state(st.id, st.P, st.V); st.calm = q.i2 < 2e-4; }
    if (still()) { blobs = []; } else if (how === 'drop') { drops.push({ y: 0, v: 0, dv }); if (drops.length > 6) land(drops.shift()); } else if ((since += 1) % 7 === 0) splash(DROP);
    return true;
  }
  const air = () => drops.reduce((s, d) => s + d.dv, 0), land = d => { if (st.id === 'kmno4-c2o4') st.pool += d.dv * st.P.c; }, landAll = () => { drops.forEach(land); drops = []; };   // 还在半空的不算进瓶里
  function splash(dv) { // 一滴落进去，局部过量，散开前是另一个颜色
    const r = T.eq(st.id, st.P), vs = r.find(v => v > st.V - .02), near = vs == null ? 1 : Math.exp(-(vs - st.V) / .8), c = tint(st.id === 'kmno4-c2o4' ? 0 : dv * 22); let col = c;
    if (st.id === 'kmno4-c2o4' && C) col = T.color(C, [['MnO4', 2e-4]]); const life = .55 + 1.7 * near; blobs.push({ x: (Math.random() - .5) * .3, t: 0, life, r: dv > .03 ? 1 : .75, col }); if (blobs.length > 9) blobs.shift(); spin = 1;
  }
  function start() { if (isEx()) return; db.did[st.id] = (db.did[st.id] || 0) + 1; }
  function stopFlow() { if (!flow) return; flow = 0; st.V = +(Math.round(st.V * 200) / 200).toFixed(3); el.cock.classList.remove('on'); settle(); }
  function settle() { save(); buttons(); say(); numbers(true); if (rep) out(true); }

  /* 会自己动的化学：高锰酸根慢慢褪、淀粉慢慢放碘、氯化银慢慢转化。返回还在不在动 */
  function react(dt) {
    let live = false;
    if (st.id === 'kmno4-c2o4' && st.pool > 0) {
      const Vt = T.vol(st.id, st.P, st.V), rest = need() - st.got, mn = st.got / Vt, k = (st.P.temp > 60 ? 6 : .3) * (.045 + mn / (mn + 3e-4)), dr = Math.min(Math.max(0, rest), st.pool * (1 - Math.exp(-k * dt)));
      if (dr > 0) { st.got += dr; st.pool -= dr; } if (st.P.temp > 60 && st.pool / Vt > 1.5e-4) { const x = st.pool * .012 * dt; st.pool -= x; st.lost += x; live = true; } if (st.pool / Vt < 1e-6) { st.got += st.pool; st.pool = 0; } else if (rest > 1e-9) live = true;
    }
    if (st.trap && st.calm) { st.trap *= Math.exp(-dt / 6); if (st.trap < 2e-5) st.trap = 0; live = true; }
    if (st.id === 'scn-cl' && !st.P.oil && st.want != null) { const d = st.want - st.lag; if (Math.abs(d) > 5e-4) { st.lag += d * (1 - Math.exp(-dt / 3.2)); live = true; } else st.lag = st.want; }
    return live;
  }
  function wake() { if (on && !raf && !slow) { lastT = 0; raf = requestAnimationFrame(tick); } }
  function tick(t) {
    raf = 0; if (!on) return; const dt = lastT ? Math.min(.1, (t - lastT) / 1000) : .016; lastT = t;
    if (flow) { held += dt; const rate = Math.min(3.4, .3 + 1.25 * Math.pow(held, 1.5)); pour(rate * dt, 'flow'); }
    let fell = false; drops = drops.filter(d => { d.v += 900 * dt; d.y += d.v * dt; if (d.y >= geo.fall) { land(d); splash(d.dv); fell = true; return false; } return true; });
    if (fell) say(); blobs = blobs.filter(b => (b.t += dt) < b.life); spin = flow || blobs.length ? 1 : spin * .9; const live = react(dt); frame();
    if (flow || drops.length || blobs.length) raf = requestAnimationFrame(tick); else if (live) slow = setTimeout(() => { slow = 0; if (on) raf = requestAnimationFrame(tick); }, 70); else { spin = 0; frame(); save(); say(); }
  }

  /* ---------- 画：不动的 ---------- */
  function layout() {
    const box = el.stage, W = box.clientWidth, land = isLand(), wide = W >= 560 && !land, low = isLow(), two = low && $('.box-b', el.acts), rest = (isNarrow() ? low && !two ? 270 : 322 : 308) + (isEx() && isNarrow() ? 90 : 0), foot = parseFloat(getComputedStyle(document.body).paddingBottom), H = Math.round(land ? clamp(innerHeight - foot - 4, 236, 420) : clamp(innerHeight - foot - rest, two ? 270 : 316, wide ? 600 : 540)); box.style.height = H + 'px';
    const L = wide ? Math.min(330, W * .42) : Math.min(178, W * .455), bw = wide ? 92 : 68, cx = L * .55, bh = Math.round(H * .63), by = 6, base = H - 26, fy = by + bh - 12, fh = base - fy + 3, fw = Math.min(L * .74, fh * .95);
    const R = wide ? 66 : 46, rx = L + (wide ? 18 : 4), gx = rx + 32, gy = R * 2 + (wide ? 66 : land ? 48 : 58), u = bw / 100, bH = bh / u, cock = bH - Math.min(bH * .2, 120), y0 = by + 25 * u, y1 = by + (cock - 40) * u;
    const big = isEx() && !st.paper, bx0 = rx + (wide ? 30 : 6), bR = Math.min((W - bx0 - 10) / 2, (H - 78) / 2, 150), RR = big ? bR : R, LX = big ? bx0 + (W - bx0 - 10) / 2 : rx + R + 2, LY = big ? 66 + bR : R + 8;
    lay = { W, H, big, wide, L, bw, cx, bh, by, bx: cx - bw / 2, fw, fh, fx: cx - fw / 2, fy, base, R: RR, lx: LX, ly: LY, rx, gx, gy, gw: W - gx - (wide ? 26 : 14), gh: H - gy - 42, y0, y1, tube: 20 * u, tip: by + bh, yb: by + (cock - 2) * u, yt: y0 };
    Object.assign(el.liq.style, { left: lay.fx - 8 + 'px', top: fy - 6 + 'px' }); Object.assign(el.tube.style, { left: lay.bx + 'px', top: by + 'px' });
    Object.assign(el.zoom.style, { left: LX - RR + 'px', top: LY - RR + 'px', width: RR * 2 + 'px', height: RR * 2 + 'px' }); Object.assign(el.num.style, big ? { left: bx0 + 4 + 'px', top: '4px', width: W - bx0 - 78 + 'px', height: '48px' } : { left: LX + R + 8 + 'px', top: LY - R + 'px', width: W - LX - R - 10 + 'px', height: R * 2 + 'px' });
    Object.assign(el.fold.style, { left: rx + 'px', top: gy - 8 + 'px', width: W - rx - 8 + 'px', height: lay.gh + 46 + 'px' }); el.pbtn.style.top = (big ? 4 : gy - (land ? 46 : 48)) + 'px'; el.pbtn.style.right = '4px';
  }
  const isNarrow = () => innerWidth < 1000, isLand = () => isNarrow() && innerWidth >= 560 && innerHeight <= 480, isLow = () => isNarrow() && innerHeight <= 700;   // 矮屏：读数和半滴、一滴并一排，和 titr.css 里的条件一致。isLand：手机横过来，左边滴定管，右边按钮
  function drawStatic() {
    const { W, H, cx, bw, bh, by, bx, fw, fh, fx, fy, L, y0, y1, tube } = lay, dark = Ink.dark, g = Ink.fit(el.lines, W, H);
    const gap = (y1 - y0) / 5, arm = (L - 6) * .02, hy = gap > 16 + 2 * arm ? y0 + gap / 2 + 2 : by + 5 * bw / 100 + arm + 2;   // 夹子夹在 0 和 10 之间，挤不下就夹在 0 上面，别压住刻度的数字
    Glass.stand(g, 5, 2, L - 6, H - 8, { dark, rod: .07, arm: cx - 5 - (L - 6) * .07, hold: (hy - 2) / (H - 8), grip: tube });
    Glass.burette(g, bx, by, bw, bh, { dark, parts: 'line', seed: 3 }); Glass.claw(g, cx, hy, tube, { dark });
    g.fillStyle = Ink.css(Ink.C.ink); g.font = `400 13px ${getComputedStyle(document.documentElement).getPropertyValue('--kai')}`; g.textAlign = 'right'; g.textBaseline = 'middle'; for (let v = 0; v <= 50; v += 10) g.fillText(String(v), cx - tube - 5, lerp(y0, y1, v / 50) + 2);
    Glass.flask(g, fx, fy, fw, fh, { dark, parts: 'line', seed: 5, marks: false });
  }
  // 坐标纸：格子、轴；标注摊开时画突跃带、计量点和后面还没滴到的曲线
  const xTop = () => Math.min(50, Math.ceil((Math.max(rep.last * 1.42, rep.last + 4)) / 5) * 5);
  function curve(P, top) { const v = [], e = T.eq(st.id, P), dense = [...e, ...(rep && P === st.P ? rep.ep.filter(x => isFinite(x) && x > 0) : [])]; for (let x = 0; x <= top + 1e-9; x += top / 130) v.push(x || .01); dense.forEach(c => { for (const d of [2, 1, .5, .25, .12, .06, .03, .012, .004]) v.push(c - d, c + d); v.push(c); }); return v.filter(x => x > 0 && x <= top).sort((a, b) => a - b).map(x => [x, T.value(st.id, P, x)]); }
  const yTicks = (k, h) => (k.yr[1] - k.yr[0]) / k.ys > h / 17 ? k.ys * 2 : k.ys;
  function grid(g, o) {
    const C = Ink.C; g.fillStyle = Ink.css(C.rule, Ink.dark ? .5 : .75); const nx = Math.round(o.w / 15), ny = Math.round(o.h / 15); for (let i = 1; i <= nx; i++) g.fillRect(o.x + o.w * i / nx, o.y, .7, o.h); for (let i = 0; i < ny; i++) g.fillRect(o.x, o.y + o.h * i / ny, o.w, .7);
    return Ink.axes(g, o);
  }
  // 突跃带、计量点（大小两张图都用）
  function marks(g, ax, o, r, k) {
    const C = Ink.C, one = r.sp.length === 1; g.font = `700 13px ${getComputedStyle(document.documentElement).getPropertyValue('--kai')}`; g.textBaseline = 'middle';
    r.sp.forEach((s, i) => {
      const a = ax.y(clamp(Math.max(s.lo, s.hi), k.yr[0], k.yr[1])), b = ax.y(clamp(Math.min(s.lo, s.hi), k.yr[0], k.yr[1])), x = ax.x(s.V), w = one ? o.w : o.w * .3, x0 = one ? o.x : clamp(x - w / 2, o.x, o.x + o.w - w);
      g.save(); g.beginPath(); g.rect(x0, a, w, Math.max(1, b - a)); g.clip(); g.fillStyle = Ink.css(C.ink2, .5); for (let q = x0 - (b - a); q < x0 + w; q += 7) Glass.pen(g, Glass.path().M(q, b).L(q + (b - a), a), { w: .7, tip: [0, 0], wob: .1, seed: 5 }); g.restore();
      Ink.line(g, o.x + o.w + 20, o.y + o.h + 20, g => { for (const y of [a, b]) Ink.pen(g, Glass.path().M(x0, y).L(x0 + w, y), { w: 1, tip: [0, 0], seed: 4 }); });
      const put = (t, X, Y, al) => { g.textAlign = al; const m = g.measureText(t).width; g.fillStyle = Ink.css(C.paper); g.fillRect(al === 'left' ? X - 2 : X - m - 2, Y - 8, m + 4, 16); g.fillStyle = Ink.css(C.ink); g.fillText(t, X, Y); };
      const hi = f2(Math.max(s.lo, s.hi)).replace('-', '−'), lo = f2(Math.min(s.lo, s.hi)).replace('-', '−'), up = s.lo < s.hi, xl = x0 + 3, xr = x0 + w - 3;      // 计量点前那一端的数写在右边，让开左边的曲线
      if (one || b - a > 14) { put(hi, up ? xl : xr, a - 9, up ? 'left' : 'right'); put(lo, up ? xr : xl, b + 9, up ? 'right' : 'left'); }
      const y = ax.y(s.y), q = o.x + o.w - x < 60 ? -1 : 1; put(f2(s.y).replace('-', '−'), x + q * 20, y, q > 0 ? 'left' : 'right'); Ink.lead(g, x + q * 17, y, x, y);
    });
  }
  function drawPaper() {
    const k = kind(), g = Ink.fit(el.paper, lay.W, lay.H), top = xTop(), o = { x: lay.gx, y: lay.gy, w: lay.gw, h: lay.gh, xr: [0, top], yr: k.yr, xs: top > 32 ? 10 : 5, ys: yTicks(k, lay.gh), xl: 'V / mL', yl: YL().replace(/^E /, App.set.phi ? 'φ ' : 'E '), fmty: v => String(+v.toFixed(1)).replace('-', '−') };
    if (o.y < 1) return; geo.plot = o; geo.ax = null; thy = curve(st.P, top);
    if (!st.paper) { g.clearRect(0, 0, lay.W, lay.H); live(); return; }
    const ax = geo.ax = grid(g, o);
    if (st.marks) { marks(g, ax, o, rep, k); Ink.curve(g, thy.map(p => [ax.x(p[0]), ax.y(clamp(p[1], k.yr[0], k.yr[1]))]), { w: 1.2, dash: 1, color: Ink.C.ink2 }); }
    live();
  }

  /* ---------- 画：会动的 ---------- */
  function live() {                                                                              // 已经滴出来的那段曲线
    const g = Ink.fit(el.curve, lay.W, lay.H), ax = geo.ax; if (!ax || !st.paper) return; const k = kind(), sk = skew(), cl = v => clamp(v, k.yr[0], k.yr[1]), p = [];
    for (const [x, y] of thy) { if (x > st.V) break; p.push([ax.x(x), ax.y(cl(sk ? T.value(st.id, st.P, Math.max(.01, x - sk)) : y))]); } const now = T.value(st.id, st.P, Math.max(.01, st.V - sk)), X = ax.x(Math.min(st.V, k ? geo.plot.xr[1] : 0)), Y = ax.y(cl(now)); p.push([X, Y]);
    if (st.guess != null) { const x = ax.x(st.guess), o = geo.plot; g.fillStyle = Ink.css(Ink.C.red); for (let y = o.y; y < o.y + o.h; y += 9) Glass.pen(g, Glass.path().M(x, y).L(x, y + 5), { w: 1.4, tip: [0, 0], seed: y }); g.font = `700 13px ${getComputedStyle(document.documentElement).getPropertyValue('--kai')}`; g.textBaseline = 'top'; g.textAlign = x > o.x + o.w - 50 ? 'right' : 'left'; g.fillText(`猜 ${st.guess.toFixed(1)}`, x + (x > o.x + o.w - 50 ? -5 : 5), o.y + 2); }
    if (st.V > 0 && p.length > 1) Ink.curve(g, p, { w: 2.6, live: 1 }); g.fillStyle = Ink.css(Ink.C.ink); g.beginPath(); g.arc(X, Y, 3.6, 0, 7); g.fill();
  }
  function drawFlask() {
    const { fw, fh, fx, fy } = lay, g = Ink.fit(el.liq, fw + 16, fh + 12), c = tint(), Vt = T.vol(st.id, st.P, st.V), lv = clamp(.17 + Math.min(150, Vt) * .0042, .2, .72), dark = Ink.dark; geo.lv = lv;
    const S = Glass.flask(g, 8, 6, fw, fh, { dark, parts: 'liquid', solo: 1, seed: 5, liquid: { rgb: c.rgb, a: c.a, level: lv }, noDash: c.a > .5, wave: spin > .05 ? { a: 1.5 * spin, p: performance.now() / 90 } : null,
      inside: blobs.length ? (g, o) => { const s = lay.fw / 124; blobs.forEach(b => { const q = b.t / b.life, t = Glass.tones({ rgb: b.col.rgb, a: Math.max(.02, b.col.a) }, { dark }), a = (1 - q) * (1 - q) * .62 * (t.clear ? .9 : t.alpha), R = (9 + 34 * Math.sqrt(q)) * s * b.r, X = o.V.cx + b.x * o.half(o.y0) + Math.sin(b.t * 7) * 5 * s * q, Y = o.y0 + (4 + 26 * q) * s; g.fillStyle = Ink.css(t.clear ? Glass.THEME[dark ? 'dark' : 'light'].paper : t.base, a); for (const [dx, dy, r] of [[0, 0, .92], [-.5, .3, .62], [.62, .16, .54], [-.86, -.06, .36], [.3, .46, .44], [.98, -.12, .26]]) { const w = b.t * 1.6 + dx * 4, e = .55 + .45 * q; g.beginPath(); g.ellipse(X + (dx * e + Math.sin(w) * .1) * R * 1.15, Y + (dy * e + Math.cos(w) * .07) * R, R * r, R * r * .62, dx * .5, 0, 7); g.fill(); } }); } : null });
    geo.surf = fy - 6 + S.V.by - (S.V.by - S.V.top) * lv; geo.fall = Math.max(8, geo.surf - lay.tip);
  }
  const level = () => lerp(lay.y0, lay.y1, (st.v0 + st.V) / 50);
  let lastLv = -1;
  function drawBurette(force) {
    const y = level(); if (!force && Math.abs(y - lastLv) < .25) return; lastLv = y; const { bx, by, bw, bh } = lay, g = Ink.fit(el.tube, bw, bh), q = T.TITR[st.id], c = q && C ? T.color(C, [q], 1.2) : { rgb: [255, 255, 255], a: 0 };
    Glass.burette(g, 0, 0, bw, bh, { dark: Ink.dark, parts: 'liquid', solo: 1, noDash: 1, liquid: { rgb: c.rgb, a: c.a, level: (lay.yb - y) / (lay.yb - lay.yt) } });
  }
  // 放大的弯月面。r 半径；每一小格 0.1 mL
  function lens(g, cx, cy, r) {
    const K = Ink.C, dark = kind().dark, now = st.v0 + st.V, S = r / (r > 70 ? .36 : .5), q = T.TITR[st.id], c = q && C ? T.color(C, [q], 1.2) : null, w = r * .6, dip = r * .13, y0 = cy + (dark ? 0 : -dip), P = Glass.path, mx = cx - r * .3, x0 = mx - w * .72, x1 = mx + w * .72;
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = Ink.css(K.paper); g.fill(); g.clip();
    const men = P().M(x0, y0).C(x0 + w * .16, y0 + dip * .86, mx - w * .34, y0 + dip, mx, y0 + dip).C(mx + w * .34, y0 + dip, x1 - w * .16, y0 + dip * .86, x1, y0); const body = men.p.concat([[x1, cy + r], [x0, cy + r]]);
    const tone = c && c.a > .05 ? Glass.tones(c, { dark: Ink.dark }) : null; g.fillStyle = tone ? Ink.css(tone.base, tone.alpha) : Ink.css(K.ink, .07); Glass.area(g, body); g.fill();
    g.fillStyle = Ink.css(K.ink); const pen = (p, o) => Glass.pen(g, p, Object.assign({ wob: .12, tip: [0, 0] }, o)), a = Math.floor((now - .5) * 10), over = tone && !Ink.dark ? K.paper : K.ink; const fs = clamp(r * .18, 13, 22); g.font = `700 ${fs}px ${getComputedStyle(document.documentElement).getPropertyValue('--kai')}`; g.textBaseline = 'middle'; g.textAlign = 'right';
    for (let i = a; i <= a + 11; i++) { const y = cy + (i / 10 - now) * S; if (i < 0 || i > 500 || Math.abs(y - cy) > r) continue; const five = i % 5 === 0, L = five ? w * .8 : w * .46, dn = y > y0 + dip; g.fillStyle = Ink.css(dn ? over : K.ink); pen(P().M(x1 - L, y).L(x1 - 1, y), { w: five ? 1.5 : 1, seed: 7 }); if (five) { const t = i % 10 ? (i / 10).toFixed(1) : String(i / 10); if (Math.hypot(Math.abs(y - cy) + fs * .36, x1 + 4 + g.measureText(t).width - cx) < r - 1) { g.textAlign = 'left'; g.fillStyle = Ink.css(K.ink); g.fillText(t, x1 + 4, y); } } }
    g.fillStyle = Ink.css(K.ink); pen(men, { w: r > 80 ? 2.6 : 2.1, press: [.7, 1, 1.3, 1, .7], seed: 3 }); for (const [x, m] of [[x0, 1], [x1, 1.3]]) pen(P().M(x, cy - r).L(x, cy + r), { w: 1.4 * m, seed: 4 }); g.restore();
    Ink.pen(g, P().E(cx, cy, r, r, -1.2, 5.2), { w: 2.2, press: [.8, 1.2, 1.3, .9, .8], tip: [1, 1], seed: 9 });
  }
  function drawMove() {
    const g = Ink.fit(el.move, lay.W, lay.H), y = level(), K = Ink.C; lens(g, lay.lx, lay.ly, lay.R);
    g.fillStyle = Ink.css(K.ink2); Glass.pen(g, Glass.path().M(lay.cx + lay.tube + 2, y).L(lay.lx - lay.R * .98, lay.ly + clamp((y - lay.ly) * .25, -14, 14)), { w: .9, tip: [0, 0], seed: 6 });
    const t = T.TITR[st.id], c = t && C ? T.color(C, [t], 1) : null, col = c && c.a > .05 ? Glass.tones(c, { dark: Ink.dark }).base : null; const drop = (yy, s) => { const p = Glass.path().M(lay.cx, yy - 5.4 * s).C(lay.cx + 1.2 * s, yy - 2, lay.cx + 3 * s, yy - .4, lay.cx + 3 * s, yy + 1.4 * s).C(lay.cx + 3 * s, yy + 4.4 * s, lay.cx - 3 * s, yy + 4.4 * s, lay.cx - 3 * s, yy + 1.4 * s).C(lay.cx - 3 * s, yy - .4, lay.cx - 1.2 * s, yy - 2, lay.cx, yy - 5.4 * s); g.fillStyle = Ink.css(col || K.paper); Glass.area(g, p); g.fill(); g.fillStyle = Ink.css(K.ink); Glass.pen(g, p, { w: 1.1, tip: [0, 0], wob: 0, seed: 2 }); };
    drops.forEach(d => drop(lay.tip + 4 + d.y, d.dv > .03 ? 1 : .75)); if (flow) { g.fillStyle = Ink.css(col || K.ink); const w = held > .5 ? 2 : 1.2; if (held > .5) Glass.pen(g, Glass.path().M(lay.cx, lay.tip + 1).L(lay.cx, geo.surf), { w, tip: [0, 1], seed: Math.floor(held * 20) % 9, wob: .4 }); else drop(lay.tip + 4 + (held * 3 % 1) * geo.fall, 1); }
    g.save(); g.translate(lay.cx, by0()); g.rotate(flow ? 0 : Math.PI / 2); g.fillStyle = Ink.css(K.paper); g.beginPath(); g.arc(0, 0, 4.6, 0, 7); g.fill(); g.fillStyle = Ink.css(K.ink); g.fillRect(-1.2, -4.6, 2.4, 9.2); g.restore();   // 旋塞孔：竖着是通的
  }
  const by0 = () => lay.yb + 2 * lay.bw / 100;
  let nth = 0, drawnV = -1;
  function frame() { drawFlask(); drawBurette(); drawMove(); if (flow && nth % 12 === 11) say(); if (flow ? ++nth % 3 === 0 : drawnV !== st.V || st.pool) { drawnV = flow ? -1 : st.V; live(); } numbers(); }   // 放液时曲线隔两帧画一次，体积没变就不画
  function all() { if (!on || !st) return; drawnV = -1; layout(); geo = {}; lastLv = -1; drawFlask(); drawBurette(true); drawStatic(); drawPaper(); drawMove(); numbers(true); if (big$) drawBig(); }

  /* ---------- 字 ---------- */
  let sayT = 0;
  function numbers(full) {
    const now = st.v0 + st.V; if (isEx()) { if (full) el.num.innerHTML = `<p>自己读到 0.01</p><p class="dim">${kind().dark ? '深色，读上沿' : '读弯月面最低处'}</p>`; return; }
    if (!full && el.num.firstChild && el.num.firstChild.tagName === 'B') { el.num.firstChild.firstChild.data = f2(now); return; }
    el.num.innerHTML = `<b>${f2(now)}<i> mL</i></b><span class="dim">${kind().dark ? '深色，读上沿' : '读弯月面最低处'}</span>`;
  }
  const names = () => { const I = IND[st.P.ind], k = kind(), up = k.dir > 0 || k.dir == null; return { to: up ? I.toUp : I.toDown }; };
  // 这一刻看上去是什么颜色。mid：金属指示剂还有一部分和金属结合着
  function seen(V) {
    const k = kind(), P = st.P, i = k.mix ? 'MO' : P.ind, I = IND[i], up = k.dir > 0 || k.dir == null, want = up ? I.toUp : I.toDown; if (V <= 0) return { c: want, want };
    if (k.g === '配位') { let m = 0, t = 0; T.look(st.id, P, V).b.forEach(([n, c]) => { t += c; if (/^(Mg|Ca|Zn)EBT$|M$/.test(n)) m += c; }); return { c: want, want, mid: m / t > .15 }; }
    if (k.g !== '酸碱' || !I.A) return { c: want, want }; const f = 1 / (1 + Math.pow(10, I.pk - T.value(st.id, P, V)));
    const c = i === 'BTB' ? f > .6 ? '蓝色' : f > .3 ? '绿色' : f > .1 ? '黄绿色' : '黄色' : i === 'BCG' ? f > .85 ? '蓝色' : f > .4 ? '蓝绿色' : f > .15 ? '黄绿色' : '黄色' : f > .82 ? '黄色' : f > .3 ? '橙色' : '红色'; return { c, want };
  }
  function ended(V) {
    const q = seen(V); if (st.P.ind === 'CR') return '出现砖红色，摇也不散，到终点了。'; if (q.mid) return (st.P.ind === 'XO' ? '紫红里透出黄' : '酒红里透出蓝') + '，正在变色，终点就在这里。';
    return q.c === q.want ? `变成${q.c}，到终点了。` : `直接变成${q.c}，${q.want}一闪就过去了。终点就在刚才那一滴里。`;
  }
  function say(t, keep) {
    if (t) { el.say.textContent = t; sayT = keep ? 1 : 0; return; } if (sayT) { sayT = 0; return; } if (isEx() && locked()) return; const V = st.V - air(), s = [];
    if (!st.V) s.push(isEx() ? '先把初读数记进下面的表，再放液。' : st.paper && st.guess == null && !st.marks ? '先在坐标纸上点一下，猜突跃在哪。' : '按得越久流得越快，快到了改成一滴一滴。');
    else if (isEx()) s.push('滴到终点就停，把终读数记进表里。');
    else {
      const e = rep.ep.map(v => v + skew()), i = kind().mix && st.acts.mo != null ? 1 : 0, v = e[i], d = v - V;
      if (rep.blind) s.push(rep.blind + '。'); else if (st.id === 'kmno4-c2o4' && st.pool > 0 && need() - st.got > 1e-6) s.push(st.P.temp < 60 ? '紫色迟迟不褪：没有加热，反应太慢。' : st.got / T.vol(st.id, st.P, V) < 2e-4 ? '头几滴褪得慢，等紫色褪了再加。' : '紫色在褪，跟上节奏。'); else if (!isFinite(v) && v > 0) s.push('这个指示剂滴到 50 mL 也不会变。');
      else if (v === 0) s.push(`一开始就是${names().to}，这个指示剂指不出终点。`); else if (d > 1 && d <= 3 && st.id === 'na2s2o3-i2' && st.acts.starch == null) s.push('黄色在变浅，放慢。到浅黄再加淀粉。'); else if (d > 2) s.push(st.id === 'na2s2o3-i2' && st.acts.starch != null && st.acts.early ? '淀粉加早了，碘被它裹住，到终点会拖着不褪。' : '离终点还远，可以按住放。'); else if (d > .25) s.push(st.id === 'na2s2o3-i2' && st.acts.starch == null ? '颜色浅了，可以加淀粉了。' : '落点的颜色一闪就散，快到了，改成一滴一滴。');
      else if (d > 0) s.push(st.id === 'na2s2o3-i2' && st.acts.starch == null ? '再不加淀粉就看不清终点了。' : '闪的颜色散得慢了，用半滴。'); else if (st.trap) s.push('蓝色还在，是淀粉里的碘没放完，等一等。'); else if (kind().mix && i === 0) s.push('第一终点。记下 V₁，加甲基橙接着滴。'); else if (d > -.09) s.push(ended(V)); else s.push(`过了终点 ${f2(-d)} mL，颜色回不去了。`);
    }
    el.say.textContent = s[0];
  }
  function heads() {
    $$('.tt-mode button', root).forEach(b => b.setAttribute('aria-checked', String(b.dataset.m === db.cur.mode))); el.kind.innerHTML = `<span class="fx">${title(st.id)}</span><canvas data-icon="down"></canvas>`;
    const t = condTxt(st.id, st.P); el.cond.innerHTML = `<span>${esc(IND[st.P.ind].n)}${t ? '，' + esc(t) : ''}</span><canvas data-icon="down"></canvas>`; Ink.icons(el.pick); Ink.icons(el.row2);
  }
  function buttons() {
    const ex = isEx(), acts = []; if (st.id === 'na2s2o3-i2' && st.acts.starch == null) acts.push(['starch', '加淀粉']); if (kind().mix && st.acts.mo == null) acts.push(['mo', '加甲基橙']);
    el.acts.innerHTML = acts.map(a => `<button class="box-b" type="button" data-act="${a[0]}">${a[1]}</button>`).join('') + (ex ? '' : `<button class="stamp" type="button" data-stop ${st.V ? '' : 'disabled'}>${st.stop ? '看结果' : '<span><span class="tt-long">停在这里，</span>读数</span>'}</button>`); el.acts.hidden = !el.acts.innerHTML;
    el.pbtn.innerHTML = `<button class="txt" type="button" data-fold>${st.paper ? '收起' : '看曲线'}</button>${!ex && st.paper ? `<button class="txt" type="button" data-marks>${st.marks ? '擦掉标注' : '标出突跃'}</button>` : ''}`; el.fold.hidden = !!st.paper || ex;
    if (!st.paper) el.fold.innerHTML = `<p>曲线收起来了。</p><p class="dim">先看颜色滴，滴完再对。</p>`;
  }

  /* ---------- 结果（练手） ---------- */
  function out(soft) {
    const o = el.out; if (isEx()) return exam(); if (!st.stop) { o.innerHTML = ''; o.hidden = true; return; } if (soft) return; o.hidden = false;
    const k = kind(), P = st.P, V = st.stop.V, sk = skew(), i = k.mix ? (st.acts.mo != null ? 1 : 0) : rep.at[0], sp = rep.sp[i].V, ep = rep.ep[k.mix ? i : 0] + sk, e = V / sp - 1, lim = k.tol || .001, bits = [];
    if (rep.blind) bits.push(rep.blind + '，这个终点是猜的。换一种指示剂。'); else if (!isFinite(ep) || rep.ep[k.mix ? i : 0] === 0) bits.push(rep.ep[0] === 0 ? '这种指示剂一开始就是终点的颜色，没有指示作用。' : '这种指示剂滴到 50 mL 也不变色。');
    else {
      const ie = (ep - sk - sp) / sp; if (V < ep - .03) bits.push(`颜色还没变完，再加 ${f2(ep - V)} mL 才到终点。`); else { bits.push(`指示剂在 ${f2(ep)} mL 变色，它自己带来 ${pc(ie)}。`); if (V - ep > .03) bits.push(`变色以后又多放了 ${f2(V - ep)} mL，带来 ${pc((V - ep) / sp)}。`); }
      if (Math.abs(ie) > lim * 1.05 && !sk) bits.push(`变色点不在突跃里，滴得再仔细也偏这么多。${st.id === 'k2cr2o7-fe' ? '加磷酸试试。' : st.id === 'scn-cl' ? '加硝基苯试试。' : k.pHs && k.inds.length < 2 ? '换个 pH 试试。' : '换个指示剂或条件再滴一次。'}`.replace(/^.*$/, t => st.id === 'edta-hard' ? '水样很稀，突跃短，变色点落在它外面一点。测硬度允许差这么多。' : k.mix ? '这一步的突跃本来就短，差 1% 左右是正常的。' : t));
    }
    if (k.back) bits.push(`滴的是剩下的银，体积${e >= 0 ? '多' : '少'}用了 ${f2(Math.abs(V - sp))} mL，氯的结果就${e >= 0 ? '低' : '高'} ${(Math.abs(P.c * (V - sp) / (P.s * P.V0)) * 100).toFixed(1)}%。`);
    if (sk > .005) bits.push(`开头滴快了，有 ${f2(st.lost / P.c)} mL 高锰酸钾自己分解掉，白耗了。`); if (sk < -.005) bits.push(`煮沸时草酸分解了一点，计量点提前了 ${f2(-sk)} mL。`); if (st.acts.early) bits.push('淀粉加早了，蓝色拖着不褪，容易滴过头。');
    if (st.guess != null) { const all = rep.sp.map(s => s.V), n = all.reduce((a, b) => Math.abs(b - st.guess) < Math.abs(a - st.guess) ? b : a), d = st.guess - n; bits.push(Math.abs(d) < .6 ? `你猜 ${st.guess.toFixed(1)} mL，猜中了。` : `你猜 ${st.guess.toFixed(1)} mL，${d < 0 ? '早' : '晚'}了 ${Math.abs(d).toFixed(1)} mL。`); }
    if (k.mix && i === 0 && V >= ep - .03) bits.push('这是第一终点，V₁ 记下来，加甲基橙接着滴第二段。'); if (k.mix && i === 1 && st.V1) {   // 两段都停在终点附近，谁大谁小才说明得了成分
      const d1 = st.V1 - rep.ep[0], two = `V₁ = ${f2(st.V1)} mL，V₂ = ${f2(V - st.V1)} mL，`;
      if (d1 < -.03) bits.push('甲基橙加早了，那时酚酞的红色还没褪，V₁ 不能用。换一瓶重来，等红色褪去再加。'); else if (V >= ep - .03) bits.push(d1 > .3 || V - ep > .3 ? two + `有一段滴过了头，比不出谁大谁小。` : two + `${Math.abs(V - 2 * st.V1) < .6 ? '差不多相等，只有碳酸钠' : V < 2 * st.V1 ? 'V₁ 大，混着 NaOH' : 'V₂ 大，混着 NaHCO₃'}。`);
    }
    o.innerHTML = `<h2>放出 ${f2(V)} mL，误差 <span class="${Math.abs(e) > lim * 1.05 ? 'red' : 'green'}">${pc(e)}</span></h2><p class="dim">${rep.sp.length > 1 ? `第${'一二'[i]}` : ''}计量点 ${f2(sp)} mL，${k.tol ? '分步滴定允许 ±1%' : '要求不超过 ±0.1%'}。</p><p>${bits.map(esc).join('')}</p><p class="row"><button class="box-b" type="button" data-new>换一瓶再滴</button><button class="txt" type="button" data-test>去考核</button></p>`;
  }
  function stopHere() { stopFlow(); landAll(); if (!st.V) return; st.stop = { V: st.V }; if (kind().mix && st.acts.mo == null) st.V1 = st.V; st.marks = 1; st.paper = 1; buttons(); drawPaper(); out(); say(); save(); el.out.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }); }

  /* ---------- 换一瓶、换种类、换条件 ---------- */
  function load(s) {
    if (st) landAll(); big$ = null; sideKey = ''; st = s; if (isEx()) db.ex.now = st; else db.free = st; blobs = []; drops = []; flow = 0; spin = 0; rep = T.report(st.id, st.P); if (st.want != null && st.id === 'scn-cl') st.lag = st.want; if (st.id === 'na2s2o3-i2') st.calm = st.V > 0 && T.state(st.id, st.P, st.V).i2 < 2e-4; sayT = 0; heads(); buttons(); all(); say(); out(); side(); save(); wake();
  }
  function again(P, why) { const o = { paper: st.paper, marks: 0 }; if (isEx()) return; load(fresh(st.id, P || st.P, o)); if (why) say(why, 1); }
  function pick(id) { db.cur.id = id; if (db.cur.mode === 'test') { const e = db.ex; if (e && e.id === id && !e.done) return load(e.now); newExam(id);
      if (e && e.id !== id && !e.done && (e.rows.length || e.now && e.now.V)) App.toast(`${plain(e.id)} 那份还没考完`, '回去接着考', () => { stopFlow(); db.ex = e; db.cur.mode = 'test'; sideKey = ''; st = null; App.go('titr-' + e.id); }); } else load(db.free && db.free.id === id && valid(db.free) ? db.free : fresh(id, T.params(id))); }
  function kinds() {
    const by = {}; Object.keys(KIND).forEach(id => (by[KIND[id].g] = by[KIND[id].g] || []).push(id));
    const s = App.sheet({ title: '换一种滴定', body: Object.keys(by).map(g => `<h3>${g}</h3><ul class="tt-list">${by[g].map(id => `<li><button type="button" data-k="${id}"${id === st.id ? ' aria-current="true"' : ''}><b class="fx">${title(id)}</b><span class="dim">${[tail[id], esc(TXT[id].see), db.did[id] ? `滴过 ${db.did[id]} 次` : ''].filter(Boolean).join('；')}</span></button></li>`).join('')}</ul>`).join('') });
    s.body.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { s.close(); go(b.dataset.k); } });
  }
  const go = id => { stopFlow(); App.go('titr-' + id); };
  function condition() {
    const k = kind(), P = st.P, seg = (n, t, v, cur) => `<h3>${t}</h3><div class="seg tt-seg" role="radiogroup" aria-label="${t}">${v.map(([x, l]) => `<button type="button" role="radio" data-n="${n}" data-v="${x}" aria-checked="${String(x) === String(cur)}">${l}</button>`).join('')}</div>`;
    const range = I => I.r ? `变色范围 pH ${I.r[0].toFixed(1)}～${I.r[1].toFixed(1)}，${I.a}到${I.b}` : I.E ? `${I.E} V 变色，${I.from}到${I.toUp}` : I.use ? `用在 ${I.use}，${I.from}到${I.toUp}` : I.toUp ? `终点${I.toUp}` : '一瓶滴两个终点';
    const s = App.sheet({ title: '指示剂和条件', body: `<ul class="tt-list" role="radiogroup" aria-label="指示剂">${k.inds.map(i => `<li><button type="button" role="radio" data-n="ind" data-v="${i}" aria-checked="${i === P.ind}"><b>${IND[i].n}</b><span class="dim">${range(IND[i])}</span></button></li>`).join('')}</ul>${conds(st.id).filter(c => !(isEx() && c[0] === 'mix')).map(([n, t, v]) => seg(n, t, v, P[n])).join('')}${TXT[st.id].how ? `<p>${esc(TXT[st.id].how)}</p>` : ''}<p class="dim">换了以后锥形瓶重取一份。</p>` });
    s.body.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (!b) return; const n = b.dataset.n, v = n === 'ind' || n === 'mix' ? b.dataset.v : +b.dataset.v; s.close(); if (P[n] === v) return; const Q = Object.assign({}, P, { [n]: v }); stopFlow(); if (isEx()) { if (st.V) db.ex.waste = (db.ex.waste || 0) + 1; db.ex.P = Q; load(fresh(st.id, Q, { v0: v00(), paper: 0 })); say('条件换了，锥形瓶重取了一份。', 1); } else again(Q, st.V ? '条件换了，锥形瓶重取了一份。' : ''); });
  }
  function act(a) {
    stopFlow(); st.acts[a] = st.V; if (a === 'starch') { const q = T.state(st.id, st.P, st.V), n = q.i2 * q.Vt; if (q.i2 > 1.8e-3) { st.trap = Math.min(.012, n * .08); st.acts.early = 1; } st.calm = q.i2 < 2e-4; } if (a === 'mo' && !isEx() && st.V1 == null) st.V1 = st.V;
    if (st.stop) st.stop = null; out(true); if (!isEx()) out(); buttons(); if (isLow()) all(); say(); save(); frame(); wake(); if (isEx()) exam();
  }
  function zoom() {
    const cv = document.createElement('canvas'), s = App.sheet({ title: '凑近看', body: cv }), W = Math.min(330, s.body.clientWidth - 40), g = Ink.fit(cv, W, W); cv.style.margin = '0 auto'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '放大的弯月面'); lens(g, W / 2, W / 2, W / 2 - 4);
    s.body.insertAdjacentHTML('beforeend', `<p>每一小格 0.1 mL，格子之间自己估一位。${kind().dark ? '溶液颜色深，看不清最低处，读液面的上沿。' : '视线和弯月面最低处一样高。'}${isEx() ? '' : `现在是 ${f2(st.v0 + st.V)} mL。`}</p>`);
  }

  /* ---------- 考核 ---------- */
  const v00 = () => Math.round(Math.random() * 60) / 100, rnd = (a, b) => a + Math.random() * (b - a), sig4 = v => +v.toPrecision(4);
  function newExam(id) {
    const k = KIND[id], c = sig4(k.c * rnd(.94, 1.09)), o = { c }; if (k.mix) { const t = Math.random() < .5 ? 'a' : 'b', x = sig4(rnd(.045, .056)), y = sig4(rnd(.016, .026)); o.mm = t === 'a' ? [x, y, 0] : [x, 0, y]; o.mix = t; } else if (k.hard) { o.mm = [sig4(rnd(.0016, .0019)), sig4(rnd(.0005, .0007))]; o.s = o.mm[0] + o.mm[1]; } else if (k.back) { o.cAg = sig4(rnd(.097, .104)); o.s = sig4(rnd(.02, .036)); } else o.s = sig4(k.s * rnd(1.03, 1.2) * c / k.c);
    const best = { 'edta-zn': {}, 'k2cr2o7-fe': {}, 'kmno4-c2o4': {} }[id]; const P = T.params(id, Object.assign(o, best)); if (P.cAg) P.VAg = 25;
    db.ex = { id, P, t: Date.now(), rows: [], waste: 0, draft: {}, now: null }; load(fresh(id, P, { v0: v00(), paper: 0 }));
  }
  const nR = id => KIND[id].mix ? 3 : 2, RN = id => KIND[id].mix ? ['初读数', '酚酞褪色', '橙色'] : ['初读数', '终读数'];
  // 这一份样品该问什么：[键, 名字（HTML）, 单位, 真值, 由体积算]
  function asks(ex) {
    const P = ex.P, id = ex.id, k = KIND[id], c = P.c; if (k.mix) return [['x', `c(${App.f('Na_2CO_3')})`, 'mol/L', P.mm[0], v => c * Math.min(v[0], v[1]) / P.V0], ['y', ex.done ? `c(${App.f(P.mix === 'a' ? 'NaOH' : 'NaHCO_3')})` : '另一种的浓度', 'mol/L', P.mm[1] || P.mm[2], v => c * Math.abs(v[0] - v[1]) / P.V0]];
    if (k.hard) return [['x', P.pH >= 12 ? '钙硬度' : '总硬度', 'mmol/L', (P.pH >= 12 ? P.mm[0] : P.mm[0] + P.mm[1]) * 1000, v => c * v[0] / P.V0 * 1000]]; if (k.back) return [['x', `c(${App.f('Cl^-')})`, 'mol/L', P.s, v => (P.cAg * P.VAg - c * v[0]) / P.V0]];
    const j = T.report(id, P).at[0], x = k.x[j]; return [['x', `c(${App.f(k.S)})`, 'mol/L', P.s, v => c * v[0] / P.V0 / x]];
  }
  const vols = (id, r) => KIND[id].mix ? [r.v[1] - r.v[0], r.v[2] - r.v[1]] : [r.v[1] - r.v[0]];
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length, rad = a => { const m = mean(a); return mean(a.map(x => Math.abs(x - m))) / Math.abs(m); };
  function label(P, id) {
    const k = KIND[id], c = [`${App.f(k.T)} 标准溶液 <b>${P.c.toPrecision(4)}</b> mol/L`, `每次取样 <b>${k.hard ? '100.0' : '20.00'}</b> mL`]; if (k.back) c.push(`先加了 ${App.f('AgNO_3')} <b>${P.cAg.toPrecision(4)}</b> mol/L、<b>25.00</b> mL`); return c.join('，') + '。';
  }
  function exam() {
    const ex = db.ex, o = el.out, id = ex.id, n = ex.rows.length, R = RN(id); o.hidden = false; const d = ex.draft || (ex.draft = {});
    const row = (r, i) => `<tr><th scope="row">${i + 1}</th>${r.v.map(v => `<td>${f2(v)}</td>`).join('')}<td>${vols(id, r).map(f2).join('、')}</td></tr>`;
    const cur = `<tr class="now"><th scope="row">${n + 1}</th>${R.map((t, i) => `<td><input class="field" data-d="v${i}" inputmode="decimal" autocomplete="off" aria-label="第 ${n + 1} 次${t}" value="${esc(d['v' + i] || '')}"></td>`).join('')}${n ? '<td></td>' : ''}</tr>`;
    let h = `<h2>${ex.done ? '对答案' : n < 3 ? `第 ${n + 1} 次` : '算结果'}</h2>${n < 3 ? '' : `<p>${label(ex.P, id)}</p>`}<div class="tt-scroll"><table class="tt-tab"><thead><tr><th>次</th>${R.map(t => `<th>${t}</th>`).join('')}${n ? '<th>用去</th>' : ''}</tr></thead><tbody>${ex.rows.map(row).join('')}${n < 3 && !ex.done ? cur : ''}</tbody></table></div>`;
    if (!ex.done && n < 3) h += `<p class="red" role="alert" data-err></p><p class="row"><button class="stamp" type="button" data-log>记下第 ${n + 1} 次</button><button class="txt" type="button" data-waste>滴坏了，重取一份</button></p><p>${label(ex.P, id)}读数都用 mL。</p>`;
    else if (!ex.done) h += `${KIND[id].mix ? `<h3>样品里有什么</h3><div class="seg tt-seg" role="radiogroup" aria-label="样品里有什么">${[['a', '混着 NaOH'], ['b', '混着 NaHCO₃'], ['c', '只有 Na₂CO₃']].map(([v, t]) => `<button type="button" role="radio" data-mix="${v}" aria-checked="${d.mix === v}">${t}</button>`).join('')}</div>` : ''}${asks(ex).map(([k, t, u]) => `<label class="tt-q"><span class="fx">${t}</span><input class="field" data-d="${k}" inputmode="decimal" autocomplete="off" value="${esc(d[k] || '')}"><i>${u}</i></label>`).join('')}<label class="tt-q"><span>相对平均偏差</span><input class="field" data-d="rad" inputmode="decimal" autocomplete="off" value="${esc(d.rad || '')}"><i>%</i></label><p class="red" role="alert" data-err></p><p class="row"><button class="stamp" type="button" data-check>对答案</button></p>`;
    else h += verdict(ex);
    if (db.log.length && (ex.done || !n)) h += `<h3>考过的</h3><ul class="tt-log">${db.log.slice(-6).reverse().map(r => KIND[r.id] ? `<li><span class="fx">${title(r.id)}</span><span class="dim">误差 ${pc(+r.err || 0)}，相对平均偏差 ${((+r.rad || 0) * 100).toFixed(2)}%，${esc(new Date(+r.t || 0).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }))}</span></li>` : '').join('')}</ul>`;
    o.innerHTML = h; if (ex.done) App.tex(o); lockCtl();
  }
  const locked = () => !!db.ex && (!!db.ex.done || db.ex.rows.length >= 3);
  const lockCtl = () => { const off = isEx() && locked(); root.querySelectorAll('.tt-ctl button').forEach(b => { b.disabled = off; }); if (off) { el.acts.hidden = true; el.say.textContent = db.ex.done ? '这份样品考完了。' : '三次都滴完了，往下算结果。'; } };
  const num = s => { s = String(s == null ? '' : s).trim().replace(/[，,。]/g, '.').replace(/％|%/g, ''); return /^-?\d*\.?\d+(e-?\d+)?$|^\d+\.$/i.test(s) ? +s : NaN; };
  function logRow() {
    const ex = db.ex, id = ex.id, v = RN(id).map((_, i) => num(ex.draft['v' + i])), E = t => { $('[data-err]', el.out).textContent = t; }, bad = v.findIndex(x => !isFinite(x));
    if (bad >= 0) return E(`${RN(id)[bad]}还没填，或者不是数字。`); if (v.some(x => x < 0 || x > 50)) return E('滴定管的刻度是 0 到 50 mL。'); if (v.some((x, i) => i && x <= v[i - 1])) return E('后一个读数应该比前一个大，看看是不是填反了。'); if (!st.V) return E('还没有放液。'); if (KIND[id].mix && st.acts.mo == null) return E('第二终点要加甲基橙才看得见。');
    ex.rows.push({ v: v.map(x => +x.toFixed(2)), v0: st.v0, V: st.V, V1: st.acts.mo == null ? null : st.acts.mo, sk: skew(), early: st.acts.early ? 1 : 0 }); ex.draft = {}; stopFlow(); const n = ex.rows.length; load(fresh(id, ex.P, { v0: v00(), paper: 0 })); if (n < 3) say(`第 ${n} 次记下了。锥形瓶洗净，重取一份，滴定管也加满了。`, 1); lockCtl(); if (n === 3) el.out.scrollIntoView({ block: 'nearest' });
  }
  function check() {
    const ex = db.ex, d = ex.draft, A = asks(ex), E = t => { $('[data-err]', el.out).textContent = t; }; if (KIND[ex.id].mix && !d.mix) return E('先选样品里有什么。'); for (const [k, t] of A) if (!isFinite(num(d[k]))) return E(`${t.replace(/<[^>]+>/g, '')}还没填，或者不是数字。`); if (!isFinite(num(d.rad))) return E('相对平均偏差还没填，或者不是数字。');
    ex.ans = { mix: d.mix, rad: num(d.rad) }; A.forEach(([k]) => { ex.ans[k] = num(d[k]); }); ex.done = 1; const cs = ex.rows.map(r => A[0][4](vols(ex.id, r))); db.log.push({ id: ex.id, t: Date.now(), err: ex.ans.x / A[0][3] - 1, rad: rad(cs) }); if (db.log.length > 60) db.log.splice(0, db.log.length - 60); save(); exam(); el.out.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' });
  }
  function verdict(ex) {
    const id = ex.id, P = ex.P, k = KIND[id], A = asks(ex), V = ex.rows.map(r => vols(id, r)), r = T.report(id, P), c4 = v => +v.toPrecision(4) === v ? v.toPrecision(4) : v.toPrecision(4), L = [], yes = b => `<span class="${b ? 'green' : 'red'}">${b ? '对' : '不对'}</span>`;
    const calc = A.map(a => V.map(a[4])), M = calc.map(mean), RAD = rad(calc[0]), ok = A.map((a, i) => Math.abs(ex.ans[a[0]] / M[i] - 1) < .0015), rOk = Math.abs(ex.ans.rad / 100 - RAD) < Math.max(.0003, RAD * .12), slip = ok.some(x => !x);
    if (k.mix) L.push(['样品', { a: 'Na₂CO₃ 混着 NaOH', b: 'Na₂CO₃ 混着 NaHCO₃', c: '只有 Na₂CO₃' }[ex.ans.mix], { a: 'Na₂CO₃ 混着 NaOH', b: 'Na₂CO₃ 混着 NaHCO₃' }[P.mix], yes(ex.ans.mix === P.mix)]);
    A.forEach((a, i) => L.push([a[1] + '，' + a[2], esc(String(ex.ans[a[0]])), c4(a[3]), `<span class="${Math.abs(ex.ans[a[0]] / a[3] - 1) > (k.tol || .002) * (k.mix && i ? 3 : 1) ? 'red' : 'green'}">${pc(ex.ans[a[0]] / a[3] - 1)}</span>`])); L.push(['相对平均偏差，%', esc(String(ex.ans.rad)), (RAD * 100).toFixed(2), yes(rOk)]);
    // 规范的计算
    const cx = `\\ch{${k.S}}`, t = `\\ch{${k.T}}`, x = k.x ? k.x[r.at[0]] : 1, coef = { .2: '5', .4: '\\tfrac52', 2: '\\tfrac12', 1: '' }[x] != null ? { .2: '5', .4: '\\tfrac52', 2: '\\tfrac12', 1: '' }[x] : '6', c = P.c.toPrecision(4), tv = i => V.map(v => f2(v[i])).join('、'), mv = i => f2(mean(V.map(v => v[i]))), U = '\\unit{mol\\cdot L^{-1}}', name = k.T === 'EDTA' ? '\\mathrm{EDTA}' : t, cs = calc[0].map(v => (+v).toPrecision(4)); let S = '';
    const rxs = id === 'naoh-h3po4' && r.at[0] === 1 ? 'H_3PO_4 + 2OH^- = HPO_4^{2-} + 2H_2O' : TXT[id].rx;
    if (k.mix) S = `<p>每次的 $V_1$ 是 ${tv(0)} mL，$V_2$ 是 ${tv(1)} mL。${P.mix === 'a' ? '$V_1>V_2$，第一步里还中和了 NaOH' : '$V_2>V_1$，第二步里多了原有的 $\\ch{HCO_3^-}$'}。</p><p>$$c(\\ch{Na_2CO_3})=\\frac{c(\\ch{HCl})\\,V_${P.mix === 'a' ? 2 : 1}}{V_{\\text{样}}}$$</p><p>$$c(\\ch{${P.mix === 'a' ? 'NaOH' : 'NaHCO_3'}})=\\frac{c(\\ch{HCl})(V_${P.mix === 'a' ? '1-V_2' : '2-V_1'})}{V_{\\text{样}}}$$</p><p>代入第一次：$\\dfrac{${c}\\times${f2(V[0][P.mix === 'a' ? 1 : 0])}}{20.00}=${cs[0]}${U}$，$\\dfrac{${c}\\times(${f2(V[0][P.mix === 'a' ? 0 : 1])}-${f2(V[0][P.mix === 'a' ? 1 : 0])})}{20.00}=${calc[1][0].toPrecision(4)}${U}$。</p>`;
    else if (k.back) S = `<p>用去硫氰酸铵 ${tv(0)} mL。</p><p>$$c(\\ch{Cl^-})=\\frac{c(\\ch{AgNO_3})V(\\ch{AgNO_3})-c(\\ch{NH_4SCN})V(\\ch{NH_4SCN})}{V_{\\text{样}}}$$</p><p>代入第一次：$\\dfrac{${P.cAg.toPrecision(4)}\\times25.00-${c}\\times${f2(V[0][0])}}{20.00}=${cs[0]}${U}$。</p>`;
    else if (k.hard) S = `<p>EDTA 和钙、镁都是 1∶1，用去 ${tv(0)} mL。</p><p>$$c=\\frac{c(\\mathrm{EDTA})V(\\mathrm{EDTA})}{V_{\\text{水}}}$$</p><p>代入第一次：$\\dfrac{${c}\\times${f2(V[0][0])}}{100.0}\\times10^3=${cs[0]}\\unit{mmol\\cdot L^{-1}}$，折合 $\\ch{CaCO_3}$ ${(M[0] * 100.09).toFixed(0)} mg/L。</p>`;
    else S = `<p>$$\\ch{${rxs}}$$</p><p>$n(${cx})=${coef}\\,n(${name})$，用去 ${tv(0)} mL。</p><p>$$c(${cx})=\\frac{${coef}\\,c(${name})\\,V}{V_{\\text{样}}}$$</p><p>代入第一次：$${coef ? coef + '\\times' : ''}\\dfrac{${c}\\times${f2(V[0][0])}}{20.00}=${cs[0]}${U}$。</p>`;
    S = S.replace(/代入第一次：\$([^$]+)\$(?:，\$([^$]+)\$)?(，[^<]*)?。<\/p>/, (m, a, b, t) => `代入第一次${b ? '，单位都是 mol/L' : ''}：</p><p>$$${b ? a.replace(U, '') : a}$$</p>${b ? `<p>$$${b.replace(U, '')}$$</p>` : ''}${t ? `<p>${t.slice(1)}。</p>` : ''}`);   // 分式单独占一行，窄屏上不挤
    S += `<p>三次是 $${cs.join('$、$')}$，平均 $${M[0].toPrecision(4)}$。相对平均偏差 $$\\frac{\\tfrac13\\sum|c_i-\\bar c|}{\\bar c}\\times100\\%=${(RAD * 100).toFixed(2)}\\%.$$</p>`;
    // 误差从哪来：读数、指示剂、滴过头、算
    // 每一项都折成最后结果的相对误差：to(d1, d2) 里 d1、d2 是第一、第二个读数差多少毫升（只有一个终点时用 d2）
    const j = k.mix ? 1 : r.at[0], sp = r.sp[j].V, ep = r.ep[k.mix ? 1 : 0], s0 = k.mix ? r.sp[0].V : 0, e0 = k.mix ? r.ep[0] : 0, to = (d1, d2) => k.mix ? (P.mix === 'a' ? (d2 - d1) / (sp - s0) : d1 / s0) : k.back ? -P.c * d2 / (P.s * P.V0) : d2 / sp;
    const z = q => q.v.length - 1, sg = v => (Math.abs(v) < .005 ? '' : v > 0 ? '+' : '−') + f2(Math.abs(v)), list = a => a.map(sg).join('、'), usable = isFinite(ep) && ep > 0 && (!k.mix || (isFinite(e0) && e0 > 0)), B = [], sk = mean(ex.rows.map(q => q.sk || 0));
    const rd = ex.rows.map(q => q.v[z(q)] - q.v[0] - q.V), rd1 = ex.rows.map(q => k.mix && q.V1 != null ? q.v[1] - q.v[0] - q.V1 : 0), ov = ex.rows.map(q => q.V - ep - (q.sk || 0)), ov1 = ex.rows.map(q => k.mix && q.V1 != null ? q.V1 - e0 : 0), far = a => Math.max(...a.map(Math.abs));
    if (r.blind) B.push([1, r.blind + '，终点定不下来。换指示剂或 pH 再考一次。']); else if (!usable) B.push([1, '你选的指示剂在这里不变色，终点是猜的。']); else {
      const ie = to(e0 - s0, ep - sp), oe = to(mean(ov1), mean(ov)), y0 = P.mix === 'a' ? 2 * s0 - sp : sp - 2 * s0, y1 = k.mix ? (P.mix === 'a' ? 1 : -1) * (2 * (e0 - s0) - (ep - sp)) / y0 : 0, cure = k.mix ? Math.abs(y1) < .01 ? '' : `同样这 ${f2(e0 - s0)} mL 摊到量少的${P.mix === 'a' ? ' NaOH' : ' NaHCO₃'} 上是 ${pc(y1, 1)}。想准，就另备一瓶同浓度的 NaHCO₃ 加酚酞，滴到两瓶颜色一样。` : id === 'k2cr2o7-fe' && !P.acid ? '滴之前加磷酸能消掉它。' : id === 'scn-cl' && !P.oil ? '加硝基苯能消掉它。' : '';
      if (Math.abs(ie) > 2e-4) B.push([Math.abs(ie), `指示剂带来 ${pc(ie)}：${k.mix ? `酚酞在 ${f2(e0)} mL 褪色，第一计量点是 ${f2(s0)} mL；甲基橙在 ${f2(ep)} mL 变色，第二计量点是 ${f2(sp)} mL` : `${IND[P.ind].n}${/\w$/.test(IND[P.ind].n) ? ' ' : ''}在 ${f2(ep)} mL 变色，计量点是 ${f2(sp)} mL`}。三次都往一边偏，多滴几次也消不掉，这是系统误差。${cure}`]);
      if (Math.max(far(ov), far(ov1)) > .03 || Math.abs(oe) > .002) B.push([Math.abs(oe) + 1e-5, `停的地方离变色点${k.mix ? `，第一终点 ${list(ov1)} mL，第二终点 ` : ' '}${list(ov)} mL，平均带来 ${pc(oe)}。近终点改用半滴。`]);
      if (Math.abs(sk) > .005) B.push([Math.abs(sk) / sp, sk > 0 ? `高锰酸钾滴快了，自己分解掉 ${f2(sk)} mL，带来 ${pc(sk / sp)}。` : `煮沸时草酸分解，带来 ${pc(sk / sp)}。`]);
    }
    if (Math.max(far(rd), far(rd1)) > .012) { const re = to(mean(rd1), mean(rd)), m = Math.max(far(rd), far(rd1)); B.push([Math.abs(re) + 1e-5, `读数和真正放出的体积差${k.mix ? `，第一段 ${list(rd1)} mL，全程 ` : ' '}${list(rd)} mL，平均带来 ${pc(re)}。${m > .09 ? '差得多，看看是不是数错了格。' : '每次最后一位估得不一样，这是随机误差。'}`]); }
    if (slip) B.push([.5, `按你记的体积应当算出 ${M.map(m => m.toPrecision(4)).join('、')}，你填的不一样，差在计算上。对着上面的式子查一遍计量关系。`]); if (ex.rows.some(q => q.early)) B.push([1e-4, '淀粉加早了，蓝色拖尾，终点不好定。']); if (ex.waste) B.push([0, `另外作废了 ${ex.waste} 份。`]); B.sort((a, b) => b[0] - a[0]); if (!B.length) B.push([0, `读数和停的地方，每次都只差 0.03 mL 以内。结果里的 ${pc(ex.ans.x / A[0][3] - 1)} 就是这点零头，算滴得准。`]);
    return `<div class="tt-scroll"><table class="tt-tab"><thead><tr><th></th><th>你填的</th><th>${'答案'}</th><th></th></tr></thead><tbody>${L.map(x => `<tr><th scope="row"><span class="fx">${x[0]}</span></th><td>${x[1]}</td><td>${x[2]}</td><td>${x[3]}</td></tr>`).join('')}</tbody></table></div><p class="dim">浓度跟配样品时的真值比，相对平均偏差按你记的体积算。平行测定一般要求不超过 0.2%。</p><h3>误差从哪里来</h3><ul class="tt-why">${B.map(b => `<li>${esc(b[1])}</li>`).join('')}</ul><h3>规范的算法</h3><div class="prose">${S}</div><p>${App.chips(['meth-titration-calc', 'form-titration-stoich', 'def-deviation', 'def-systematic-random'])}</p><p class="row"><button class="stamp" type="button" data-exam>再领一份样品</button><button class="txt" type="button" data-free>回去练手</button></p>`;
  }

  /* ---------- 下面：突跃为什么在这里 ---------- */
  let big$ = null, X = null;                                                                    // X：拖着看的那组条件
  function side() {
    const ex = isEx(), id = st.id, key = [id, JSON.stringify(st.P), db.cur.mode, ex && db.ex.done].join(); if (key === sideKey) return; sideKey = key; const o = el.side; big$ = null; if (ex && !db.ex.done) { o.innerHTML = ''; o.hidden = true; return; } o.hidden = false; X = Object.assign({}, st.P);
    const k = kind(), sl = (n, t, a, b, s, v) => `<label class="tt-sl"><span>${t}<b data-o="${n}"></b></span><input type="range" min="${a}" max="${b}" step="${s}" value="${v}" data-s="${n}" aria-label="${t}"></label>`;
    o.innerHTML = `<h2>突跃为什么在这里</h2><details${st.V || ex || !App.set.guess ? ' open' : ''}><summary class="txt">${App.set.guess ? '先自己想一想，再打开' : '打开看'}</summary><div class="tt-in"><canvas class="tt-big" role="img" aria-label="整条滴定曲线"></canvas><p class="tt-rd" role="status"></p>${k.sl.map(s => s === 'c' ? sl('c', k.x && k.x[0] !== 1 ? '两边一起稀释或加浓，滴定剂 ' : '两种溶液的浓度 ', -3, 0, .05, Math.log10(st.P.c)) : s === 'pK' ? sl('pK', k.pn === 'pKb' ? '弱碱的 pKb ' : '弱酸的 pKa ', 2, 11, .05, st.P.pK) : sl('pH', '溶液的 pH ', 1, 13, .1, st.P.pH)).join('')}<div class="tt-inds"></div><div class="prose tt-tx"></div><p class="row"><button class="box-b" type="button" data-use hidden>用这组条件滴一次</button><button class="txt" type="button" data-ask>拿这一条去问</button></p><h3>书里讲这个的地方</h3><p>${App.chips((TXT[id].st || []).filter(s => App.G.nodes[s]))}</p></div></details>`;
    const D = $('details', o), openIt = () => { if (!D.open) return; big$ = $('.tt-big', o); text(); drawBig(); }; D.addEventListener('toggle', openIt); openIt();
  }
  function drag(n, v) {
    const k = kind(); if (n === 'c') { const c = +Math.pow(10, v).toPrecision(3); X.c = c; X.s = +(k.s / k.c * c).toPrecision(6); } else if (n === 'pH') { X.pH = +v; if (k.pHm && X.pH > k.pHm) X.pH = k.pHm; } else X[n] = +v; drawBig(); $('[data-use]', el.side).hidden = false;
  }
  function text() { const o = $('.tt-tx', el.side), P = Object.assign({ id: st.id }, X), r = T.report(st.id, X), w = TXT[st.id].why; o.innerHTML = w(r, P).map(p => `<p>${p}</p>`).join('') + (TXT[st.id].note ? `<p class="dim">${TXT[st.id].note}。</p>` : ''); App.tex(o); }
  function drawBig() {
    const cv = big$; if (!cv || !cv.isConnected) return; const k = kind(), W = cv.parentElement.clientWidth; if (W < 80) return; const H = clamp(W * .72, 240, 380), g = Ink.fit(cv, W, H), r = T.report(st.id, X), top = Math.min(50, Math.ceil(Math.max(r.last * 1.5, r.last + 4) / 5) * 5) || 30, o = { x: 40, y: 26, w: W - 60, h: H - 70, xr: [0, top], yr: k.yr, xs: top > 32 ? 10 : 5, ys: k.ys, xl: 'V / mL', yl: YL(X).replace(/^E /, App.set.phi ? 'φ ' : 'E '), fmty: v => String(+v.toFixed(1)).replace('-', '−') };
    const ax = grid(g, o), px = P => curve(P, top).map(p => [ax.x(p[0]), ax.y(clamp(p[1], k.yr[0], k.yr[1]))]), moved = ['c', 'pK', 'pH'].some(n => X[n] !== st.P[n]); marks(g, ax, o, r, k); if (moved) Ink.curve(g, px(st.P), { w: 1.1, dash: 1, color: Ink.C.ink2, live: 1 }); Ink.curve(g, px(X), { w: 2.6, live: 1 });
    const D = s => Math.abs(f2(s.hi) - f2(s.lo)), u = /V$/.test(YL(X)) ? ' V' : '', nm = /V$/.test(YL(X)) ? (App.set.phi ? 'φ' : 'E') : o.yl; $('.tt-rd', el.side).innerHTML = r.sp.map((s, i) => `${r.sp.length > 1 ? `第${'一二'[i]}` : ''}计量点 ${f2(s.V)} mL，${nm} ${f2(s.y).replace('-', '−')}${u}；突跃 ${f2(s.lo).replace('-', '−')} 到 ${f2(s.hi).replace('-', '−')}${u}，宽 ${f2(D(s))}`).join('。') + '。';
    $$('[data-o]', el.side).forEach(b => { const n = b.dataset.o; b.textContent = n === 'c' ? `${+X.c.toPrecision(3)} mol/L` : n === 'pH' ? X.pH.toFixed(1) : f2(X[n]); });
    $('.tt-inds', el.side).innerHTML = k.mix ? '' : `<table class="tt-tab"><thead><tr><th>指示剂</th><th>终点 / mL</th><th>误差</th></tr></thead><tbody>${k.inds.map(i => { const q = T.report(st.id, Object.assign({}, X, { ind: i })), e = q.ep[0]; return `<tr><th scope="row">${IND[i].n}</th>${q.blind ? '<td colspan="2">这个 pH 下分不清颜色</td>' : e === 0 ? '<td colspan="2">一开始就变了</td>' : !isFinite(e) ? '<td colspan="2">50 mL 内不变</td>' : `<td>${f2(e)}</td><td class="${Math.abs(q.err[0]) > q.tol * 1.05 ? 'red' : 'green'}">${pc(q.err[0])}</td>`}</tr>`; }).join('')}</tbody></table>`;
  }

  /* ---------- 进出 ---------- */
  function enter(arg) {
    on = true; let id = arg || '', m = null; if (/-kao$/.test(id)) { m = 'test'; id = id.replace(/-kao$/, ''); } const cur = db.cur && KIND[db.cur.id] ? db.cur : (db.cur = { id: 'naoh-hcl', mode: 'free' }); if (cur.mode !== 'test') cur.mode = 'free'; if (m) cur.mode = m;
    const lost = id && !KIND[id]; if (!KIND[id]) id = cur.id; const ex = db.ex; if (ex && !(KIND[ex.id] && Array.isArray(ex.rows) && valid(ex.now))) db.ex = null; cur.id = id; if (!st || st.id !== id || m) { sideKey = ''; if (cur.mode === 'test' && db.ex && db.ex.id === id) load(db.ex.now); else pick(id); } else { all(); say(); wake(); } if (isEx()) lockCtl(); if (lost) say('没有这种滴定，先放了上次用的这一种。', 1);
  }
  App.screen('titr', {
    async mount(r) {
      root = r; r.append(App.bar({ sub: 'lab', at: 'titr', title: '滴定台', right: [App.ib('more', '读数、提问和清空记录', 'data-more')] })); const d = document.createElement('div'); d.className = 'tt';
      d.innerHTML = `<div class="tt-lab"><div class="tt-pick"><button class="tt-kind" type="button" aria-label="换一种滴定"></button><div class="seg tt-mode" role="radiogroup" aria-label="怎么玩"><button type="button" role="radio" data-m="free">练手</button><button type="button" role="radio" data-m="test">考核</button></div></div><div class="tt-row2"><button class="tt-cond" type="button" aria-label="指示剂和条件"></button><button class="txt" type="button" data-new>换一瓶</button></div>
        <div class="tt-stage"><canvas class="c-tube"></canvas><canvas class="c-liq"></canvas><canvas class="c-lines"></canvas><canvas class="c-paper"></canvas><canvas class="c-curve"></canvas><canvas class="c-move"></canvas><button class="tt-zoom" type="button" aria-label="放大看读数"></button><div class="tt-num"></div><div class="tt-pbtn"></div><div class="tt-fold" hidden></div></div>
        <p class="tt-say" role="status"></p><div class="tt-ctl"><button class="box-b" type="button" data-half>半滴</button><button class="box-b" type="button" data-drop>一滴</button><button class="box-b tt-cock" type="button" aria-label="旋塞，按住放液">按住放液</button></div><div class="tt-acts"></div></div><div class="tt-more"><section class="tt-out" hidden></section><section class="tt-side" hidden></section></div>`; r.append(d);
      el = { pick: $('.tt-pick', d), row2: $('.tt-row2', d), kind: $('.tt-kind', d), cond: $('.tt-cond', d), stage: $('.tt-stage', d), tube: $('.c-tube', d), liq: $('.c-liq', d), lines: $('.c-lines', d), paper: $('.c-paper', d), curve: $('.c-curve', d), move: $('.c-move', d), zoom: $('.tt-zoom', d), num: $('.tt-num', d), pbtn: $('.tt-pbtn', d), fold: $('.tt-fold', d), say: $('.tt-say', d), acts: $('.tt-acts', d), out: $('.tt-out', d), side: $('.tt-side', d), cock: $('.tt-cock', d) };
      const go1 = dv => { if (isEx() && (db.ex.done || db.ex.rows.length > 2)) return; if (flow) return; if (pour(dv, 'drop')) { buttonsSoft(); numbers(); say(); soon(); wake(); if (still()) frame(); } };
      const buttonsSoft = () => { const b = $('[data-stop]', el.acts); if (b) b.disabled = !st.V; };
      let sv; const soon = () => { clearTimeout(sv); sv = setTimeout(save, 250); };
      const dn = () => { if (flow || el.cock.disabled || left() <= 0) return; flow = 1; held = 0; since = 0; el.cock.classList.add('on'); buttonsSoft(); wake(); }, up = () => { if (!flow) return; if (held < .16 && left() > DROP) pour(DROP, 'drop'); stopFlow(); wake(); };
      el.cock.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); try { el.cock.setPointerCapture(e.pointerId); } catch (x) { } dn(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.cock.addEventListener(n, up); el.cock.addEventListener('contextmenu', e => e.preventDefault());
      el.cock.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) dn(); } }); el.cock.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); up(); } }); el.cock.addEventListener('blur', up);
      document.addEventListener('visibilitychange', () => { if (document.hidden) { stopFlow(); if (st) save(); } }); addEventListener('pagehide', () => { if (st) { landAll(); save(); } });
      addEventListener('restore', () => { clearTimeout(sv); clearTimeout(slow); cancelAnimationFrame(raf); raf = slow = 0; flow = 0; drops = []; blobs = []; st = null; sideKey = ''; recall(); if (on) enter(App.hash().slice(6)); });   // 首页恢复了备份：手里这份作废，照备份里的重新读
      el.stage.addEventListener('click', e => {
        if (e.target.closest('button') || !geo || !geo.ax || !st.paper) return; const b = el.stage.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, o = geo.plot; if (x < o.x - 4 || x > o.x + o.w + 10 || y < o.y - 6 || y > o.y + o.h + 20) return; const v = clamp(geo.ax.ix(x), 0, o.xr[1]);
        if (!isEx() && !st.marks && st.V < rep.sp[0].V * .9) { st.guess = +v.toFixed(1); live(); say(`猜在 ${st.guess.toFixed(1)} mL。滴到那里看准不准。`, 1); save(); } else if (v <= st.V || st.marks) { const k = kind(), yy = T.value(st.id, st.P, Math.max(.01, v - skew())); say(`${v.toFixed(1)} mL 处 ${/V$/.test(YL()) ? (App.set.phi ? 'φ' : 'E') : YL()} = ${f2(yy).replace('-', '−')}${/V$/.test(YL()) ? ' V' : ''}`, 1); }
      });
      r.addEventListener('input', e => { const t = e.target; if (t.dataset.s) { drag(t.dataset.s, t.value); clearTimeout(drag.t); drag.t = setTimeout(text, 260); } else if (t.dataset.d && db.ex) { db.ex.draft[t.dataset.d] = t.value.slice(0, 16); soon(); } });
      r.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.d) { const b = $('[data-log],[data-check]', el.out); if (b) b.click(); } });
      r.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
        if ('drop' in D) go1(DROP); else if ('half' in D) go1(DROP / 2); else if (b === el.kind) { stopFlow(); kinds(); } else if (b === el.cond) { stopFlow(); if (!(isEx() && db.ex.done)) condition(); } else if (b === el.zoom) { stopFlow(); zoom(); } else if ('stop' in D) stopHere(); else if (D.act) act(D.act);
        else if (D.m) { if (D.m !== db.cur.mode) { stopFlow(); db.cur.mode = D.m; sideKey = ''; pick(st.id); lockCtl(); } } else if ('fold' in D) { st.paper = st.paper ? 0 : 1; buttons(); isEx() ? all() : drawPaper(); save(); if (!st.V) say(); } else if ('marks' in D) { st.marks = st.marks ? 0 : 1; buttons(); drawPaper(); save(); }
        else if ('new' in D) { stopFlow(); if (isEx()) { if (db.ex.done) return newExam(st.id), scrollTo(0, 0); return waste(); } const old = st; again(); scrollTo({ top: 0, behavior: 'auto' }); if (old.V) App.toast('锥形瓶重取了一份', '还要刚才那瓶', () => { if (!isEx() && old.id === st.id) load(old); }); }
        else if ('waste' in D) waste(); else if ('log' in D) logRow(); else if ('check' in D) check(); else if (D.mix) { db.ex.draft.mix = D.mix; $$('[data-mix]', el.out).forEach(x => x.setAttribute('aria-checked', String(x === b))); save(); } else if ('exam' in D) { sideKey = ''; newExam(st.id); scrollTo(0, 0); } else if ('free' in D || 'test' in D) { db.cur.mode = 'free' in D ? 'free' : 'test'; sideKey = ''; pick(st.id); scrollTo(0, 0); }
        else if ('use' in D) { const P = Object.assign({}, X); if (isEx()) return; again(P, '按拖出来的条件配好了，锥形瓶重取了一份。'); scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' }); } else if ('ask' in D) ask(); else if ('more' in D) more();
      });
      const waste = () => { stopFlow(); if (!st.V) return say('这一份还没放液，接着滴就行。', 1); db.ex.waste = (db.ex.waste || 0) + 1; db.ex.draft = {}; load(fresh(st.id, db.ex.P, { v0: v00(), paper: 0 })); say('重取了一份，滴定管也加满了。初读数要重新记。', 1); };
      const ask = () => { const q = T.report(st.id, X || st.P), P = X || st.P, y = /V$/.test(YL(P)) ? (App.set.phi ? 'φ' : 'E') : YL(P), u = /V$/.test(YL(P)) ? ' V' : ''; App.ask({ text: `我在滴定台上做 ${plain(st.id)}，滴定剂 ${+P.c.toPrecision(3)} mol/L，指示剂用${IND[P.ind].n}${condTxt(st.id, P) ? '，' + condTxt(st.id, P) : ''}。算出来计量点 ${q.sp.map(s => f2(s.V) + ' mL，' + y + ' = ' + f2(s.y) + u).join('；')}，突跃 ${y} 从 ${q.sp.map(s => f2(s.lo) + ' 到 ' + f2(s.hi) + u).join('；')}。帮我讲讲突跃为什么在这里，指示剂该怎么选。`, about: (TXT[st.id].st || [])[0] }); };
      const more = () => { const s = App.sheet({ title: '滴定台', body: `<p>滴定管每小格 0.1 mL，读数估到 0.01 mL。一滴约 0.04 mL，半滴是悬在管口、用锥形瓶内壁靠下来的那一点。</p><p>放出去的收不回来。滴过了就换一瓶，或者照实记下来。</p><p>曲线按平衡式现算，浓度代替活度，常数和书里一致。颜色由吸收光谱算出来，屏幕上会有偏差。</p><p class="row"><button class="txt" type="button" data-q>拿这次滴定去提问</button>${db.log.length ? '<button class="txt" type="button" data-clr>清空考核记录</button>' : ''}</p>` }); s.body.addEventListener('click', e => { if (e.target.closest('[data-q]')) { s.close(); ask(); } if (e.target.closest('[data-clr]')) { const old = db.log; db.log = []; save(); s.close(); if (isEx()) exam(); App.toast('考核记录清空了', '恢复', () => { db.log = old; save(); if (isEx()) exam(); }); } }); };
      App.chem().then(c => { C = c; if (on && st) { lastLv = -1; frame(); } }).catch(() => { if (st) say('颜色数据没有加载下来，瓶里先显示无色。联网后刷新一次。', 1); });
    },
    enter,
    leave() { on = false; stopFlow(); cancelAnimationFrame(raf); clearTimeout(slow); raf = slow = 0; landAll(); blobs = []; if (st) save(); },
    ink() { if (on && st) { all(); } }
  });
})();
