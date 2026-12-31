/* chem-data.js — the constants and the reagent shelf behind the bench. Data only.
   Browser: window.ChemData. Node: module.exports.

   Rules. One value per constant, the same as in the book text (list: notes/audit/_cross.md). `src`: b = quoted in the text,
   r = from the usual reference tables (Lange, CRC, the appendix of the Wuhan analytical chemistry book), s = "soft": no
   reliable constant exists or the solid has no fixed composition; the number only reproduces what is observed, and the
   interface must never print it.
   Components are the free building blocks (H+, metal ions, ligands). A formula column like "Ag NH3*2" lists what one unit
   of the species is made of; "OH" may be used and means one H+ less (plus water). Water is never listed. */
(function (root, make) { const d = make(); if (typeof module === 'object' && module.exports) module.exports = d; else root.ChemData = d; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const rows = t => t.trim().split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//')).map(l => l.split('|').map(c => c.trim()));
  const of = s => { const o = {}; s.split(/\s+/).filter(Boolean).forEach(p => { const [c, n] = p.split('*'); o[c] = (o[c] || 0) + (n === undefined ? 1 : +n); }); return o; };
  const ext = s => s ? JSON.parse('{' + s + '}') : {};
  const rgb = s => s.split(',').map(Number);

  /* ---------- components: id | charge | formula | name | extras ----------
     "inert": takes no part in acid, complex or precipitation equilibria here. "phase": a pure solid, activity 1. */
  const comp = {};
  rows(`
  H | 1 | H^+ | 氢离子
  Na | 1 | Na^+ | 钠离子
  K | 1 | K^+ | 钾离子
  NO3 | -1 | NO_3^- | 硝酸根 | "inert":1
  NH3 | 0 | NH_3 | 氨
  Mg | 2 | Mg^{2+} | 镁离子
  Ca | 2 | Ca^{2+} | 钙离子
  Sr | 2 | Sr^{2+} | 锶离子
  Ba | 2 | Ba^{2+} | 钡离子
  Al | 3 | Al^{3+} | 铝离子
  Cr3 | 3 | Cr^{3+} | 铬(III)离子
  Mn2 | 2 | Mn^{2+} | 锰(II)离子
  Fe2 | 2 | Fe^{2+} | 亚铁离子
  Fe3 | 3 | Fe^{3+} | 铁(III)离子
  Co2 | 2 | Co^{2+} | 钴(II)离子
  Co3 | 3 | Co^{3+} | 钴(III)离子
  Ni | 2 | Ni^{2+} | 镍离子
  Cu | 2 | Cu^{2+} | 铜离子
  Cu1 | 1 | Cu^+ | 亚铜离子
  Zn | 2 | Zn^{2+} | 锌离子
  Ag | 1 | Ag^+ | 银离子
  Cd | 2 | Cd^{2+} | 镉离子
  Hg | 2 | Hg^{2+} | 汞(II)离子
  Hg22 | 2 | Hg_2^{2+} | 亚汞离子
  Pb | 2 | Pb^{2+} | 铅离子
  Sn2 | 2 | Sn^{2+} | 锡(II)离子
  Sn4 | 4 | Sn^{4+} | 锡(IV)离子
  Bi | 3 | Bi^{3+} | 铋离子
  Ce3 | 3 | Ce^{3+} | 铈(III)离子
  Ce4 | 4 | Ce^{4+} | 铈(IV)离子
  F | -1 | F^- | 氟离子
  Cl | -1 | Cl^- | 氯离子
  Br | -1 | Br^- | 溴离子
  I | -1 | I^- | 碘离子
  ClO | -1 | ClO^- | 次氯酸根
  BrO3 | -1 | BrO_3^- | 溴酸根
  IO3 | -1 | IO_3^- | 碘酸根
  NO2 | -1 | NO_2^- | 亚硝酸根
  SO4 | -2 | SO_4^{2-} | 硫酸根
  SO3 | -2 | SO_3^{2-} | 亚硫酸根
  S2O3 | -2 | S_2O_3^{2-} | 硫代硫酸根
  S4O6 | -2 | S_4O_6^{2-} | 连四硫酸根
  S2O8 | -2 | S_2O_8^{2-} | 过二硫酸根
  S | -2 | S^{2-} | 硫离子
  CO3 | -2 | CO_3^{2-} | 碳酸根
  PO4 | -3 | PO_4^{3-} | 磷酸根
  SiO3 | -2 | SiO_3^{2-} | 硅酸根
  B | -1 | [B(OH)_4]^- | 四羟基合硼酸根
  Ac | -1 | Ac^- | 醋酸根
  Ox | -2 | C_2O_4^{2-} | 草酸根
  SCN | -1 | SCN^- | 硫氰酸根
  FC2 | -4 | [Fe(CN)_6]^{4-} | 亚铁氰根
  FC3 | -3 | [Fe(CN)_6]^{3-} | 铁氰根
  CrO4 | -2 | CrO_4^{2-} | 铬酸根
  MnO4 | -1 | MnO_4^- | 高锰酸根
  MnO42 | -2 | MnO_4^{2-} | 锰酸根
  Y | -4 | Y^{4-} | EDTA 酸根
  CoN | -3 | [Co(NO_2)_6]^{3-} | 六硝基合钴(III)酸根
  CoA3 | 3 | [Co(NH_3)_6]^{3+} | 六氨合钴(III)离子
  Cl2 | 0 | Cl_2 | 氯
  Br2 | 0 | Br_2 | 溴
  I2 | 0 | I_2 | 碘
  H2O2 | 0 | H_2O_2 | 过氧化氢
  O2 | 0 | O_2 | 氧
  N2 | 0 | N_2 | 氮
  ClO3 | -1 | ClO_3^- | 氯酸根
  Ni3 | 3 | Ni^{3+} | 镍(III)离子
  H2 | 0 | H_2 | 氢气
  NO | 0 | NO | 一氧化氮
  NO2g | 0 | NO_2 | 二氧化氮
  Phen | 0 | phen | 邻二氮菲
  Dmg | 0 | H_2dmg | 丁二酮肟
  St | 0 | 淀粉 | 淀粉
  Ace | 0 | CH_3COCH_3 | 丙酮
  Mo | 0 | 12MoO_3 | 钼酸铵试剂 | "inert":1
  Mgn | 0 | 镁试剂 | 镁试剂
  TAA | 0 | CH_3CSNH_2 | 硫代乙酰胺
  Alr | 0 | 铝试剂 | 铝试剂
  CrO5 | 0 | CrO_5 | 过氧化铬
  Fer2 | 2 | [Fe(phen)_3]^{2+} | 邻二氮菲亚铁
  Fer3 | 3 | [Fe(phen)_3]^{3+} | 邻二氮菲铁
  PP | -2 | In^{2-}_{酚酞} | 酚酞 | "ind":1
  MO | -1 | In^-_{甲基橙} | 甲基橙 | "ind":1
  MR | -1 | In^-_{甲基红} | 甲基红 | "ind":1
  BTB | -1 | In^-_{溴百里酚蓝} | 溴百里酚蓝 | "ind":1
  Lit | -1 | In^-_{石蕊} | 石蕊 | "ind":1
  EBT | -3 | In^{3-} | 铬黑 T | "ind":1
  Zn0 | 0 | Zn | 锌 | "phase":"s","inert":1,"rgb":[150,156,164],"cn":"银灰色"
  Fe0 | 0 | Fe | 铁 | "phase":"s","inert":1,"rgb":[98,102,108],"cn":"灰色"
  Cu0 | 0 | Cu | 铜 | "phase":"s","inert":1,"rgb":[184,92,54],"cn":"紫红色"
  Al0 | 0 | Al | 铝 | "phase":"s","inert":1,"rgb":[200,204,208],"cn":"银白色"
  Mg0 | 0 | Mg | 镁 | "phase":"s","inert":1,"rgb":[190,194,198],"cn":"银白色"
  Ag0 | 0 | Ag | 银 | "phase":"s","inert":1,"rgb":[120,120,124],"cn":"灰黑色"
  Hg0 | 0 | Hg | 汞 | "phase":"s","inert":1,"rgb":[58,58,62],"cn":"黑色"
  Pb0 | 0 | Pb | 铅 | "phase":"s","inert":1,"rgb":[92,94,100],"cn":"灰色"
  Sn0 | 0 | Sn | 锡 | "phase":"s","inert":1,"rgb":[170,172,176],"cn":"灰白色"
  Bi0 | 0 | Bi | 铋 | "phase":"s","inert":1,"rgb":[38,36,38],"cn":"黑色"
  Cd0 | 0 | Cd | 镉 | "phase":"s","inert":1,"rgb":[160,164,170],"cn":"灰白色"
  MnO2 | 0 | MnO_2 | 二氧化锰 | "phase":"s","inert":1,"rgb":[62,40,30],"cn":"棕黑色"
  S0 | 0 | S | 硫 | "phase":"s","inert":1,"rgb":[247,243,216],"cn":"乳白色"
  BiO3 | 0 | NaBiO_3 | 铋酸钠 | "phase":"s","inert":1,"rgb":[196,140,70],"cn":"黄棕色"
  PbO2 | 0 | PbO_2 | 二氧化铅 | "phase":"s","inert":1,"rgb":[72,42,34],"cn":"棕黑色"
  `).forEach(r => { comp[r[0]] = Object.assign({ z: +r[1], f: r[2], nm: r[3] }, ext(r[4])); });

  /* ---------- dissolved species: id | formula | made of | lg β (from the components) | src | extras ---------- */
  const aq = rows(`
  OH | OH^- | H*-1 | -14.00 | b | "dH":55.8
  // acids
  HAc | HAc | H Ac | 4.754 | b
  NH4 | NH_4^+ | H NH3 | 9.248 | b | "dH":-52.2
  HF | HF | H F | 3.452 | b
  HF2 | HF_2^- | H F*2 | 4.04 | r
  HCO3 | HCO_3^- | H CO3 | 10.251 | b
  H2CO3 | H_2CO_3 | H*2 CO3 | 16.618 | b
  HSO4 | HSO_4^- | H SO4 | 2.00 | b | "dH":22
  HSO3 | HSO_3^- | H SO3 | 7.201 | b
  H2SO3 | H_2SO_3 | H*2 SO3 | 9.087 | b
  HS | HS^- | H S | 11.959 | b
  H2S | H_2S | H*2 S | 19.000 | b
  HPO4 | HPO_4^{2-} | H PO4 | 12.658 | b
  H2PO4 | H_2PO_4^- | H*2 PO4 | 19.863 | b
  H3PO4 | H_3PO_4 | H*3 PO4 | 21.987 | b
  HOx | HC_2O_4^- | H Ox | 4.194 | b
  H2Ox | H_2C_2O_4 | H*2 Ox | 5.423 | b
  HCrO4 | HCrO_4^- | H CrO4 | 6.495 | b
  H2CrO4 | H_2CrO_4 | H*2 CrO4 | 7.24 | r
  Cr2O7 | Cr_2O_7^{2-} | H*2 CrO4*2 | 14.00 | b
  HNO2 | HNO_2 | H NO2 | 3.301 | b
  HClO | HClO | H ClO | 7.53 | b
  H3BO3 | H_3BO_3 | H B | 9.237 | b
  HSiO3 | HSiO_3^- | H SiO3 | 11.8 | r | "dH":-41
  H2SiO3 | H_2SiO_3 | H*2 SiO3 | 21.6 | r | "dH":-61
  HO2 | HO_2^- | H*-1 H2O2 | -11.65 | r
  HPhen | Hphen^+ | H Phen | 4.96 | r
  HY | HY^{3-} | H Y | 10.26 | b
  H2Y | H_2Y^{2-} | H*2 Y | 16.42 | b
  H3Y | H_3Y^- | H*3 Y | 19.09 | b
  H4Y | H_4Y | H*4 Y | 21.09 | b
  H5Y | H_5Y^+ | H*5 Y | 22.69 | b
  H6Y | H_6Y^{2+} | H*6 Y | 23.59 | b
  // hydroxo complexes
  FeOH | [Fe(OH)]^{2+} | Fe3 OH | 11.81 | r | "dH":-12
  FeOH2p | [Fe(OH)_2]^+ | Fe3 OH*2 | 22.3 | r | "dH":-40
  Fe2OH2 | [Fe_2(OH)_2]^{4+} | Fe3*2 OH*2 | 25.05 | r | "dH":-55
  FeIIOH | [Fe(OH)]^+ | Fe2 OH | 4.5 | r
  MnOH | [Mn(OH)]^+ | Mn2 OH | 3.4 | r
  NiOH | [Ni(OH)]^+ | Ni OH | 4.1 | r
  CoOH | [Co(OH)]^+ | Co2 OH | 4.3 | r
  CuOH | [Cu(OH)]^+ | Cu OH | 6.3 | r
  Cu2OH2q | [Cu_2(OH)_2]^{2+} | Cu*2 OH*2 | 17.64 | r
  AlOH | [Al(OH)]^{2+} | Al OH | 9.01 | r
  AlOH4 | [Al(OH)_4]^- | Al OH*4 | 33.03 | b
  CrOH | [Cr(OH)]^{2+} | Cr3 OH | 10.1 | r
  CrOH4 | [Cr(OH)_4]^- | Cr3 OH*4 | 29.9 | b
  ZnOH | [Zn(OH)]^+ | Zn OH | 4.40 | r
  ZnOH3 | [Zn(OH)_3]^- | Zn OH*3 | 14.14 | r
  ZnOH4 | [Zn(OH)_4]^{2-} | Zn OH*4 | 17.66 | b
  PbOH | [Pb(OH)]^+ | Pb OH | 6.2 | r
  PbOH2q | [Pb(OH)_2] | Pb OH*2 | 10.3 | r
  PbOH3 | [Pb(OH)_3]^- | Pb OH*3 | 13.9 | r
  SnOH | [Sn(OH)]^+ | Sn2 OH | 10.4 | r
  SnOH3 | [Sn(OH)_3]^- | Sn2 OH*3 | 25.38 | r
  SnOH6 | [Sn(OH)_6]^{2-} | Sn4 OH*6 | 63.0 | r
  SnS3 | SnS_3^{2-} | Sn4 S*3 | 57.5 | s
  B4O7 | B_4O_7^{2-} | B*4 H*2 | -20 | s
  CuOH4 | [Cu(OH)_4]^{2-} | Cu OH*4 | 16.1 | r | "dH":-45
  CdOH | [Cd(OH)]^+ | Cd OH | 4.17 | r
  HgOH2q | [Hg(OH)_2] | Hg OH*2 | 21.7 | r
  BiOH | [Bi(OH)]^{2+} | Bi OH | 12.7 | r
  BiOH2 | [Bi(OH)_2]^+ | Bi OH*2 | 24.0 | r
  // ammonia
  CuN1 | [Cu(NH_3)]^{2+} | Cu NH3 | 4.31 | b
  CuN2 | [Cu(NH_3)_2]^{2+} | Cu NH3*2 | 7.98 | b
  CuN3 | [Cu(NH_3)_3]^{2+} | Cu NH3*3 | 11.02 | b
  CuN4 | [Cu(NH_3)_4]^{2+} | Cu NH3*4 | 13.32 | b
  Cu1N1 | [Cu(NH_3)]^+ | Cu1 NH3 | 5.93 | r
  Cu1N2 | [Cu(NH_3)_2]^+ | Cu1 NH3*2 | 10.86 | r
  AgN1 | [Ag(NH_3)]^+ | Ag NH3 | 3.24 | b
  AgN2 | [Ag(NH_3)_2]^+ | Ag NH3*2 | 7.05 | b
  ZnN1 | [Zn(NH_3)]^{2+} | Zn NH3 | 2.37 | r
  ZnN2 | [Zn(NH_3)_2]^{2+} | Zn NH3*2 | 4.81 | r
  ZnN3 | [Zn(NH_3)_3]^{2+} | Zn NH3*3 | 7.31 | r
  ZnN4 | [Zn(NH_3)_4]^{2+} | Zn NH3*4 | 9.46 | b
  HgN2 | [Hg(NH_3)_2]^{2+} | Hg NH3*2 | 17.5 | r
  HgN4 | [Hg(NH_3)_4]^{2+} | Hg NH3*4 | 19.28 | r
  CdN1 | [Cd(NH_3)]^{2+} | Cd NH3 | 2.65 | r
  CdN2 | [Cd(NH_3)_2]^{2+} | Cd NH3*2 | 4.75 | r
  CdN3 | [Cd(NH_3)_3]^{2+} | Cd NH3*3 | 6.19 | r
  CdN4 | [Cd(NH_3)_4]^{2+} | Cd NH3*4 | 7.12 | b
  NiN1 | [Ni(NH_3)]^{2+} | Ni NH3 | 2.80 | r
  NiN2 | [Ni(NH_3)_2]^{2+} | Ni NH3*2 | 5.04 | r
  NiN3 | [Ni(NH_3)_3]^{2+} | Ni NH3*3 | 6.77 | r
  NiN4 | [Ni(NH_3)_4]^{2+} | Ni NH3*4 | 7.96 | r
  NiN5 | [Ni(NH_3)_5]^{2+} | Ni NH3*5 | 8.71 | r
  NiN6 | [Ni(NH_3)_6]^{2+} | Ni NH3*6 | 8.74 | b
  CoN1 | [Co(NH_3)]^{2+} | Co2 NH3 | 2.11 | r
  CoN2 | [Co(NH_3)_2]^{2+} | Co2 NH3*2 | 3.74 | r
  CoN3 | [Co(NH_3)_3]^{2+} | Co2 NH3*3 | 4.79 | r
  CoN4 | [Co(NH_3)_4]^{2+} | Co2 NH3*4 | 5.55 | r
  CoN5 | [Co(NH_3)_5]^{2+} | Co2 NH3*5 | 5.73 | r
  CoN6 | [Co(NH_3)_6]^{2+} | Co2 NH3*6 | 5.11 | b
  // halides
  AgClq | [AgCl] | Ag Cl | 3.04 | b
  AgCl2 | [AgCl_2]^- | Ag Cl*2 | 5.04 | b
  AgBr2 | [AgBr_2]^- | Ag Br*2 | 7.33 | r
  AgI2 | [AgI_2]^- | Ag I*2 | 11.74 | r
  AgI3 | [AgI_3]^{2-} | Ag I*3 | 13.68 | r
  FeCl | [FeCl]^{2+} | Fe3 Cl | 0.70 | r
  FeCl2 | [FeCl_2]^+ | Fe3 Cl*2 | 0.90 | r
  FeCl4 | [FeCl_4]^- | Fe3 Cl*4 | -1.50 | r
  CuCl4 | [CuCl_4]^{2-} | Cu Cl*4 | -3.4 | r | "dH":25
  CoCl4 | [CoCl_4]^{2-} | Co2 Cl*4 | -5.3 | s | "dH":55
  Cu1Cl2 | [CuCl_2]^- | Cu1 Cl*2 | 5.50 | r
  Cu1Cl3 | [CuCl_3]^{2-} | Cu1 Cl*3 | 5.7 | r
  Cu1Br2 | [CuBr_2]^- | Cu1 Br*2 | 5.89 | r
  Cu1I2 | [CuI_2]^- | Cu1 I*2 | 8.85 | r
  PbCl | [PbCl]^+ | Pb Cl | 1.62 | r
  PbCl2q | [PbCl_2] | Pb Cl*2 | 2.44 | r
  PbCl4 | [PbCl_4]^{2-} | Pb Cl*4 | 1.60 | r
  PbI | [PbI]^+ | Pb I | 2.00 | r
  PbI3 | [PbI_3]^- | Pb I*3 | 3.92 | r
  PbI4 | [PbI_4]^{2-} | Pb I*4 | 4.47 | r
  HgCl | [HgCl]^+ | Hg Cl | 6.74 | r
  HgCl2 | HgCl_2 | Hg Cl*2 | 13.22 | r
  HgCl3 | [HgCl_3]^- | Hg Cl*3 | 14.07 | r
  HgCl4 | [HgCl_4]^{2-} | Hg Cl*4 | 15.07 | r
  HgBr2 | HgBr_2 | Hg Br*2 | 17.32 | r
  HgBr4 | [HgBr_4]^{2-} | Hg Br*4 | 21.00 | r
  HgI | [HgI]^+ | Hg I | 12.87 | r
  HgI2q | [HgI_2] | Hg I*2 | 23.82 | r
  HgI3 | [HgI_3]^- | Hg I*3 | 27.60 | r
  HgI4 | [HgI_4]^{2-} | Hg I*4 | 29.83 | b
  CdCl | [CdCl]^+ | Cd Cl | 1.95 | r
  CdCl2q | [CdCl_2] | Cd Cl*2 | 2.50 | r
  CdCl3 | [CdCl_3]^- | Cd Cl*3 | 2.60 | r
  CdCl4 | [CdCl_4]^{2-} | Cd Cl*4 | 2.80 | r
  CdI4 | [CdI_4]^{2-} | Cd I*4 | 5.41 | r
  ZnCl | [ZnCl]^+ | Zn Cl | 0.43 | r
  SnCl | [SnCl]^+ | Sn2 Cl | 1.51 | r
  SnCl3 | [SnCl_3]^- | Sn2 Cl*3 | 2.03 | r
  SnCl6 | [SnCl_6]^{2-} | Sn4 Cl*6 | 5.0 | s
  BiCl2 | [BiCl_2]^+ | Bi Cl*2 | 4.7 | r
  BiCl4 | [BiCl_4]^- | Bi Cl*4 | 5.6 | r
  BiI4 | [BiI_4]^- | Bi I*4 | 14.95 | r
  I3 | I_3^- | I I2 | 2.85 | r | "lump":1
  FeF1 | [FeF]^{2+} | Fe3 F | 5.28 | r
  FeF2 | [FeF_2]^+ | Fe3 F*2 | 9.30 | r
  FeF3 | [FeF_3] | Fe3 F*3 | 12.06 | r
  FeF5 | [FeF_5]^{2-} | Fe3 F*5 | 15.77 | r
  FeF6 | [FeF_6]^{3-} | Fe3 F*6 | 16.1 | s
  AlF1 | [AlF]^{2+} | Al F | 6.10 | r
  AlF2 | [AlF_2]^+ | Al F*2 | 11.15 | r
  AlF3 | [AlF_3] | Al F*3 | 15.00 | r
  AlF4 | [AlF_4]^- | Al F*4 | 17.75 | r
  AlF6 | [AlF_6]^{3-} | Al F*6 | 19.84 | r
  // thiocyanate, thiosulfate, acetate, oxalate, carbonate, phosphate
  FeSCN | [Fe(SCN)]^{2+} | Fe3 SCN | 2.95 | r
  FeSCN2 | [Fe(SCN)_2]^+ | Fe3 SCN*2 | 4.64 | r
  FeSCN3 | [Fe(SCN)_3] | Fe3 SCN*3 | 5.0 | r
  AgSCN2 | [Ag(SCN)_2]^- | Ag SCN*2 | 7.57 | r
  AgSCN4 | [Ag(SCN)_4]^{3-} | Ag SCN*4 | 10.08 | r
  CoSCN | [Co(SCN)]^+ | Co2 SCN | 1.0 | r
  CoSCN4 | [Co(SCN)_4]^{2-} | Co2 SCN*4 Ace | 3.0 | s
  HgSCN4 | [Hg(SCN)_4]^{2-} | Hg SCN*4 | 21.23 | r
  Cu1SCN2 | [Cu(SCN)_2]^- | Cu1 SCN*2 | 11.0 | r
  AgS2 | [Ag(S_2O_3)]^- | Ag S2O3 | 8.82 | b
  AgS2S2 | [Ag(S_2O_3)_2]^{3-} | Ag S2O3*2 | 13.46 | b
  Cu1S2 | [Cu(S_2O_3)_2]^{3-} | Cu1 S2O3*2 | 12.22 | r
  HgS2S2 | [Hg(S_2O_3)_2]^{2-} | Hg S2O3*2 | 29.44 | r
  PbS2S2 | [Pb(S_2O_3)_2]^{2-} | Pb S2O3*2 | 5.13 | r
  CdS2S2 | [Cd(S_2O_3)_2]^{2-} | Cd S2O3*2 | 6.44 | r
  PbAc | [Pb(Ac)]^+ | Pb Ac | 2.20 | r
  PbAc2 | Pb(Ac)_2 | Pb Ac*2 | 3.60 | r
  CuAc | [Cu(Ac)]^+ | Cu Ac | 2.16 | r
  FeAc | [Fe(Ac)]^{2+} | Fe3 Ac | 3.2 | r
  FeAc2 | [Fe(Ac)_2]^+ | Fe3 Ac*2 | 5.4 | r
  FeOx3 | [Fe(C_2O_4)_3]^{3-} | Fe3 Ox*3 | 20.2 | r
  FeOx2 | [Fe(C_2O_4)_2]^- | Fe3 Ox*2 | 16.2 | r
  FeOx1 | [Fe(C_2O_4)]^+ | Fe3 Ox | 9.4 | r
  AlOx1 | [Al(C_2O_4)]^+ | Al Ox | 7.26 | r
  AlOx2 | [Al(C_2O_4)_2]^- | Al Ox*2 | 13.0 | r
  AlOx3 | [Al(C_2O_4)_3]^{3-} | Al Ox*3 | 16.3 | r
  CuOx2 | [Cu(C_2O_4)_2]^{2-} | Cu Ox*2 | 8.5 | r
  MnOx2 | [Mn(C_2O_4)_2]^{2-} | Mn2 Ox*2 | 5.80 | r
  MgOx | [Mg(C_2O_4)] | Mg Ox | 2.76 | r
  ZnOx2 | [Zn(C_2O_4)_2]^{2-} | Zn Ox*2 | 7.60 | r
  NiOx2 | [Ni(C_2O_4)_2]^{2-} | Ni Ox*2 | 7.64 | r
  CoOx2 | [Co(C_2O_4)_2]^{2-} | Co2 Ox*2 | 6.7 | r
  CuCO3q | [CuCO_3] | Cu CO3 | 6.7 | r
  CuCO32 | [Cu(CO_3)_2]^{2-} | Cu CO3*2 | 9.8 | r
  FeHPO4 | [Fe(HPO_4)]^+ | Fe3 H PO4 | 21.0 | r
  FeH2PO4 | [Fe(H_2PO_4)]^{2+} | Fe3 H*2 PO4 | 23.3 | r
  FeHPO42 | [Fe(HPO_4)_2]^- | Fe3 H*2 PO4*2 | 43.2 | s
  FeH2PO42 | [Fe(H_2PO_4)_2]^+ | Fe3 H*4 PO4*2 | 48.0 | s
  // sulfide complexes
  HgS2 | [HgS_2]^{2-} | Hg S*2 | 53.0 | r
  // EDTA
  MgY | MgY^{2-} | Mg Y | 8.70 | b
  CaY | CaY^{2-} | Ca Y | 10.69 | b
  BaY | BaY^{2-} | Ba Y | 7.86 | r
  SrY | SrY^{2-} | Sr Y | 8.73 | r
  MnY | MnY^{2-} | Mn2 Y | 13.87 | b
  Fe2Y | FeY^{2-} | Fe2 Y | 14.32 | b
  Fe3Y | FeY^- | Fe3 Y | 25.1 | b
  AlY | AlY^- | Al Y | 16.3 | b | "dH":52
  CoY | CoY^{2-} | Co2 Y | 16.31 | r
  NiY | NiY^{2-} | Ni Y | 18.62 | b
  CuY | CuY^{2-} | Cu Y | 18.80 | b
  ZnY | ZnY^{2-} | Zn Y | 16.50 | b
  CdY | CdY^{2-} | Cd Y | 16.46 | b
  HgY | HgY^{2-} | Hg Y | 21.7 | b
  PbY | PbY^{2-} | Pb Y | 18.04 | b
  BiY | BiY^- | Bi Y | 27.94 | b
  AgY | AgY^{3-} | Ag Y | 7.32 | r
  // colour reagents
  FePhen | [Fe(phen)_3]^{2+} | Fe2 Phen*3 | 21.3 | r
  NiPhen | [Ni(phen)_3]^{2+} | Ni Phen*3 | 24.3 | r
  CuPhen | [Cu(phen)_3]^{2+} | Cu Phen*3 | 21.4 | r
  CoPhen | [Co(phen)_3]^{2+} | Co2 Phen*3 | 20.1 | r
  ZnPhen | [Zn(phen)_3]^{2+} | Zn Phen*3 | 17.0 | r
  StI | I_3^-·淀粉 | St I2 I | 9.2 | s | "dH":-70,"lump":1
  StI0 | I_2·淀粉 | St I2 | 3.8 | s | "lump":1
  FeNO | [Fe(NO)]^{2+} | Fe2 NO | 2.65 | r
  // indicators (acid form)
  HPP | H_2In_{酚酞} | H*2 PP | 17.9 | s | "dH":-100
  HMO | HIn_{甲基橙} | H MO | 3.4 | b | "dH":-16.5
  HMR | HIn_{甲基红} | H MR | 5.0 | b | "dH":-7.6
  HBTB | HIn_{溴百里酚蓝} | H BTB | 7.3 | b
  HLit | HIn_{石蕊} | H Lit | 6.5 | s
  HEBT | HIn^{2-} | H EBT | 11.6 | b
  H2EBT | H_2In^- | H*2 EBT | 17.9 | b
  MgEBT | MgIn^- | Mg EBT | 7.0 | b
  CaEBT | CaIn^- | Ca EBT | 5.4 | b
  ZnEBT | ZnIn^- | Zn EBT | 12.9 | r
  PbEBT | PbIn^- | Pb EBT | 13.2 | r
  CuEBT | CuIn^- | Cu EBT | 21.4 | r
  NiEBT | NiIn^- | Ni EBT | 21.0 | s
  CoEBT | CoIn^- | Co2 EBT | 20.0 | r
  AlEBT | AlIn | Al EBT | 19.5 | s
  // carbon tetrachloride layer ("org": the constant is the partition ratio)
  I2o | I_2 | I2 | 1.93 | b | "org":1
  Br2o | Br_2 | Br2 | 1.46 | r | "org":1
  `).map(r => Object.assign({ id: r[0], f: r[1], of: of(r[2]), lg: +r[3], src: r[4] }, ext(r[5])));

  /* ---------- how a species is written in an equation: species | as ----------
     Weak or stepwise complexes are counted as the form the textbook writes, so that the net equation comes out clean. */
  const as = {};
  rows(`
  HSO4 | H SO4
  HF2 | HF F
  HCrO4 | Cr2O7*0.5
  H2CrO4 | Cr2O7*0.5 H
  FeOH | Fe3 H*-1
  FeOH2p | Fe3 H*-2
  Fe2OH2 | Fe3*2 H*-2
  FeIIOH | Fe2 H*-1
  MnOH | Mn2 H*-1
  NiOH | Ni H*-1
  CoOH | Co2 H*-1
  CuOH | Cu H*-1
  Cu2OH2q | Cu*2 H*-2
  AlOH | Al H*-1
  CrOH | Cr3 H*-1
  ZnOH | Zn H*-1
  ZnOH3 | ZnOH4 H
  PbOH | Pb H*-1
  PbOH2q | PbOH3 H
  SnOH | Sn2 H*-1
  CdOH | Cd H*-1
  BiOH | Bi H*-1
  BiOH2 | Bi H*-2
  CuN1 | CuN4 NH3*-3
  CuN2 | CuN4 NH3*-2
  CuN3 | CuN4 NH3*-1
  Cu1N1 | Cu1N2 NH3*-1
  AgN1 | AgN2 NH3*-1
  ZnN1 | ZnN4 NH3*-3
  ZnN2 | ZnN4 NH3*-2
  ZnN3 | ZnN4 NH3*-1
  HgN2 | HgN4 NH3*-2
  CdN1 | CdN4 NH3*-3
  CdN2 | CdN4 NH3*-2
  CdN3 | CdN4 NH3*-1
  NiN1 | NiN6 NH3*-5
  NiN2 | NiN6 NH3*-4
  NiN3 | NiN6 NH3*-3
  NiN4 | NiN6 NH3*-2
  NiN5 | NiN6 NH3*-1
  CoN1 | CoN6 NH3*-5
  CoN2 | CoN6 NH3*-4
  CoN3 | CoN6 NH3*-3
  CoN4 | CoN6 NH3*-2
  CoN5 | CoN6 NH3*-1
  AgClq | Ag Cl
  AgI3 | AgI2 I
  FeCl | Fe3 Cl
  FeCl2 | Fe3 Cl*2
  FeCl4 | Fe3 Cl*4
  PbCl | Pb Cl
  PbCl2q | Pb Cl*2
  PbCl4 | Pb Cl*4
  PbI | Pb I
  PbI3 | PbI4 I*-1
  HgCl | HgCl2 Cl*-1
  HgCl3 | HgCl2 Cl
  HgCl4 | HgCl2 Cl*2
  CoSb | CoS
  Cu1Cl3 | Cu1Cl2 Cl
  NiSb | NiS
  MgL | MgOH2*2 Mgn
  HgOH2q | Hg H*-2
  HgI | Hg I
  HgI3 | HgI4 I*-1
  CdCl | Cd Cl
  CdCl2q | Cd Cl*2
  CdCl3 | Cd Cl*3
  CdCl4 | Cd Cl*4
  ZnCl | Zn Cl
  SnCl | Sn2 Cl
  SnCl3 | Sn2 Cl*3
  SnCl6 | Sn4 Cl*6
  BiCl2 | Bi Cl*2
  BiCl4 | Bi Cl*4
  FeF1 | FeF6 F*-5
  FeF2 | FeF6 F*-4
  FeF3 | FeF6 F*-3
  FeF5 | FeF6 F*-1
  AlF1 | AlF6 F*-5
  AlF2 | AlF6 F*-4
  AlF3 | AlF6 F*-3
  AlF4 | AlF6 F*-2
  FeSCN2 | FeSCN SCN
  FeSCN3 | FeSCN SCN*2
  CoSCN | Co2 SCN
  AgSCN4 | AgSCN2 SCN*2
  AgS2 | AgS2S2 S2O3*-1
  PbAc | Pb Ac
  PbAc2 | Pb Ac*2
  CuAc | Cu Ac
  FeAc | Fe3 Ac
  FeAc2 | Fe3 Ac*2
  FeOx1 | FeOx3 Ox*-2
  FeOx2 | FeOx3 Ox*-1
  AlOx1 | AlOx3 Ox*-2
  AlOx2 | AlOx3 Ox*-1
  MgOx | Mg Ox
  CuCO3q | CuCO32 CO3*-1
  FeH2PO4 | FeHPO4 H
  FeH2PO42 | FeHPO42 H*2
  H3Y | H2Y H
  H4Y | H2Y H*2
  H5Y | H2Y H*3
  H6Y | H2Y H*4
  `).forEach(q => { as[q[0]] = of(q[1]); });

  /* ---------- solids: id | formula | made of | pKsp | src | colour | colour name | look | extras ----------
     pKsp is for the dissolution into the listed components. "hot": only forms from this temperature on. */
  const solid = rows(`
  AgCl | AgCl | Ag Cl | 9.752 | b | 243,243,246 | 白色 | 凝乳状
  AgBr | AgBr | Ag Br | 12.272 | b | 243,236,196 | 淡黄色 | 凝乳状
  AgI | AgI | Ag I | 16.070 | b | 236,217,96 | 黄色 | 凝乳状
  AgSCN | AgSCN | Ag SCN | 11.987 | b | 246,246,244 | 白色 | 凝乳状
  Ag2CrO4 | Ag_2CrO_4 | Ag*2 CrO4 | 11.951 | b | 158,52,30 | 砖红色 | 
  Ag2O | Ag_2O | Ag*2 OH*2 | 15.40 | b | 66,46,38 | 棕黑色 | | "phmin":8.8,"bar":{"PO4":[0.003,12.9],"CO3":[0.003,12]}
  Ag2S | Ag_2S | Ag*2 S | 49.201 | b | 26,23,22 | 黑色 | 
  Ag2CO3 | Ag_2CO_3 | Ag*2 CO3 | 11.073 | r | 243,241,222 | 白色 | 
  Ag3PO4 | Ag_3PO_4 | Ag*3 PO4 | 16.051 | r | 243,209,60 | 黄色 | 
  Ag2SO4 | Ag_2SO_4 | Ag*2 SO4 | 4.921 | r | 248,248,248 | 白色 | 晶形
  Ag2Ox | Ag_2C_2O_4 | Ag*2 Ox | 11.268 | r | 248,248,246 | 白色 | 
  AgAc | AgAc | Ag Ac | 2.712 | r | 248,248,248 | 白色 | 晶形
  Ag2SO3 | Ag_2SO_3 | Ag*2 SO3 | 13.82 | r | 247,247,244 | 白色 | 
  Ag2S2O3 | Ag_2S_2O_3 | Ag*2 S2O3 | 13.0 | s | 240,234,208 | 白色 | 
  Ag4FC | Ag_4[Fe(CN)_6] | Ag*4 FC2 | 40.81 | r | 246,246,240 | 白色 | 
  Ag3FC | Ag_3[Fe(CN)_6] | Ag*3 FC3 | 24.0 | s | 212,108,42 | 橙红色 | 
  AgIO3 | AgIO_3 | Ag IO3 | 7.499 | r | 248,248,248 | 白色 | 
  AgBrO3 | AgBrO_3 | Ag BrO3 | 4.270 | r | 248,248,246 | 白色 | 
  AgNO2 | AgNO_2 | Ag NO2 | 3.22 | r | 245,240,205 | 淡黄色 | 晶形
  BaSO4 | BaSO_4 | Ba SO4 | 9.967 | b | 251,251,253 | 白色 | 细晶形
  BaCO3 | BaCO_3 | Ba CO3 | 8.588 | b | 250,250,250 | 白色 | 
  BaCrO4 | BaCrO_4 | Ba CrO4 | 9.932 | b | 250,226,92 | 柠檬黄色 | 
  BaOx | BaC_2O_4 | Ba Ox | 6.796 | r | 250,250,250 | 白色 | 晶形
  BaSO3 | BaSO_3 | Ba SO3 | 9.301 | r | 250,250,250 | 白色 | 
  BaS2O3 | BaS_2O_3 | Ba S2O3 | 4.796 | r | 250,250,250 | 白色 | 晶形
  Ba3P | Ba_3(PO_4)_2 | Ba*3 PO4*2 | 22.47 | r | 250,250,250 | 白色 | 
  BaHPO4 | BaHPO_4 | Ba H PO4 | 19.16 | r | 250,250,250 | 白色 |  | "phmin":5
  BaF2 | BaF_2 | Ba F*2 | 6.735 | r | 250,250,250 | 白色 | 
  BaIO3 | Ba(IO_3)_2 | Ba IO3*2 | 8.397 | r | 250,250,250 | 白色 | 
  BaSiO3 | BaSiO_3 | Ba SiO3 | 7.5 | s | 250,250,250 | 白色 | 
  CaCO3 | CaCO_3 | Ca CO3 | 8.474 | b | 251,251,251 | 白色 | 
  SrCO3 | SrCO_3 | Sr CO3 | 9.252 | b | 250,250,250 | 白色 | 
  SrSO4 | SrSO_4 | Sr SO4 | 6.463 | b | 250,250,251 | 白色 | 细晶形
  SrCrO4 | SrCrO_4 | Sr CrO4 | 4.66 | r | 250,222,96 | 黄色 | 
  SrOx | SrC_2O_4 | Sr Ox | 7.30 | r | 250,250,250 | 白色 | 晶形
  SrF2 | SrF_2 | Sr F*2 | 8.36 | r | 250,250,250 | 白色 | 
  Sr3P | Sr_3(PO_4)_2 | Sr*3 PO4*2 | 31.0 | r | 250,250,250 | 白色 | | "phmin":6
  CaOx | CaC_2O_4 | Ca Ox | 8.635 | b | 251,251,251 | 白色 | 细晶形
  CaSO4 | CaSO_4 | Ca SO4 | 4.307 | b | 250,250,250 | 白色 | 针状晶体 | "ace":6
  CaF2 | CaF_2 | Ca F*2 | 10.462 | b | 250,250,250 | 白色 | 胶状
  Ca3P | Ca_3(PO_4)_2 | Ca*3 PO4*2 | 32.684 | r | 250,250,250 | 白色 |  | "phmin":4.7
  CaHPO4 | CaHPO_4 | Ca H PO4 | 19.66 | r | 250,250,250 | 白色 |  | "phmin":5
  CaOH2 | Ca(OH)_2 | Ca OH*2 | 5.299 | r | 251,251,251 | 白色 |  | "dH":-17
  CaSO3 | CaSO_3 | Ca SO3 | 6.51 | r | 250,250,250 | 白色 | 
  CaSiO3 | CaSiO_3 | Ca SiO3 | 7.6 | r | 250,250,250 | 白色 | 
  MgOH2 | Mg(OH)_2 | Mg OH*2 | 11.251 | b | 248,249,250 | 白色 | 胶状 | "phmin":9.8,"bar":{"CO3":[0.02,11.5]}
  MgL | Mg(OH)_2·镁试剂 | Mg*2 OH*4 Mgn | 28.0 | s | 96,176,226 | 天蓝色 | 胶状 | "dye":"MgOH2"
  MgCO3b | Mg_2(OH)_2CO_3 | Mg*2 OH*2 CO3 | 18.8 | s | 249,249,250 | 白色 |  | "phmin":9.3,"firm":1,"bar":{"NH3":[0.1,9.6]}
  MgNP | MgNH_4PO_4 | Mg NH3 H PO4 | 21.85 | r | 249,249,250 | 白色 | 晶形
  MgF2 | MgF_2 | Mg F*2 | 10.287 | r | 249,249,250 | 白色 | 胶状
  Mg3P | Mg_3(PO_4)_2 | Mg*3 PO4*2 | 23.98 | r | 249,249,250 | 白色 | 
  AlOH3 | Al(OH)_3 | Al OH*3 | 32.886 | b | 240,243,246 | 白色 | 胶状 | "phmin":3.75,"dH":57
  AlPO4 | AlPO_4 | Al PO4 | 20.007 | r | 246,247,249 | 白色 | 胶状
  AlL | Al(OH)_3·铝试剂 | Al*2 OH*6 Alr | 70.0 | s | 206,52,58 | 红色 | 絮状 | "dye":"AlOH3"
  CrOH3 | Cr(OH)_3 | Cr3 OH*3 | 30.201 | b | 124,152,134 | 灰绿色 | 胶状
  CrPO4 | CrPO_4 | Cr3 PO4 | 22.6 | r | 130,165,140 | 灰绿色 | 
  MnOH2 | Mn(OH)_2 | Mn2 OH*2 | 12.721 | r | 247,240,230 | 白色 | 絮状
  MnS | MnS | Mn2 S | 12.602 | b | 238,192,164 | 肉色 | 
  MnCO3 | MnCO_3 | Mn2 CO3 | 10.650 | r | 246,236,228 | 白色 | 
  Mn3P | Mn_3(PO_4)_2 | Mn2*3 PO4*2 | 22.0 | s | 246,240,236 | 白色 | 
  FeOH2 | Fe(OH)_2 | Fe2 OH*2 | 16.312 | b | 220,230,212 | 白色 | 絮状
  FeS | FeS | Fe2 S | 17.201 | b | 30,27,26 | 黑色 | 
  Fe2S3 | Fe_2S_3 | Fe3*2 S*3 | 88 | r | 30,27,26 | 黑色 |  | "phmin":6.5,"firm":1
  FeCO3 | FeCO_3 | Fe2 CO3 | 10.504 | r | 232,236,226 | 灰白色 | 
  FeOx | FeC_2O_4 | Fe2 Ox | 6.5 | r | 236,214,84 | 黄色 | 细晶形
  Fe3P | Fe_3(PO_4)_2 | Fe2*3 PO4*2 | 36.0 | r | 222,232,232 | 灰白色 | 
  FeOH3 | Fe(OH)_3 | Fe3 OH*3 | 38.554 | b | 152,62,26 | 红棕色 | 絮状 | "phmin":2.2,"hyd":1,"bar":{"F":[0.02,7.5],"SO4":[0.02,2.7]},"dH":84
  FePO4 | FePO_4 | Fe3 PO4 | 15.004 | r | 243,232,196 | 浅黄色 | 
  PB | KFe[Fe(CN)_6] | K Fe3 FC2 | 15.0 | s | 18,46,116 | 深蓝色 | 
  TB | KFe[Fe(CN)_6] | K Fe2 FC3 | 13.0 | s | 18,46,116 | 深蓝色 | 
  FeFC | K_2Fe[Fe(CN)_6] | K*2 Fe2 FC2 | 14.0 | s | 206,222,236 | 白色 | 
  CoOH2 | Co(OH)_2 | Co2 OH*2 | 14.228 | b | 224,146,166 | 粉红色 | 
  CoS | CoS | Co2 S | 20.398 | b | 28,26,28 | 黑色 | 
  CoSb | CoS | Co2 S | 24.7 | r | 28,26,28 | 黑色 |  | "aged":"CoS"
  CoCO3 | CoCO_3 | Co2 CO3 | 12.85 | r | 206,130,166 | 桃红色 | 
  CoOH3 | Co(OH)_3 | Co3 OH*3 | 43.80 | r | 88,54,36 | 棕褐色 | 
  CoHgSCN | Co[Hg(SCN)_4] | Co2 Hg SCN*4 | 26.5 | s | 44,70,158 | 蓝色 | 晶形
  Co3P | Co_3(PO_4)_2 | Co2*3 PO4*2 | 34.69 | r | 154,100,186 | 紫色 | 
  CoOx | CoC_2O_4 | Co2 Ox | 7.2 | s | 232,170,180 | 粉红色 | 
  Co2FC | Co_2[Fe(CN)_6] | Co2*2 FC2 | 14.74 | r | 110,150,120 | 灰绿色 | 
  Co3FC | Co_3[Fe(CN)_6]_2 | Co2*3 FC3*2 | 22.0 | s | 122,40,48 | 暗红色 | 
  NiOH2 | Ni(OH)_2 | Ni OH*2 | 15.261 | b | 152,206,150 | 浅绿色 | 絮状 | "dH":25
  NiOH3 | Ni(OH)_3 | Ni3 OH*3 | 42.2 | s | 32,28,30 | 黑色 | 
  NiS | NiS | Ni S | 18.495 | b | 28,27,26 | 黑色 | 
  NiSb | NiS | Ni S | 25.0 | r | 28,27,26 | 黑色 |  | "aged":"NiS"
  NiCO3 | NiCO_3 | Ni CO3 | 6.848 | r | 170,214,160 | 浅绿色 | 
  Ni3P | Ni_3(PO_4)_2 | Ni*3 PO4*2 | 31.32 | r | 168,212,160 | 浅绿色 | 
  NiOx | NiC_2O_4 | Ni Ox | 9.4 | r | 178,216,196 | 浅绿色 | 
  Ni2FC | Ni_2[Fe(CN)_6] | Ni*2 FC2 | 14.89 | r | 190,214,180 | 浅绿色 | 
  Ni3FC | Ni_3[Fe(CN)_6]_2 | Ni*3 FC3*2 | 22.0 | s | 190,160,80 | 黄棕色 | 
  NiDmg | Ni(Hdmg)_2 | Ni Dmg*2 H*-2 | 2.05 | r | 212,36,62 | 鲜红色 | 絮状
  CuOH2 | Cu(OH)_2 | Cu OH*2 | 19.658 | b | 122,190,224 | 浅蓝色 | 絮状 | "dH":58
  CuO | CuO | Cu OH*2 | 19.70 | s | 34,28,28 | 黑色 |  | "hot":75,"dH":47
  CuS | CuS | Cu S | 35.201 | b | 24,22,24 | 黑色 | 
  CuCO3b | Cu_2(OH)_2CO_3 | Cu*2 OH*2 CO3 | 33.78 | r | 106,184,172 | 蓝绿色 | 
  CuI | CuI | Cu1 I | 11.896 | b | 242,238,228 | 白色 | 
  CuSCN | CuSCN | Cu1 SCN | 12.752 | r | 246,246,244 | 白色 | 
  CuCl | CuCl | Cu1 Cl | 6.764 | b | 246,247,245 | 白色 | 
  CuBr | CuBr | Cu1 Br | 8.20 | r | 244,242,228 | 白色 | 
  Cu2O | Cu_2O | Cu1*2 OH*2 | 29.4 | r | 172,54,36 | 红色 | 
  Cu2S | Cu_2S | Cu1*2 S | 47.6 | r | 26,24,26 | 黑色 | 
  Cu3P | Cu_3(PO_4)_2 | Cu*3 PO4*2 | 36.854 | r | 120,188,220 | 浅蓝色 | 
  CuOx | CuC_2O_4 | Cu Ox | 9.353 | r | 152,204,228 | 浅蓝色 | 
  CuCrO4 | CuCrO_4 | Cu CrO4 | 5.44 | r | 150,92,44 | 棕黄色 | 
  Cu2FC | Cu_2[Fe(CN)_6] | Cu*2 FC2 | 15.886 | r | 138,46,36 | 红棕色 | 胶状
  Cu3FC | Cu_3[Fe(CN)_6]_2 | Cu*3 FC3*2 | 24.0 | s | 168,166,64 | 黄绿色 | 
  ZnOH2 | Zn(OH)_2 | Zn OH*2 | 16.921 | b | 246,247,249 | 白色 | 胶状 | "dH":62
  ZnS | ZnS | Zn S | 21.602 | b | 248,248,246 | 白色 |  | "phmin":0.8,"late":1
  ZnHgSCN | Zn[Hg(SCN)_4] | Zn Hg SCN*4 | 28.0 | s | 250,250,250 | 白色 | 细晶形
  ZnCO3b | Zn_2(OH)_2CO_3 | Zn*2 OH*2 CO3 | 27.8 | s | 248,248,248 | 白色 | 
  Zn3P | Zn_3(PO_4)_2 | Zn*3 PO4*2 | 32.05 | r | 248,248,248 | 白色 | 
  ZnOx | ZnC_2O_4 | Zn Ox | 7.57 | r | 248,248,248 | 白色 | 
  Zn2FC | Zn_2[Fe(CN)_6] | Zn*2 FC2 | 15.39 | r | 244,246,240 | 白色 | 
  Zn3FC | Zn_3[Fe(CN)_6]_2 | Zn*3 FC3*2 | 22.0 | s | 226,176,84 | 黄橙色 | 
  CdOH2 | Cd(OH)_2 | Cd OH*2 | 14.143 | b | 247,248,249 | 白色 | 胶状
  CdS | CdS | Cd S | 26.097 | b | 244,186,48 | 黄色 | 
  CdCO3 | CdCO_3 | Cd CO3 | 12.0 | r | 248,248,248 | 白色 | 
  CdOx | CdC_2O_4 | Cd Ox | 7.85 | r | 248,248,248 | 白色 | 
  Cd3P | Cd_3(PO_4)_2 | Cd*3 PO4*2 | 32.6 | r | 248,248,248 | 白色 | 
  Cd2FC | Cd_2[Fe(CN)_6] | Cd*2 FC2 | 16.5 | r | 248,248,244 | 白色 | 
  Cd3FC | Cd_3[Fe(CN)_6]_2 | Cd*3 FC3*2 | 22.0 | s | 238,206,110 | 黄色 | 
  HgO | HgO | Hg OH*2 | 25.52 | r | 238,176,48 | 黄色 | | "dH":87
  HgS | HgS | Hg S | 51.796 | b | 26,22,24 | 黑色 | 
  HgI2 | HgI_2 | Hg I*2 | 28.54 | r | 226,66,34 | 橙红色 | 
  HgNH2Cl | HgNH_2Cl | Hg NH3 Cl H*-1 | 14.3 | s | 249,249,248 | 白色 |  | "bar":{"H":[0.5,99]}
  Nes | Hg_2ONH_2I | Hg*2 NH3 I H*-3 | 24.0 | s | 150,70,30 | 红棕色 | 
  Hg2Cl2 | Hg_2Cl_2 | Hg22 Cl*2 | 17.845 | r | 248,248,248 | 白色 | 
  Hg2Br2 | Hg_2Br_2 | Hg22 Br*2 | 22.19 | r | 246,244,232 | 白色 | 
  Hg2I2 | Hg_2I_2 | Hg22 I*2 | 28.28 | r | 188,186,58 | 黄绿色 | 
  Hg2SO4 | Hg_2SO_4 | Hg22 SO4 | 6.19 | r | 248,248,246 | 白色 | 
  Hg2CO3 | Hg_2CO_3 | Hg22 CO3 | 16.44 | r | 206,190,110 | 黄褐色 | 
  Hg2CrO4 | Hg_2CrO_4 | Hg22 CrO4 | 8.70 | r | 156,70,34 | 棕红色 | 
  Hg2Ox | Hg_2C_2O_4 | Hg22 Ox | 12.76 | r | 248,248,246 | 白色 | 
  Hg2SCN | Hg_2(SCN)_2 | Hg22 SCN*2 | 19.49 | r | 236,236,232 | 白色 | 
  Hg2P | Hg_2HPO_4 | Hg22 H PO4 | 25.06 | r | 248,248,246 | 白色 | 
  PbCl2 | PbCl_2 | Pb Cl*2 | 4.770 | b | 249,249,250 | 白色 | 针状晶体 | "dH":40
  PbBr2 | PbBr_2 | Pb Br*2 | 5.180 | r | 249,249,248 | 白色 | 晶形 | "dH":38
  PbI2 | PbI_2 | Pb I*2 | 8.009 | b | 247,193,26 | 金黄色 | 片状晶体 | "dH":62
  PbF2 | PbF_2 | Pb F*2 | 7.481 | r | 249,249,250 | 白色 | 
  PbSO4 | PbSO_4 | Pb SO4 | 7.597 | b | 249,249,250 | 白色 | 
  PbCrO4 | PbCrO_4 | Pb CrO4 | 12.553 | r | 249,199,36 | 黄色 | 
  PbS | PbS | Pb S | 27.097 | b | 26,24,26 | 黑色 | 
  PbCO3 | PbCO_3 | Pb CO3 | 13.131 | r | 249,249,249 | 白色 | 
  PbCO3b | Pb_2(OH)_2CO_3 | Pb*2 OH*2 CO3 | 34.0 | s | 249,249,249 | 白色 | 
  PbOH2 | Pb(OH)_2 | Pb OH*2 | 14.93 | r | 249,249,249 | 白色 |  | "bar":{"CrO4":[0.004,12.6]}
  PbOx | PbC_2O_4 | Pb Ox | 8.070 | r | 249,249,249 | 白色 | 
  Pb3P | Pb_3(PO_4)_2 | Pb*3 PO4*2 | 42.10 | r | 249,249,249 | 白色 | 
  PbSCN2 | Pb(SCN)_2 | Pb SCN*2 | 4.70 | r | 249,249,249 | 白色 | 晶形
  PbSO3 | PbSO_3 | Pb SO3 | 11.5 | s | 249,249,249 | 白色 | 
  PbS2O3 | PbS_2O_3 | Pb S2O3 | 6.40 | r | 249,249,249 | 白色 | 
  PbIO3 | Pb(IO_3)_2 | Pb IO3*2 | 12.433 | r | 249,249,249 | 白色 | 
  Pb2FC | Pb_2[Fe(CN)_6] | Pb*2 FC2 | 14.46 | r | 247,248,242 | 白色 | 
  PbSiO3 | PbSiO_3 | Pb SiO3 | 12.0 | s | 249,249,249 | 白色 | 
  SnOH2 | Sn(OH)_2 | Sn2 OH*2 | 26.264 | r | 249,249,249 | 白色 | 胶状
  SnS | SnS | Sn2 S | 25.0 | r | 92,54,32 | 棕色 | 
  SnOH4 | Sn(OH)_4 | Sn4 OH*4 | 58.5 | s | 249,249,249 | 白色 | 胶状 | "phmin":1,"firm":1
  SnS2 | SnS_2 | Sn4 S*2 | 55.0 | s | 236,196,58 | 黄色 | 
  BiOH3 | Bi(OH)_3 | Bi OH*3 | 35.5 | r | 249,249,249 | 白色 | 
  BiOCl | BiOCl | Bi OH*2 Cl | 30.745 | r | 250,250,250 | 白色 | 
  Bi2S3 | Bi_2S_3 | Bi*2 S*3 | 97.0 | r | 44,30,28 | 黑褐色 | 
  BiI3 | BiI_3 | Bi I*3 | 18.113 | r | 68,44,38 | 棕黑色 | 
  BiPO4 | BiPO_4 | Bi PO4 | 22.886 | r | 249,249,249 | 白色 | 
  CeOH3 | Ce(OH)_3 | Ce3 OH*3 | 19.80 | r | 247,247,247 | 白色 | 
  CeOH4 | Ce(OH)_4 | Ce4 OH*4 | 47.7 | r | 240,226,120 | 黄色 | 
  H2SiO3s | H_2SiO_3 | H*2 SiO3 | 24.3 | r | 244,246,248 | 白色 | 胶状 | "dH":75
  I2s | I_2 | I2 | 2.876 | r | 44,34,52 | 紫黑色 | 片状晶体 | "lump":1
  KCoN | K_2Na[Co(NO_2)_6] | K*2 Na CoN | 10.66 | r | 250,202,40 | 黄色 | 
  NCoN | (NH_4)_2Na[Co(NO_2)_6] | NH3*2 H*2 Na CoN | 29.9 | r | 250,202,40 | 黄色 | 
  `).map(r => Object.assign({ id: r[0], f: r[1], of: of(r[2]), pK: +r[3], src: r[4], rgb: rgb(r[5]), cn: r[6], look: r[7] || '' }, ext(r[8])));

  /* ---------- gases: id | formula | dissolved species | mol/L dissolved at 100 kPa | smell | extras ---------- */
  const gas = rows(`
  CO2g | CO_2 | H2CO3 | 0.034 | | "dH":-20,"boil":2e-5
  SO2g | SO_2 | H2SO3 | 1.3 | 刺激性气味 | "dH":-26,"nose":0.003,"boil":0.03,"boilT":55
  H2Sg | H_2S | H2S | 0.10 | 臭鸡蛋气味 | "dH":-19,"nose":0.0015,"boil":0.004,"boilT":55
  H2g | H_2 | H2 | 7.8e-4 | | "say":"冒出气泡，是能点燃的氢气"
  O2g | O_2 | O2 | 1.26e-3 | | "say":"冒出气泡，能让带火星的木条复燃"
  Cl2g | Cl_2 | Cl2 | 0.092 | 刺激性气味 | "nose":0.003,"boil":0.01,"boilT":55,"rgb":[196,206,92],"cn":"黄绿色"
  NOg | NO | NO | 1.9e-3 | | "boil":2e-5,"boilT":60,"say":"冒出无色气体，到管口遇空气变成红棕色"
  NO2gg | NO_2 | NO2g | 0.012 | 刺激性气味 | "nose":0.001,"rgb":[150,66,20],"cn":"红棕色"
  NH3g | NH_3 | NH3 | 58 | 刺激性气味 | "dH":-34,"nose":0.05,"boil":0.05
  N2g | N_2 | N2 | 6.1e-4 | | "say":"冒出无色无味的气泡"
  HAcg | CH_3COOH | HAc | 1000 | 醋味 | "nose":0.05,"noseT":50
  I2g | I_2 | I2 | 50 | | "boil":4e-4,"say":"冒出紫色的碘蒸气"
  `).map(r => Object.assign({ id: r[0], f: r[1], sp: r[2], sat: +r[3], smell: r[4] || '' }, ext(r[5])));

  /* ---------- half reactions: id | oxidised side | reduced side | n | H+ taken up | E°/V | src ----------
     written with the species of the usual tables; the engine converts them to components. */
  const couple = rows(`
  S2O8/SO4 | S2O8 | SO4*2 | 2 | 0 | 2.01 | b
  Co3/Co2 | Co3 | Co2 | 1 | 0 | 1.92 | b
  BiO3/Bi | BiO3 | Bi Na | 2 | 6 | 1.80 | b
  H2O2/H2O | H2O2 | | 2 | 2 | 1.763 | b
  MnO4/MnO2 | MnO4 | MnO2 | 3 | 4 | 1.695 | b
  HClO/Cl2 | HClO*2 | Cl2 | 2 | 2 | 1.63 | b
  Ce4/Ce3 | Ce4 | Ce3 | 1 | 0 | 1.61 | b
  Fer3/Fer2 | Fer3 | Fer2 | 1 | 0 | 1.06 | r
  MnO4/Mn2 | MnO4 | Mn2 | 5 | 8 | 1.51 | b
  BrO3/Br2 | BrO3*2 | Br2 | 10 | 12 | 1.52 | r
  PbO2/Pb2 | PbO2 | Pb | 2 | 4 | 1.455 | b
  Cl2/Cl | Cl2 | Cl*2 | 2 | 0 | 1.358 | b
  Cr2O7/Cr3 | Cr2O7 | Cr3*2 | 6 | 14 | 1.33 | b
  MnO2/Mn2 | MnO2 | Mn2 | 2 | 4 | 1.23 | b
  O2/H2O | O2 | | 4 | 4 | 1.229 | b
  IO3/I2 | IO3*2 | I2 | 10 | 12 | 1.20 | b
  Br2/Br | Br2 | Br*2 | 2 | 0 | 1.066 | b
  HNO2/NO | HNO2 | NO | 1 | 1 | 0.983 | b
  NO2/HNO2 | NO2g | HNO2 | 1 | 1 | 1.07 | r
  NO3/NH4 | NO3 | NH4 | 8 | 10 | 0.88 | r
  HClO/Cl | HClO | Cl | 2 | 1 | 1.494 | r
  ClO3/Cl2 | ClO3*2 | Cl2 | 10 | 12 | 1.47 | r
  SO4/S | SO4 | S0 | 6 | 8 | 0.357 | r
  SO4/H2S | SO4 | H2S | 8 | 10 | 0.303 | r
  ClO3/HClO | ClO3 | HClO | 4 | 5 | 1.43 | r
  Ni3/Ni2 | Ni3 | Ni | 1 | 0 | 2.08 | s
  NO3/NO | NO3 | NO | 3 | 4 | 0.957 | b
  NO3/HNO2 | NO3 | HNO2 | 2 | 3 | 0.934 | r
  Hg2/Hg22 | Hg*2 | Hg22 | 2 | 0 | 0.920 | b
  NO3/NO2 | NO3 | NO2g | 1 | 2 | 0.80 | r
  Ag/Ag0 | Ag | Ag0 | 1 | 0 | 0.7996 | b
  Hg22/Hg0 | Hg22 | Hg0*2 | 2 | 0 | 0.797 | b
  Fe3/Fe2 | Fe3 | Fe2 | 1 | 0 | 0.771 | b
  O2/H2O2 | O2 | H2O2 | 2 | 2 | 0.695 | b
  MnO4/MnO42 | MnO4 | MnO42 | 1 | 0 | 0.564 | b
  MnO42/MnO2 | MnO42 | MnO2 | 2 | 4 | 2.26 | b
  I2/I | I2 | I*2 | 2 | 0 | 0.5355 | b
  Cu1/Cu0 | Cu1 | Cu0 | 1 | 0 | 0.521 | b
  S2O3/S | S2O3 | S0*2 | 4 | 6 | 0.50 | b
  H2SO3/S | H2SO3 | S0 | 4 | 4 | 0.45 | b
  H2SO3/S2O3 | H2SO3*2 | S2O3 | 4 | 2 | 0.40 | b
  FC3/FC2 | FC3 | FC2 | 1 | 0 | 0.357 | b
  Cu2/Cu0 | Cu | Cu0 | 2 | 0 | 0.337 | b
  Bi3/Bi0 | Bi | Bi0 | 3 | 0 | 0.308 | r
  SO4/S2O3 | SO4*2 | S2O3 | 8 | 10 | 0.29 | r
  SO4/H2SO3 | SO4 | H2SO3 | 2 | 4 | 0.172 | b
  Sn4/Sn2 | Sn4 | Sn2 | 2 | 0 | 0.154 | b
  Cu2/Cu1 | Cu | Cu1 | 1 | 0 | 0.153 | b
  S/H2S | S0 | H2S | 2 | 2 | 0.142 | b
  CoA3/CoA2 | CoA3 | CoN6 | 1 | 0 | 0.14 | r
  S4O6/S2O3 | S4O6 | S2O3*2 | 2 | 0 | 0.08 | b
  H/H2 | | H2 | 2 | 2 | 0 | b
  Pb2/Pb0 | Pb | Pb0 | 2 | 0 | -0.126 | b
  Sn2/Sn0 | Sn2 | Sn0 | 2 | 0 | -0.136 | b
  Cd2/Cd0 | Cd | Cd0 | 2 | 0 | -0.403 | b
  Fe2/Fe0 | Fe2 | Fe0 | 2 | 0 | -0.440 | b
  CO2/H2Ox | H2CO3*2 | H2Ox | 2 | 2 | -0.49 | b
  Zn2/Zn0 | Zn | Zn0 | 2 | 0 | -0.763 | b
  Al3/Al0 | Al | Al0 | 3 | 0 | -1.66 | b
  Mg2/Mg0 | Mg | Mg0 | 2 | 0 | -2.37 | b
  `).map(r => ({ id: r[0], ox: of(r[1]), red: of(r[2]), n: +r[3], h: +r[4], E0: +r[5], src: r[6] }));

  /* ---------- which pairs react at a useful speed: oxidant couple | reductant couples ----------
     A constant says how far, never how fast, so this list is by hand. A pair that is missing does not react on this bench.
     Conditions in {}: heat, ph:[lo,hi], min:{component: mol/L}, cat:{component: mol/L}, slow: seconds until it shows. */
  const rx = {};
  rows(`
  MnO4/Mn2 | Fe3/Fe2 {"ph":[-2,4]} ; I2/I {"ph":[-2,4]} ; Br2/Br {"ph":[-2,1.5]} ; O2/H2O2 {"ph":[-2,4]} ; SO4/H2SO3 {"ph":[-2,4]} ; S/H2S {"ph":[-2,4]} ; Sn4/Sn2 {"ph":[-2,4]} ; FC3/FC2 {"ph":[-2,4]} ; NO3/HNO2 {"ph":[-2,4]} ; SO4/S2O3 {"ph":[-2,4]} ; CO2/H2Ox {"ph":[-2,4],"heat":1,"min":{"Mn2":2e-6}} ; CO2/H2Ox {"ph":[-2,4],"heat":1,"lag":20} ; CO2/H2Ox {"ph":[-2,4],"slow":60} ; Cl2/Cl {"ph":[-2,0.5],"heat":1} ; Cl2/Cl {"ph":[-2,-0.6]} ; Fer3/Fer2 {"ph":[-2,2],"last":1} ; O2/H2O {"ph":[-2,1],"heat":1,"lag":90,"max":{"S2O8":1e-5}}
  MnO4/MnO2 | SO4/H2SO3 {"ph":[4,13]} ; O2/H2O2 {"ph":[4,14.5]} ; I2/I {"ph":[4,12]} ; Fe3/Fe2 {"ph":[4,14.5]} ; MnO2/Mn2 {"ph":[1.5,14.5]} ; MnO2/Mn2 {"ph":[-2,1.5],"min":{"Mn2":0.02},"slow":10} ; CO2/H2Ox {"ph":[4,10],"heat":1} ; SO4/S2O3 {"ph":[4,13]} ; S/H2S {"ph":[4,14.5]} ; Sn4/Sn2 {"ph":[4,14.5]} ; FC3/FC2 {"ph":[4,8]} ; NO3/HNO2 {"ph":[4,6]} ; Co3/Co2 {"ph":[8,14.5]} ; Cr2O7/Cr3 {"ph":[9,14.5]}
  MnO4/MnO42 | SO4/H2SO3 {"ph":[13,15]} ; SO4/S2O3 {"ph":[13,15]}
  MnO42/MnO2 | MnO4/MnO42 {"ph":[-2,13.3]} ; SO4/H2SO3 {"ph":[-2,13]} ; SO4/H2SO3 {"ph":[13,15],"slow":40} ; O2/H2O2 1
  Cr2O7/Cr3 | Fe3/Fe2 {"ph":[-2,3]} ; I2/I {"ph":[-2,2.5],"slow":4} ; SO4/H2SO3 {"ph":[-2,4]} ; S/H2S {"ph":[-2,4]} ; Sn4/Sn2 {"ph":[-2,4]} ; FC3/FC2 {"ph":[-2,2]} ; Cl2/Cl {"ph":[-2,-0.4],"heat":1} ; SO4/S2O3 {"ph":[-2,2]} ; Fer3/Fer2 {"ph":[-2,1],"last":1} ; Br2/Br {"ph":[-2,0.7],"slow":6} ; NO3/HNO2 {"ph":[-2,3],"heat":1} ; CO2/H2Ox {"ph":[-2,2],"heat":1}
  Ce4/Ce3 | Fe3/Fe2 1 ; I2/I 1 ; SO4/H2SO3 1 ; Sn4/Sn2 1 ; O2/H2O2 1 ; FC3/FC2 1 ; CO2/H2Ox {"heat":1} ; NO3/HNO2 1 ; SO4/S2O3 1 ; S/H2S 1 ; Fer3/Fer2 {"last":1}
  Fer3/Fer2 | Fe3/Fe2 {"last":2} ; Sn4/Sn2 1 ; SO4/H2SO3 1 ; S4O6/S2O3 1
  H2O2/H2O | I2/I {"ph":[-2,5],"slow":3} ; Cu2/Cu0 {"min":{"NH3":0.5},"slow":4,"cap":0.015} ; Cu2/Cu0 {"ph":[-2,2],"slow":10} ; Fe3/Fe2 1 ; SO4/H2SO3 1 ; SO4/H2S {"with":"PbS","ph":[2,15],"slow":3,"last":-1} ; S/H2S {"no":"PbS"} ; Sn4/Sn2 1 ; Cr2O7/Cr3 {"ph":[9,15]} ; MnO2/Mn2 {"ph":[8,15]} ; Co3/Co2 {"ph":[7,15]} ; CoA3/CoA2 {"ph":[8,15]} ; O2/H2O2 {"cat":{"MnO2":1e-6},"last":1} ; O2/H2O2 {"heat":1,"lag":60} ; O2/H2O2 {"cat":{"Fe3":1e-5},"slow":5,"last":1} ; O2/H2O2 {"ph":[9,15],"slow":40,"last":1} ; FC3/FC2 {"ph":[-2,3]} ; SO4/S2O3 {"slow":6} ; Cu2/Cu0 {"ph":[-2,1],"slow":6}
  HClO/Cl2 | Cl2/Cl {"ph":[-2,3.5]} ; I2/I 1 ; Br2/Br 1 ; Fe3/Fe2 1 ; SO4/H2SO3 1 ; S/H2S 1 ; Sn4/Sn2 1 ; O2/H2O2 1 ; MnO2/Mn2 {"ph":[7,15]} ; Co3/Co2 {"ph":[7,15]} ; CoA3/CoA2 {"ph":[8,15]} ; Cr2O7/Cr3 {"ph":[9,15]} ; SO4/S2O3 1 ; FC3/FC2 1 ; NO3/HNO2 {"ph":[-2,8]} ; PbO2/Pb2 {"ph":[8,15],"heat":1} ; ClO3/Cl2 {"ph":[9,15],"heat":1}
  HClO/Cl | Ni3/Ni2 {"ph":[7,15]} ; SO4/S {"ph":[-2,4],"slow":3} ; ClO3/HClO {"ph":[7.5,15],"heat":1}
  Cl2/Cl | Fe3/Fe2 {"last":-2} ; HClO/Cl2 1 ; ClO3/Cl2 {"ph":[9,15],"heat":1,"last":-1} ; SO4/S {"ph":[-2,4],"last":1} ; Ni3/Ni2 {"ph":[7,15]} ; Br2/Br 1 ; I2/I 1 ; IO3/I2 {"last":-1} ; SO4/H2SO3 1 ; S/H2S 1 ; Sn4/Sn2 1 ; O2/H2O2 1 ; SO4/S2O3 1 ; FC3/FC2 1 ; NO3/HNO2 1 ; Cu2/Cu0 {"slow":4} ; CO2/H2Ox {"heat":1}
  BrO3/Br2 | Br2/Br {"ph":[-2,3.5]} ; I2/I {"ph":[-2,3.5]} ; SO4/H2SO3 {"ph":[-2,5]}
  Br2/Br | BrO3/Br2 {"ph":[8.5,15]} ; I2/I 1 ; Fe3/Fe2 1 ; SO4/H2SO3 1 ; S/H2S 1 ; Sn4/Sn2 1 ; SO4/S2O3 1 ; FC3/FC2 1 ; NO3/HNO2 {"ph":[2,9]} ; O2/H2O2 {"ph":[6,15]} ; Cr2O7/Cr3 {"ph":[9.5,15]} ; Co3/Co2 {"ph":[8,15]} ; MnO2/Mn2 {"ph":[8,15]} ; Ni3/Ni2 {"ph":[8,15]}
  Ni3/Ni2 | Cl2/Cl {"ph":[-2,1]} ; Fe3/Fe2 {"ph":[-2,4]} ; I2/I {"ph":[-2,4]} ; O2/H2O2 {"ph":[-2,5]} ; O2/H2O {"ph":[-2,1],"slow":4} ; SO4/H2SO3 {"ph":[-2,5]}
  I2/I | IO3/I2 {"ph":[8.5,15]} ; S4O6/S2O3 {"ph":[0,11]} ; SO4/S2O3 {"ph":[11,15]} ; SO4/H2SO3 1 ; S/H2S 1 ; Sn4/Sn2 1 ; FC3/FC2 {"ph":[2,15]} ; Fe3/Fe2 1
  IO3/I2 | I2/I {"ph":[-2,7]} ; SO4/H2SO3 {"ph":[-2,7]} ; Sn4/Sn2 {"ph":[-2,3]} ; S/H2S {"ph":[-2,4]} ; Fe3/Fe2 {"ph":[-2,1],"slow":5}
  Fe3/Fe2 | I2/I 1 ; Sn4/Sn2 1 ; S/H2S 1 ; Cu2/Cu0 {"slow":4} ; Fe2/Fe0 {"slow":3} ; SO4/H2SO3 {"slow":3} ; S4O6/S2O3 1 ; Zn2/Zn0 {"slow":2} ; Al3/Al0 {"slow":4} ; Mg2/Mg0 1
  FC3/FC2 | I2/I {"ph":[-2,2]} ; S/H2S {"slow":10} ; Sn4/Sn2 1 ; SO4/H2SO3 {"ph":[7,15]} ; O2/H2O2 {"ph":[9,15]} ; Cr2O7/Cr3 {"ph":[11,15]} ; Co3/Co2 {"ph":[9,15]} ; MnO2/Mn2 {"ph":[9,15]}
  Cu2/Cu1 | I2/I 1 ; S4O6/S2O3 1 ; Cu1/Cu0 {"min":{"Cl":2},"heat":1} ; Cu1/Cu0 {"min":{"Cl":0.5},"slow":20} ; SO4/H2SO3 {"min":{"Cl":0.05},"heat":1} ; Sn4/Sn2 {"min":{"Cl":0.05}}
  Cu1/Cu0 | Cu2/Cu1 1
  Cu2/Cu0 | Zn2/Zn0 {"slow":1} ; Fe2/Fe0 {"slow":2} ; Al3/Al0 {"slow":4,"min":{"Cl":0.05}} ; Mg2/Mg0 {"slow":1} ; Pb2/Pb0 {"slow":3} ; Sn2/Sn0 {"slow":3} ; Cd2/Cd0 {"slow":2}
  Ag/Ag0 | Cu2/Cu0 {"slow":2} ; Zn2/Zn0 {"slow":1} ; Fe2/Fe0 {"slow":2} ; Al3/Al0 {"slow":4} ; Mg2/Mg0 {"slow":1} ; Pb2/Pb0 {"slow":2} ; Sn2/Sn0 {"slow":2} ; Sn4/Sn2 1 ; Fe3/Fe2 {"slow":4} ; Hg2/Hg22 1 ; MnO2/Mn2 {"ph":[8,12]} ; O2/H2O2 {"ph":[7,15]}
  Hg2/Hg22 | Sn4/Sn2 1 ; Cu2/Cu0 {"slow":2} ; Fe2/Fe0 {"slow":2} ; Zn2/Zn0 {"slow":2} ; Hg22/Hg0 {"slow":2} ; Fe3/Fe2 {"slow":5}
  Hg22/Hg0 | Sn4/Sn2 {"slow":2} ; Hg2/Hg22 {"ph":[5,15]} ; Hg2/Hg22 {"min":{"I":1e-4}} ; Hg2/Hg22 {"min":{"S":1e-6}} ; Cu2/Cu0 {"slow":2} ; Zn2/Zn0 {"slow":2} ; Fe2/Fe0 {"slow":2} ; Fe3/Fe2 {"slow":5}
  Bi3/Bi0 | Sn4/Sn2 {"ph":[10,15]} ; Zn2/Zn0 {"slow":2} ; Fe2/Fe0 {"slow":3} ; Mg2/Mg0 {"slow":2}
  S2O3/S | H2SO3/S2O3 {"ph":[-2,3.5],"slow":4}
  H2SO3/S | S/H2S {"ph":[-2,6.5]}
  HNO2/NO | I2/I {"ph":[-2,5.5]} ; Fe3/Fe2 {"ph":[-2,5.5]} ; NO2/HNO2 {"ph":[-2,3],"min":{"NO2":0.02}} ; NO3/HNO2 {"ph":[-2,3.2],"heat":1,"last":1} ; Sn4/Sn2 {"ph":[-2,3]} ; SO4/H2SO3 {"ph":[-2,5]} ; S/H2S {"ph":[-2,5]}
  NO3/NO2 | Cu2/Cu0 {"ph":[-2,-0.6]} ; Ag/Ag0 {"ph":[-2,-0.6],"slow":2} ; Fe3/Fe2 {"ph":[-2,-0.6],"slow":3} ; I2/I {"ph":[-2,-0.3],"min":{"NO3":4}} ; S/H2S {"ph":[-2,-0.3],"min":{"NO3":4}} ; SO4/H2SO3 {"ph":[-2,-0.3],"min":{"NO3":4}} ; SO4/S2O3 {"ph":[-2,-0.3],"min":{"NO3":4}} ; SO4/S {"ph":[-2,-0.6],"heat":1,"lag":40} ; Zn2/Zn0 {"ph":[-2,-0.6],"slow":1} ; Mg2/Mg0 {"ph":[-2,-0.6],"slow":1} ; Fe2/Fe0 {"ph":[-2,-0.6],"heat":1} ; Pb2/Pb0 {"ph":[-2,-0.6],"slow":4} ; Cd2/Cd0 {"ph":[-2,-0.6],"slow":2} ; Hg22/Hg0 {"ph":[-2,-0.6],"slow":2}
  NO3/NO | Cu2/Cu0 {"ph":[-0.6,0.1],"min":{"NO3":0.8},"slow":4} ; Ag/Ag0 {"ph":[-0.6,0],"min":{"NO3":0.8},"slow":4} ; S/H2S {"ph":[-2,0.3],"min":{"NO3":0.8},"heat":1} ; S/H2S {"ph":[-2,-0.2],"min":{"NO3":0.8,"Cl":2},"slow":30} ; Fe3/Fe2 {"ph":[-2,0.3],"heat":1} ; Hg22/Hg0 {"ph":[-0.6,0],"min":{"NO3":0.8},"slow":4} ; SO4/H2SO3 {"ph":[-2,0.7],"min":{"NO3":0.5},"heat":1} ; I2/I {"ph":[-2,0.3],"min":{"NO3":0.8},"heat":1} ; Zn2/Zn0 {"ph":[-0.6,0.2],"min":{"NO3":0.8},"slow":1} ; Mg2/Mg0 {"ph":[-0.6,0.2],"min":{"NO3":0.8},"slow":1} ; Fe2/Fe0 {"ph":[-0.6,1.2],"min":{"NO3":0.2},"slow":2} ; Pb2/Pb0 {"ph":[-0.6,0.2],"min":{"NO3":0.8},"slow":4} ; Cd2/Cd0 {"ph":[-0.6,0.2],"min":{"NO3":0.8},"slow":3}
  NO3/NH4 | Zn2/Zn0 {"ph":[0.2,2.5],"min":{"NO3":0.07},"slow":1} ; Mg2/Mg0 {"ph":[0.2,2.5],"min":{"NO3":0.07},"slow":1}
  S2O8/SO4 | Fe3/Fe2 1 ; I2/I {"slow":8} ; Sn4/Sn2 1 ; SO4/H2SO3 1 ; S/H2S 1 ; MnO4/Mn2 {"ph":[-2,2.5],"heat":1,"cat":{"Ag":1e-6}} ; Cr2O7/Cr3 {"ph":[-2,2.5],"heat":1,"cat":{"Ag":1e-6}} ; FC3/FC2 1 ; Ce4/Ce3 {"ph":[-2,2.5],"heat":1,"cat":{"Ag":1e-6}} ; MnO2/Mn2 {"heat":1,"lag":60,"max":{"Ag":1e-6}} ; O2/H2O {"heat":1,"lag":120} ; SO4/S2O3 {"slow":4}
  BiO3/Bi | MnO4/Mn2 {"ph":[-2,1.5]} ; Fe3/Fe2 {"ph":[-2,3]} ; I2/I {"ph":[-2,3]} ; Cl2/Cl {"ph":[-2,1]} ; Br2/Br {"ph":[-2,2]} ; O2/H2O2 {"ph":[-2,3]} ; Sn4/Sn2 {"ph":[-2,3]} ; SO4/H2SO3 {"ph":[-2,3]} ; S/H2S {"ph":[-2,3]} ; Cr2O7/Cr3 {"ph":[-2,1.5],"heat":1}
  PbO2/Pb2 | MnO4/Mn2 {"ph":[-2,1],"heat":1} ; I2/I {"ph":[-2,4]} ; Fe3/Fe2 {"ph":[-2,3]} ; Cl2/Cl {"ph":[-2,0.7]} ; O2/H2O2 {"ph":[-2,6]} ; SO4/H2SO3 {"ph":[-2,4]} ; Sn4/Sn2 {"ph":[-2,3]} ; S/H2S {"ph":[-2,4]}
  MnO2/Mn2 | Cl2/Cl {"ph":[-2,-0.3],"heat":1} ; Fe3/Fe2 {"ph":[-2,2.5]} ; I2/I {"ph":[-2,3]} ; O2/H2O2 {"ph":[-2,3]} ; SO4/H2SO3 {"ph":[-2,4]} ; Sn4/Sn2 {"ph":[-2,3]} ; S/H2S {"ph":[-2,4]} ; CO2/H2Ox {"ph":[-2,2.5],"heat":1}
  Co3/Co2 | Cl2/Cl {"ph":[-2,1]} ; Fe3/Fe2 {"ph":[-2,4]} ; I2/I {"ph":[-2,4]} ; O2/H2O2 {"ph":[-2,5]} ; O2/H2O {"ph":[-2,1],"slow":4} ; SO4/H2SO3 {"ph":[-2,5]} ; Sn4/Sn2 {"ph":[-2,3]} ; NO3/HNO2 {"ph":[-2,3]}
  O2/H2O | Fe3/Fe2 {"ph":[5.5,15]} ; Fe3/Fe2 {"ph":[2.2,5.5],"slow":30} ; MnO2/Mn2 {"ph":[8.5,15]} ; Co3/Co2 {"ph":[9,15],"slow":10} ; CoA3/CoA2 {"ph":[7,15]} ; Cu2/Cu1 {"min":{"NH3":0.01}} ; Sn4/Sn2 {"slow":10} ; SO4/H2SO3 {"slow":10} ; I2/I {"ph":[-2,2],"slow":20,"cap":4e-4} ; S/H2S {"slow":10} ; Cu2/Cu0 {"min":{"NH3":0.5},"slow":30,"cap":0.02}
  H/H2 | Zn2/Zn0 {"ph":[-2,3.5],"slow":1} ; Fe2/Fe0 {"ph":[-2,3],"slow":2,"max":{"NO3":0.2}} ; Al3/Al0 {"ph":[-2,2.5],"slow":4,"max":{"NO3":0.2}} ; Mg2/Mg0 {"ph":[-2,9.5],"slow":1} ; Sn2/Sn0 {"ph":[-2,0],"slow":5} ; Pb2/Pb0 {"ph":[-2,-0.5],"slow":8} ; Cd2/Cd0 {"ph":[-2,1],"slow":4}
  H/H2 | Al3/Al0 {"ph":[12.5,15],"slow":3} ; Zn2/Zn0 {"ph":[13,15],"slow":5}
  Pb2/Pb0 | Zn2/Zn0 {"slow":2} ; Fe2/Fe0 {"slow":4} ; Mg2/Mg0 {"slow":2} ; Al3/Al0 {"slow":5}
  Sn2/Sn0 | Zn2/Zn0 {"slow":2} ; Fe2/Fe0 {"slow":5} ; Mg2/Mg0 {"slow":2} ; Al3/Al0 {"slow":5}
  Cd2/Cd0 | Zn2/Zn0 {"slow":3} ; Mg2/Mg0 {"slow":2}
  Fe2/Fe0 | Zn2/Zn0 {"slow":6} ; Mg2/Mg0 {"slow":4}
  Sn4/Sn2 | Fe2/Fe0 {"slow":3} ; Zn2/Zn0 {"slow":2} ; Sn2/Sn0 {"slow":4} ; Al3/Al0 {"slow":3}
  `).forEach(r => { const a = r[0], t = r.slice(1).join('|'); rx[a] = rx[a] || {}; t.split(';').map(s => s.trim()).filter(Boolean).forEach(s => { const m = s.match(/^(\S+)\s+(.*)$/), v = JSON.parse(m[2]); rx[a][m[1]] = (rx[a][m[1]] || []).concat(v === 1 ? {} : v); }); });

  /* ---------- changes no pair of couples describes ----------
     from/to in components per unit; "solid": must be present as this solid; "slow": seconds; "acid": stops when the pH leaves the window;
     "whole": how the net equation is written (a list: the first whose reactants really went down; "loose": H+ need not have) */
  const extra = [
    { id: 'Ag2S2O3', from: { S2O3: 1 }, to: { S: 1, SO4: 1, H: 2 }, solid: 'Ag2S2O3', slow: 3, lg: 30, note: '白色的硫代硫酸银不稳定，几秒钟里由白变黄、变棕，最后变黑' },
    { id: 'CrO5', from: { CrO4: 1, H2O2: 2, H: 2 }, to: { CrO5: 1 }, ph: [-2, 3.2], acid: 1, whole: [{ k: .5, loose: 1, l: [[1, 'Cr2O7'], [4, 'H2O2'], [2, 'H']], r: [[2, 'CrO5'], [5, 'H2O']] }, { k: 1, loose: 1, l: [[1, 'CrO4'], [2, 'H2O2'], [2, 'H']], r: [[1, 'CrO5'], [3, 'H2O']] }], note: '酸性溶液里 Cr(VI) 遇 H₂O₂ 先成蓝色的过氧化铬' },
    { id: 'CrO5d', from: { CrO5: 4, H: 12 }, to: { Cr3: 4, O2: 7 }, ph: [-2, 5], acid: 1, slow: 8, whole: { k: 2, l: [[1, 'Cr2O7'], [3, 'H2O2'], [8, 'H']], r: [[2, 'Cr3'], [3, 'O2g'], [7, 'H2O']] }, note: '过氧化铬在水里站不住，几秒钟就分解成绿色的 Cr³⁺ 并放出氧气' },
    { id: 'TAA', from: { TAA: 1 }, to: { Ac: 1, NH3: 1, S: 1, H: 3 }, heat: 1, whole: { k: 1, l: [[1, 'TAA'], [1, 'H'], [2, 'H2O']], r: [[1, 'HAc'], [1, 'NH4'], [1, 'H2S']] }, note: '硫代乙酰胺受热水解，在溶液里均匀地放出 H₂S（氨性溶液里是 HS⁻）' },
    { id: 'CoNb', from: { CoN: 1 }, to: { Co3: 1, NO2: 6 }, ph: [11, 15], note: '强碱把 [Co(NO₂)₆]³⁻ 拆开，析出 Co(OH)₃' },
    { id: 'CoNa', from: { CoN: 1 }, to: { Co3: 1, NO2: 6 }, ph: [-2, 1.3], slow: 3, note: '强酸使 NO₂⁻ 变成 HNO₂，配离子散开' },
    { id: 'N2', from: { NH3: 1, NO2: 1, H: 1 }, to: { N2: 1 }, heat: 1, ph: [3, 9.5], note: '铵根和亚硝酸根受热归中成氮气' },
    { id: 'bleachLit', from: { Lit: 1, ClO: 1 }, to: { Cl: 1 }, ph: [-2, 12], slow: 2, note: '次氯酸把石蕊氧化成无色，加酸加碱都不再变回来' },
    { id: 'bleachMO', from: { MO: 1, ClO: 1 }, to: { Cl: 1 }, ph: [-2, 12], slow: 3, note: '次氯酸把甲基橙氧化成无色' },
    { id: 'bleachMR', from: { MR: 1, ClO: 1 }, to: { Cl: 1 }, ph: [-2, 12], slow: 3, note: '次氯酸把甲基红氧化成无色' },
  ];

  /* ---------- absorption bands: species | λmax,ε,width ; … | colour name in solution ----------
     λ and full width at half height in nm, ε in L·mol⁻¹·cm⁻¹. Rounded from published spectra; visible part only. */
  const band = {}, cn = {};
  rows(`
  Cu | 810,12,270 ; 610,0.9,170 | 蓝色
  CuOH | 780,20,260 | 蓝色
  Cu2OH2q | 740,70,250 | 蓝色
  CuN1 | 745,17,240 | 蓝色
  CuN2 | 680,30,220 | 蓝色
  CuN3 | 650,45,190 | 深蓝色
  CuN4 | 615,55,168 | 深蓝色
  CuOH4 | 640,40,190 | 深蓝色
  CuCl4 | 385,900,74 ; 860,95,330 | 黄绿色
  CuY | 734,90,250 | 深蓝色
  CuOx2 | 715,38,230 | 蓝色
  CuCO32 | 690,60,220 | 深蓝色
  CuCO3q | 760,30,250 | 蓝色
  CuAc | 770,24,250 | 蓝色
  CuPhen | 690,60,230 | 蓝色
  Co2 | 511,4.9,92 ; 462,2.2,70 | 粉红色
  CoN1 | 508,6,95 ; 460,2.6,70 | 粉红色
  CoN2 | 503,7,98 ; 458,3,70 | 粉红色
  CoN3 | 497,8,100 ; 450,4,80 | 粉红色
  CoN4 | 490,9,102 | 土黄色
  CoN5 | 482,10,104 | 土黄色
  CoN6 | 465,12,108 ; 390,14,110 | 土黄色
  CoA3 | 475,58,78 ; 340,46,60 | 红褐色
  CoCl4 | 690,580,48 ; 660,480,48 ; 622,330,62 ; 585,150,64 | 蓝色
  CoSCN | 515,20,100 ; 460,8,70 | 粉红色
  CoSCN4 | 620,1800,88 ; 575,900,74 | 蓝色
  CoY | 490,16,92 | 粉红色
  CoOx2 | 535,14,90 | 粉红色
  CoPhen | 425,100,90 | 黄色
  CoN | 488,300,80 ; 355,2000,70 | 橙黄色
  Ni | 393,5.2,62 ; 720,2.2,190 ; 640,1.1,150 | 绿色
  NiN1 | 388,6,64 ; 690,3,170 | 绿色
  NiN2 | 380,7,64 ; 660,4,150 | 蓝绿色
  NiN3 | 374,8,62 ; 630,5,140 | 蓝色
  NiN4 | 368,8,60 ; 605,5.4,125 | 蓝色
  NiN5 | 362,8,58 ; 585,5.6,112 | 蓝紫色
  NiN6 | 357,8,56 ; 572,5.8,104 | 蓝紫色
  NiY | 382,14,62 ; 590,8,120 | 蓝色
  NiOx2 | 385,10,64 ; 630,6,140 | 蓝绿色
  NiPhen | 520,12,95 | 粉红色
  Fe2 | 962,2.2,520 ; 410,0.28,90 | 浅绿色
  Fe3 | 240,4000,50 ; 410,0.3,60 | 浅紫色
  FeOH | 335,1000,64 | 黄色
  FeOH2p | 340,1900,84 | 棕黄色
  Fe2OH2 | 335,5000,68 | 黄色
  FeCl | 336,1500,62 | 黄色
  FeCl2 | 350,2300,68 | 黄色
  FeCl4 | 364,6800,66 | 黄色
  FeSCN | 460,4700,128 | 血红色
  FeSCN2 | 480,9500,130 | 血红色
  FeSCN3 | 486,13000,132 | 血红色
  FeAc | 335,1500,70 | 黄色
  FeAc2 | 345,2600,104 | 红棕色
  FeOx1 | 330,900,90 | 黄绿色
  FeOx2 | 330,1200,90 ; 660,3,120 | 黄绿色
  FeOx3 | 330,1300,90 ; 660,4,120 | 黄绿色
  Fe3Y | 258,8700,60 ; 350,350,120 | 黄色
  FeNO | 450,265,110 ; 585,107,120 | 棕色
  FePhen | 508,9600,70 ; 470,8300,92 ; 425,5200,80 | 橘红色
  FC2 | 330,330,50 ; 422,1.6,66 | 淡黄色
  FC3 | 420,1020,64 ; 303,1650,50 | 黄色
  Cr3 | 425,20,72 ; 595,16,112 | 绿色
  CrOH | 428,24,74 ; 598,18,114 | 绿色
  CrOH4 | 428,30,74 ; 602,28,100 | 亮绿色
  CrO4 | 372,4830,64 | 黄色
  HCrO4 | 350,1560,74 ; 430,330,84 | 橙黄色
  H2CrO4 | 350,1560,74 ; 430,330,84 | 橙黄色
  CrO5 | 596,430,130 ; 710,190,150 | 蓝色
  Fer2 | 508,9600,70 ; 470,8300,92 ; 425,5200,80 | 橘红色
  Fer3 | 590,620,120 | 浅蓝色
  Mgn | 545,16000,110 | 紫红色
  Alr | 520,9000,110 | 红色
  Cr2O7 | 350,3140,70 ; 440,650,74 | 橙色
  MnO4 | 525,2350,74 ; 546,700,30 ; 310,1800,60 | 紫红色
  MnO42 | 606,1530,95 ; 438,1200,60 ; 350,1700,50 | 绿色
  Ce4 | 320,5600,76 ; 385,900,64 | 黄色
  I2 | 460,746,112 | 棕黄色
  I3 | 351,26400,52 ; 440,1000,122 | 棕黄色
  StI | 590,30000,170 | 蓝色
  StI0 | 590,30000,170 | 蓝色
  Br2 | 392,175,90 ; 450,60,100 | 橙黄色
  Cl2 | 325,70,72 | 淡黄绿色
  NO2g | 400,1.2,150 | 淡黄色
  BiI4 | 460,4500,90 | 橙黄色
  PP | 545,31000,58 ; 508,15000,60 ; 415,6500,80 | 红色
  MO | 464,26000,104 | 黄色
  HMO | 507,45000,92 ; 445,20000,90 | 红色
  MR | 427,21000,98 | 黄色
  HMR | 518,40000,90 ; 455,20000,90 | 红色
  BTB | 616,36000,86 ; 570,15000,80 | 蓝色
  HBTB | 433,17000,90 | 黄色
  Lit | 598,16000,120 ; 540,4000,80 | 蓝色
  HLit | 512,16000,100 ; 450,9000,90 | 红色
  EBT | 495,16000,110 | 橙色
  HEBT | 632,22000,112 ; 575,13000,84 | 蓝色
  H2EBT | 515,18000,104 ; 460,9000,90 | 紫红色
  MgEBT | 532,26000,96 ; 480,17000,90 | 酒红色
  CaEBT | 532,24000,96 ; 480,16000,90 | 酒红色
  ZnEBT | 538,26000,96 ; 486,17000,90 | 酒红色
  PbEBT | 538,26000,96 ; 486,17000,90 | 酒红色
  CuEBT | 538,26000,96 ; 486,17000,90 | 酒红色
  NiEBT | 538,26000,96 ; 486,17000,90 | 酒红色
  CoEBT | 538,26000,96 ; 486,17000,90 | 酒红色
  AlEBT | 538,26000,96 ; 486,17000,90 | 酒红色
  I2o | 517,920,88 | 紫红色
  Br2o | 415,210,100 | 橙黄色
  `).forEach(r => { band[r[0]] = r[1].split(';').map(b => b.trim().split(',').map(Number)); cn[r[0]] = r[2]; });

  /* ---------- the shelf: id | category | name | label formula | what one litre holds (mol) | concentration shown | extras ----------
     Solids: "g" = molar mass, the content is per mole. */
  const reagent = rows(`
  H2O | 水 | 蒸馏水 | H_2O | |
  HCl | 酸 | 稀盐酸 | HCl | H*2 Cl*2 | 2
  HClc | 酸 | 浓盐酸 | HCl | H*12 Cl*12 | 12
  HNO3 | 酸 | 稀硝酸 | HNO_3 | H*2 NO3*2 | 2
  HNO3c | 酸 | 浓硝酸 | HNO_3 | H*15 NO3*15 | 15
  H2SO4 | 酸 | 稀硫酸 | H_2SO_4 | H*4 SO4*2 | 2
  HAc | 酸 | 醋酸 | HAc | H*2 Ac*2 | 2
  H3PO4 | 酸 | 磷酸 | H_3PO_4 | H*3 PO4 | 1
  H2Ox | 酸 | 草酸 | H_2C_2O_4 | H*0.2 Ox*0.1 | 0.1
  H2S | 酸 | 硫化氢水 | H_2S | H*0.2 S*0.1 | 0.1
  NaOH | 碱 | 氢氧化钠 | NaOH | Na*2 H*-2 | 2
  NaOHc | 碱 | 浓氢氧化钠 | NaOH | Na*6 H*-6 | 6
  NH3 | 碱 | 氨水 | NH_3 | NH3*2 | 2
  NH3c | 碱 | 浓氨水 | NH_3 | NH3*6 | 6
  CaOH2 | 碱 | 澄清石灰水 | Ca(OH)_2 | Ca*0.0107 H*-0.0214 | 饱和
  NaAc | 盐 | 醋酸钠 | NaAc | Na Ac | 1
  NH4Cl | 盐 | 氯化铵 | NH_4Cl | NH3 H Cl | 1
  NaCl | 盐 | 氯化钠 | NaCl | Na*0.1 Cl*0.1 | 0.1
  KBr | 盐 | 溴化钾 | KBr | K*0.1 Br*0.1 | 0.1
  KI | 盐 | 碘化钾 | KI | K*0.1 I*0.1 | 0.1
  NaF | 盐 | 氟化钠 | NaF | Na F | 1
  Na2SO4 | 盐 | 硫酸钠 | Na_2SO_4 | Na*0.2 SO4*0.1 | 0.1
  Na2SO3 | 盐 | 亚硫酸钠 | Na_2SO_3 | Na*0.2 SO3*0.1 | 0.1
  Na2CO3 | 盐 | 碳酸钠 | Na_2CO_3 | Na*0.2 CO3*0.1 | 0.1
  NaHCO3 | 盐 | 碳酸氢钠 | NaHCO_3 | Na*0.1 H*0.1 CO3*0.1 | 0.1
  Na3PO4 | 盐 | 磷酸钠 | Na_3PO_4 | Na*0.3 PO4*0.1 | 0.1
  Na2HPO4 | 盐 | 磷酸氢二钠 | Na_2HPO_4 | Na*0.2 H*0.1 PO4*0.1 | 0.1
  Na2SiO3 | 盐 | 硅酸钠 | Na_2SiO_3 | Na SiO3*0.5 | 0.5
  Na2S | 盐 | 硫化钠 | Na_2S | Na*0.2 S*0.1 | 0.1
  NH42S | 盐 | 硫化铵 | (NH_4)_2S | NH3*0.4 H*0.4 S*0.2 | 0.2
  TAA | 盐 | 硫代乙酰胺 | CH_3CSNH_2 | TAA*0.5 | 0.5
  NH42Ox | 盐 | 草酸铵 | (NH_4)_2C_2O_4 | NH3*0.2 H*0.2 Ox*0.1 | 0.1
  NH42CO3 | 盐 | 碳酸铵 | (NH_4)_2CO_3 | NH3*2 H*2 CO3 | 1
  borax | 盐 | 硼砂 | Na_2B_4O_7 | Na*0.1 H*0.1 B*0.2 | 0.05
  AgNO3 | 金属盐 | 硝酸银 | AgNO_3 | Ag*0.1 NO3*0.1 | 0.1
  CuSO4 | 金属盐 | 硫酸铜 | CuSO_4 | Cu*0.1 SO4*0.1 | 0.1
  FeCl3 | 金属盐 | 三氯化铁 | FeCl_3 | Fe3*0.1 Cl*0.4 H*0.1 | 0.1 | "note":"加了盐酸防水解"
  FeSO4 | 金属盐 | 硫酸亚铁 | FeSO_4 | Fe2*0.1 SO4*0.12 H*0.04 | 0.1 | "note":"新配，加了硫酸"
  MnSO4 | 金属盐 | 硫酸锰 | MnSO_4 | Mn2*0.1 SO4*0.1 | 0.1
  CoCl2 | 金属盐 | 氯化钴 | CoCl_2 | Co2*0.1 Cl*0.2 | 0.1
  NiSO4 | 金属盐 | 硫酸镍 | NiSO_4 | Ni*0.1 SO4*0.1 | 0.1
  CrCl3 | 金属盐 | 三氯化铬 | CrCl_3 | Cr3*0.1 Cl*0.3 | 0.1
  AlCl3 | 金属盐 | 氯化铝 | AlCl_3 | Al*0.1 Cl*0.3 | 0.1
  ZnSO4 | 金属盐 | 硫酸锌 | ZnSO_4 | Zn*0.1 SO4*0.1 | 0.1
  MgCl2 | 金属盐 | 氯化镁 | MgCl_2 | Mg*0.1 Cl*0.2 | 0.1
  CaCl2 | 金属盐 | 氯化钙 | CaCl_2 | Ca*0.1 Cl*0.2 | 0.1
  SrCl2 | 金属盐 | 氯化锶 | SrCl_2 | Sr*0.1 Cl*0.2 | 0.1
  BaCl2 | 金属盐 | 氯化钡 | BaCl_2 | Ba*0.1 Cl*0.2 | 0.1
  PbNO3 | 金属盐 | 硝酸铅 | Pb(NO_3)_2 | Pb*0.1 NO3*0.2 | 0.1
  CdNO3 | 金属盐 | 硝酸镉 | Cd(NO_3)_2 | Cd*0.1 NO3*0.2 | 0.1
  HgCl2 | 金属盐 | 氯化汞 | HgCl_2 | Hg*0.1 Cl*0.2 | 0.1
  Hg2NO3 | 金属盐 | 硝酸亚汞 | Hg_2(NO_3)_2 | Hg22*0.0992 Hg*0.0008 NO3*0.4 H*0.2 | 0.1 | "note":"加了硝酸"
  SnCl2 | 金属盐 | 氯化亚锡 | SnCl_2 | Sn2*0.1 Cl*1.2 H | 0.1 | "note":"加了盐酸，新配"
  BiNO3 | 金属盐 | 硝酸铋 | Bi(NO_3)_3 | Bi*0.1 NO3*1.3 H | 0.1 | "note":"加了硝酸"
  KMnO4 | 氧化还原 | 高锰酸钾 | KMnO_4 | K*0.02 MnO4*0.02 | 0.02
  K2Cr2O7 | 氧化还原 | 重铬酸钾 | K_2Cr_2O_7 | K*0.1 CrO4*0.1 H*0.1 | 0.05
  K2CrO4 | 氧化还原 | 铬酸钾 | K_2CrO_4 | K*0.2 CrO4*0.1 | 0.1
  H2O2 | 氧化还原 | 双氧水 | H_2O_2 | H2O2*0.88 | 3%
  Cl2 | 氧化还原 | 氯水 | Cl_2 | Cl2*0.06 | 饱和
  Br2 | 氧化还原 | 溴水 | Br_2 | Br2*0.1 Br*0.0007 H*0.0007 | 0.1
  I2 | 氧化还原 | 碘水 | I_2 | I2*0.02 I*0.08 K*0.08 | 0.02 | "note":"用 KI 助溶"
  NaClO | 氧化还原 | 次氯酸钠 | NaClO | Na*0.6 ClO*0.5 Cl*0.05 H*-0.05 | 0.5
  Na2S2O3 | 氧化还原 | 硫代硫酸钠 | Na_2S_2O_3 | Na*0.2 S2O3*0.1 | 0.1
  NaNO2 | 氧化还原 | 亚硝酸钠 | NaNO_2 | Na*0.1 NO2*0.1 | 0.1
  KIO3 | 氧化还原 | 碘酸钾 | KIO_3 | K*0.05 IO3*0.05 | 0.05
  K2S2O8 | 氧化还原 | 过二硫酸钾 | K_2S_2O_8 | K*0.2 S2O8*0.1 | 0.1
  Ce4 | 氧化还原 | 硫酸铈 | Ce(SO_4)_2 | Ce4*0.05 SO4*1.1 H*2 | 0.05 | "note":"加了硫酸"
  Zn0 | 固体 | 锌粒 | Zn | Zn0 | | "g":65.38,"pure":1
  Fe0 | 固体 | 铁钉 | Fe | Fe0 | | "g":55.85,"pure":1
  Cu0 | 固体 | 铜片 | Cu | Cu0 | | "g":63.55,"pure":1
  Al0 | 固体 | 铝片 | Al | Al0 | | "g":26.98,"pure":1
  Mg0 | 固体 | 镁条 | Mg | Mg0 | | "g":24.31,"pure":1
  MnO2 | 固体 | 二氧化锰 | MnO_2 | MnO2 | | "g":86.94,"pure":1
  BiO3 | 固体 | 铋酸钠 | NaBiO_3 | BiO3 | | "g":279.97,"pure":1
  CaCO3 | 固体 | 大理石 | CaCO_3 | Ca CO3 | | "g":100.09,"pure":1
  KSCN | 配位与显色 | 硫氰酸钾 | KSCN | K*0.1 SCN*0.1 | 0.1
  NH4SCN | 配位与显色 | 浓硫氰酸铵 | NH_4SCN | NH3*4 H*4 SCN*4 | 4
  HgSCN4 | 配位与显色 | 硫氰酸汞铵 | (NH_4)_2[Hg(SCN)_4] | NH3*0.2 H*0.2 Hg*0.1 SCN*0.4 | 0.1
  Alr | 配位与显色 | 铝试剂 | 铝试剂 | Alr*0.002 | 0.1%
  FC2 | 配位与显色 | 亚铁氰化钾 | K_4[Fe(CN)_6] | K*0.4 FC2*0.1 | 0.1
  FC3 | 配位与显色 | 铁氰化钾 | K_3[Fe(CN)_6] | K*0.3 FC3*0.1 | 0.1
  EDTA | 配位与显色 | EDTA 二钠 | Na_2H_2Y | Na*0.2 H*0.2 Y*0.1 | 0.1
  Phen | 配位与显色 | 邻二氮菲 | phen | Phen*0.01 | 0.01
  Dmg | 配位与显色 | 丁二酮肟 | H_2dmg | Dmg*0.1 | 0.1
  St | 配位与显色 | 淀粉溶液 | 淀粉 | St*0.01 | 0.5%
  CoN | 配位与显色 | 亚硝酸钴钠 | Na_3[Co(NO_2)_6] | Na*0.3 CoN*0.1 | 0.1
  Nes | 配位与显色 | 奈斯勒试剂 | K_2[HgI_4]+KOH | Hg*0.05 I*0.40 K*3 H*-2.7 | 碱性
  Mgn | 配位与显色 | 镁试剂 | 镁试剂 | Mgn*0.0004 Na*0.5 H*-0.5 | 碱性
  Ace | 配位与显色 | 丙酮 | CH_3COCH_3 | Ace*13.6 | 纯
  CCl4 | 配位与显色 | 四氯化碳 | CCl_4 | | 纯 | "org":1
  PP | 指示剂 | 酚酞 | 酚酞 | PP*0.003 H*0.006 | 0.1% | "drop":1
  MO | 指示剂 | 甲基橙 | 甲基橙 | MO*0.0015 Na*0.0015 | 0.05% | "drop":1
  MR | 指示剂 | 甲基红 | 甲基红 | MR*0.0015 H*0.0007 Na*0.0008 | 0.1% | "drop":1
  BTB | 指示剂 | 溴百里酚蓝 | 溴百里酚蓝 | BTB*0.0015 H*0.0008 Na*0.0007 | 0.1% | "drop":1
  Lit | 指示剂 | 石蕊试液 | 石蕊 | Lit*0.004 H*0.002 K*0.002 | 1% | "drop":1
  Fer | 指示剂 | 试亚铁灵 | [Fe(phen)_3]SO_4 | Fer2*0.025 SO4*0.025 | 0.025 | "drop":1
  EBT | 指示剂 | 铬黑 T | 铬黑T | EBT*0.0015 H*0.003 Na*0.0015 | 0.5% | "drop":1
  `).map(r => Object.assign({ id: r[0], cat: r[1], nm: r[2], f: r[3], of: of(r[4]), c: r[5] || '' }, ext(r[6])));

  /* ---------- small print ----------
     asIf: an ion that is written as such in equations only when enough of its ligand is about (mol/L); otherwise `as` applies
     frozen: a solid no redox reaction touches unless these concentrations are reached (HgS needs aqua regia)
     blend: two forms that show together → the name of the mixed colour; r: share of b. pale: names for a very dilute colour */
  const asIf = [{ id: 'HgCl4', c: 'Cl', min: 2 }, { id: 'HgCl3', c: 'Cl', min: 2, to: { HgCl4: 1, Cl: -1 } }, { id: 'PbCl4', c: 'Cl', min: 2 }, { id: 'CdCl4', c: 'Cl', min: 2 }, { id: 'CdCl3', c: 'Cl', min: 2, to: { CdCl4: 1, Cl: -1 } }, { id: 'CdCl2q', c: 'Cl', min: 2, to: { CdCl4: 1, Cl: -2 } }, { id: 'SnCl6', c: 'Cl', min: 2 }, { id: 'HgOH2q', c: 'Cl', min: .01, to: { HgCl2: 1, Cl: -2, H: -2 } }, { id: 'PbAc2', c: 'Ac', min: .05 }, { id: 'PbAc', c: 'Ac', min: .05, to: { PbAc2: 1, Ac: -1 } }];
  const frozen = { HgS: { Cl: 2 }, Fe2S3: { none: 1 } };
  const via = { FeOH2: { FeOH3: '灰绿色' } };   // colours a precipitate passes through on its way
  const VI = ['CrO4', 'HCrO4', 'H2CrO4', 'Cr2O7'], III = ['FeOH', 'FeOH2p', 'Fe2OH2', 'FeCl', 'FeCl2', 'FeCl4'];
  const blend = [{ a: ['MO'], b: ['HMO'], r: [.19, .76], cn: '橙色' }, { a: ['MR'], b: ['HMR'], r: [.17, .6], cn: '橙色' }, { a: ['MR'], b: ['HMR'], r: [.6, .85], cn: '橙红色' }, { a: ['HBTB'], b: ['BTB'], r: [.15, .85], cn: '绿色' }, { a: ['HLit'], b: ['Lit'], r: [.2, .8], cn: '紫色' },
    { a: VI, b: ['Cr3', 'CrOH'], r: [.18, .9], cn: '黄绿色' }, { a: ['Fe2'], b: III, r: [.2, .9], cn: '黄绿色' }, { a: VI, b: ['Fer3'], r: [.2, .9], cn: '蓝绿色' }, { a: ['Cr3', 'CrOH'], b: ['Fer3'], r: [.2, .97], cn: '蓝绿色' }, { a: ['MnO4'], b: ['MnO42'], r: [.25, .75], cn: '蓝紫色' }];
  const pale = { PP: '淡粉红色', MnO4: '粉红色', FeSCN: '淡红色', FeSCN2: '淡红色', FeSCN3: '淡红色', I3: '淡黄色', I2: '淡黄色', FeAc: '淡黄色', FeAc2: '淡黄色' };
  const paleAt = { MnO4: 1.2, PP: .8 };   // absorbance below which the pale name is used (0.3 if not listed)

  /* sol: a solid that stays finely divided under these conditions. hot: made at this temperature or above, otherwise made cold and lost on
     standing; ph; max: mol/L; I: ionic strength it stands; ion: mol/L of a counter-ion with two charges it stands */
  const sol = { FeOH3: { id: 'FeOH3c', f: 'Fe(OH)_3(胶体)', nm: '氢氧化铁溶胶', hot: 80, ph: [1, 6], max: .02, I: .12, ion: .002 }, H2SiO3s: { id: 'H2SiO3c', f: 'H_2SiO_3(胶体)', nm: '硅酸溶胶', ph: [-2, 4], max: .03, I: 3 } };
  band.FeOH3c = [[370, 1500, 130], [480, 230, 120]]; cn.FeOH3c = '红棕色';

  return { comp, aq, as, asIf, sol, solid, gas, couple, rx, extra, frozen, via, band, cn, blend, pale, paleAt, reagent };
});
