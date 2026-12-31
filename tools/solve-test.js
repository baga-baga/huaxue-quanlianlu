#!/usr/bin/env node
/* 解题机的自检：node tools/solve-test.js [只看这个 id] [-v 逐条列出]
   一、对答案：每个模板至少两道，优先用书里的例题，末尾写着出处；“另算”是在这个文件里用另一条式子算的。
   二、近似式和严格算法各比 100 组随机数；正反两个方向来回算也归在这里。
   三、乱填：每种选项组合、每个输入框轮流填坏数，只许给出答案或者中文提示；所有式子都过一遍 KaTeX。
   只查 solve-a.js（第一到五章）。solve-b.js 在的话，第三部分顺带看它的式子，单列出来，不算进这里的对错。 */
'use strict';
const path = require('path'), fs = require('fs'), R = path.join(__dirname, '..'), A = path.join(R, 'web/assets/');
const S = require(A + 'solve-a.js'), only = process.argv.slice(2).find(a => a[0] !== '-'), V = process.argv.includes('-v');
let bad = 0, n1 = 0, n2 = 0, n3 = 0; const fail = (...a) => { const t = S.get(a[0]); if (t && t.ch > 5) { other.push(a.join('  ')); return; } bad++; console.log('  × ' + a.join('  ')); }, other = [], cnt = {}, lines = [];
const RG = 8.314, F0 = 273.15, KW = 1e-14, lg = Math.log10, ln = Math.log, near = (a, b, e) => Math.abs(a - b) <= e * Math.max(Math.abs(b), 1e-300);

/* ---------- 一、对答案。[id, 填的数（按基本单位）, 要对的几项, 出处, 相对误差]
   要对的项：键是第几个结果，或者 'pH' 这样结果式子里有的字；值是数、字符串（包含即可） ---------- */
const NB = String.raw, C = [
  ['gas-mass', { ask: 'm', p: '100', V: '0.250', T: '298.15', M: '44.0' }, { 0: .444 }, '例 1-1'],
  ['gas-mass', { ask: 'M', p: '100', V: '0.250', T: '298.15', m: '0.444' }, { 0: 44.0 }, '例 1-1 倒过来'],
  ['gas-law', { ask: 'p', n: '0.100', V: '3.00', T: '298.15' }, { 0: 82.6 }, '例 1-2 氧气'],
  ['gas-law', { ask: 'p', n: '0.350', V: '3.00', T: '298.15' }, { 0: 289 }, '例 1-2 氢气'],
  ['gas-law', { ask: 'T', p: '101.325', n: '1.000', V: '22.414' }, { 0: 273.16 }, '标准状况摩尔体积', 1e-3],
  ['gas-density', { ask: 'M', d: '2.66', p: '101.3', T: '293.15' }, { 0: 64.0 }, '1.2 节补充例题 1'],
  ['gas-density', { ask: 'd', M: '64.0', p: '101.3', T: '293.15' }, { 0: 2.66 }, '1.2 节补充例题 1 倒过来'],
  ['gas-partial', { by: 'VT', ns: '0.100 0.350', nm: 'O2 H2', V: '3.00', T: '298.15' }, { 0: 372, 'O_2': 82.6, 'p(\\ch{H_2': 289 }, '例 1-2'],
  ['gas-partial', { by: 'p', ns: '1.00 3.00', nm: 'N2 H2', p: '200' }, { 'p(\\ch{N_2': 50, 'p(\\ch{H_2': 150 }, '另算：摩尔分数乘总压'],
  ['gas-mix', { p1: '100', V1: '2.00', p2: '200', V2: '3.00' }, { 0: 160, 1: 40, 2: 120 }, '另算：pV 相加'],
  ['gas-mix', { p1: '50.0', V1: '1.00', p2: '100', V2: '1.00' }, { 0: 75 }, '另算：等体积取平均'],
  ['gas-water', { ask: 'n', p: '100.54', pw: '2.33', V: '0.250', T: '293.15' }, { 0: 1.01e-2 }, '1.2 节补充例题 2'],
  ['gas-water', { ask: 'V', p: '100.54', pw: '2.33', n: '0.01007', T: '293.15' }, { 0: 250 }, '同上倒过来，毫升', 5e-3, x => x < 1 ? x * 1e3 : x],
  ['conc-basic', { ask: 'm', c: '0.1000', V: '0.2500', M: '105.99' }, { 0: 2.650 }, '另算：cVM'],
  ['conc-basic', { ask: 'M', c: '0.1000', V: '0.2500', m: '2.650' }, { 0: 106.0 }, '另算：m/(cV)'],
  ['conc-convert', { by: 'w', w: '98', d: '1.84', M: '98.08', MA: '18.02' }, { 0: 18.4, 1: 5.0e2, 2: .90 }, '1.3 节补充例题 1，浓硫酸', .01],
  ['conc-convert', { by: 'b', b: '0.867', d: '1.00', M: '60.0', MA: '18.02' }, { 'x': .867 * .01802 / (1 + .867 * .01802) }, '1.3 节 x 和 b 的换算式'],
  ['dilute', { ask: 'V1', c1: '18.4', c2: '1.0', V2: '500' }, { 0: 27.17 }, '1.3 节补充例题 2', .01],
  ['dilute', { ask: 'c2', c1: '18.4', V1: '27.17', V2: '500' }, { 0: 1.0 }, '同上倒过来'],
  ['mix-conc', { ask: 'c', c1: '0.200', V1: '100', c2: '0.500', V2: '50.0' }, { 0: .300 }, '另算：溶质相加'],
  ['mix-conc', { ask: 'V2', c1: '0.200', V1: '100', c2: '0.500', c: '0.300' }, { 0: 50 }, '同上倒过来'],
  ['bp-up', { ask: 'T', mB: '2.60', M: '60.0', mA: '50.0', K: '0.512', T0: '373.15' }, { 0: 373.59 }, '例 1-3 沸点', 3e-5],
  ['bp-up', { ask: 'b', dT: '0.512', K: '0.512' }, { 0: 1.00 }, '沸点升高常数的定义'],
  ['fp-down', { ask: 'T', mB: '2.60', M: '60.0', mA: '50.0', K: '1.86', T0: '273.15' }, { 0: 271.54 }, '例 1-3 凝固点', 3e-5],
  ['fp-down', { ask: 'b', dT: '1.86', K: '1.86' }, { 0: 1.00 }, '凝固点降低常数的定义'],
  ['molar-mass', { by: 'f', mB: '10.0', mA: '100.7', dT: '0.69', K: '1.86' }, { 0: 267.7 }, '例 1-4'],
  ['molar-mass', { by: 'o', mB: '5.0', pi: '0.180', V: '1.0', T: '298' }, { 0: 6.88e4 }, '例 1-6', .01],
  ['osmotic', { ask: 'P', c: '0.10', T: '298.15' }, { 0: 248 }, '例 1-5'],
  ['osmotic', { ask: 'P', c: '0.154', T: '310.15', i: '2' }, { 0: 794 }, '1.4 节补充例题 2，生理盐水', .01],
  ['osmotic', { ask: 'c', P: '248', T: '298.15' }, { 0: .100 }, '例 1-5 倒过来'],
  ['vapor-low', { p0: '3.17', mB: '10.0', M: '60.0', mA: '100.0', MA: '18.02' }, { 1: 3.17 * (10 / 60) / (10 / 60 + 100 / 18.02) }, '另算：拉乌尔定律'],
  ['vapor-low', { p0: '2.34', mB: '18.0', M: '180.2', mA: '90.0', MA: '18.02' }, { 0: 2.34 * (90 / 18.02) / (90 / 18.02 + 18 / 180.2) }, '另算：溶剂的摩尔分数'],
  ['vant-i', { dT: '0.348', b: '0.100', K: '1.86', nu: '2' }, { 0: 1.87, 1: .87 }, '1.4 节表里的 NaCl i = 1.87', .01],
  ['vant-i', { dT: '0.188', b: '0.100', K: '1.86', nu: '2' }, { 0: 1.01 }, '1.4 节：醋酸只解离百分之一'],
  ['sol-micelle', { V1: '30', c1: '0.010', V2: '20', c2: '0.012' }, { 0: '负电' }, '1.5 节：KI 过量，胶粒带负电'],
  ['sol-micelle', { V1: '20', c1: '0.010', V2: '30', c2: '0.012' }, { 0: '正电' }, '1.5 节：AgNO₃ 过量，胶粒带正电'],

  ['first-law', { ask: 'U', Q: '200', W: '-120' }, { 0: 80 }, '例 2-2'],
  ['first-law', { ask: 'W', Q: '200', U: '80' }, { 0: -120 }, '例 2-2 倒过来'],
  ['first-law', { ask: 'pV', p: '100', Va: '1.00', Vb: '3.00' }, { 0: -200 }, '另算：1 kPa·L = 1 J'],
  ['extent', { by: 'cV', eq: 'Cr2O7^2- + 6Fe^2+ + 14H^+ = 2Cr^3+ + 6Fe^3+ + 7H2O', who: 'Fe^2+', c: '0.1200', V: '0.02500' }, { 0: 5.000e-4 }, '例 2-1 同类'],
  ['extent', { by: 'n', eq: 'N2(g) + 3H2(g) = 2NH3(g)', who: 'NH3(g)', dn: '4.0' }, { 0: 2.0 }, '2.1 节合成氨'],
  ['dh-du', { ask: 'U', eq: '2H2(g) + O2(g) = 2H2O(g)', H: '-483.64', T: '298.15' }, { 0: -481.16 }, '例 2-3', 1e-4],
  ['dh-du', { ask: 'H', eq: 'CaCO3(s) = CaO(s) + CO2(g)', U: '175.84', T: '298.15' }, { 0: 178.32 }, '另算：Δn = 1', 1e-4],
  ['dh-form', { ask: 'H', eq: 'CH4(g) + 2O2(g) = CO2(g) + 2H2O(l)', data: '' }, { 0: -890.36 }, '例 2-4', 1e-5],
  ['dh-form', { ask: 'H', eq: '4NH3(g) + 5O2(g) = 4NO(g) + 6H2O(g)', data: '' }, { 0: 4 * 90.25 - 6 * 241.82 + 4 * 46.11 }, '另算：查表', 1e-5],
  ['dh-form', { ask: 'f', eq: 'CH4(g) + 2O2(g) = CO2(g) + 2H2O(l)', who: 'CH4(g)', dH: '-890.36', data: '' }, { 0: -74.81 }, '例 2-4 倒过来', 1e-4],
  ['dh-comb', { eq: 'C(s) + 2H2(g) = CH4(g)', data: 'C(s) -393.51\nH2(g) -285.83\nCH4(g) -890.36' }, { 0: -74.81 }, '2.2 节燃烧焓', 1e-4],
  ['dh-comb', { eq: 'C2H4(g) + H2(g) = C2H6(g)', data: 'C2H4(g) -1411\nC2H6(g) -1560' }, { 0: -1411 - 285.83 + 1560 }, '另算：反应物减生成物', 2e-3],
  ['dh-bond', { a: 'N≡N 1\nH-H 3', b: 'N-H 6', data: '' }, { 0: 946 + 3 * 436 - 6 * 391 }, '例 7（3.3 节）的键能', 1e-6],
  ['dh-bond', { a: 'H-H 1\nCl-Cl 1', b: 'H-Cl 2', data: '' }, { 0: 436 + 243 - 862 }, '3.3 节 HCl', 1e-6],
  ['hess', { by: 'H', rows: 'C(s) + O2(g) = CO2(g)  -393.51\nCO(g) + 1/2O2(g) = CO2(g)  -282.98', eq: 'C(s) + 1/2O2(g) = CO(g)' }, { 0: -110.53 }, '2.2 节盖斯定律', 1e-4],
  ['hess', { by: 'K', rows: 'PCl5(g) = PCl3(g) + Cl2(g)  11.5\nP(s) + 3/2Cl2(g) = PCl3(g)  1.00e20', eq: 'P(s) + 5/2Cl2(g) = PCl5(g)' }, { 0: 8.70e18 }, '例 2-9', .01],
  ['ds-rxn', { eq: 'CaCO3(s) = CaO(s) + CO2(g)', data: '' }, { 0: 160.6 }, '例 2-6', 1e-3],
  ['ds-rxn', { eq: 'N2(g) + 3H2(g) = 2NH3(g)', data: '' }, { 0: 2 * 192.45 - 191.61 - 3 * 130.68 }, '另算：查表', 1e-3],
  ['dg-all', { eq: '2NaHCO3(s) = Na2CO3(s) + CO2(g) + H2O(g)', T: '298.15', data: '' }, { 0: 35.98, 'T=': 405.8 }, '例 2-7、例 2-8', 1e-3],
  ['dg-all', { eq: 'N2(g) + 3H2(g) = 2NH3(g)', T: '298.15', data: '' }, { 0: -32.90 }, '2.3 节合成氨，和 2×(−16.45) 比', 5e-3],
  ['dg-t', { ask: 'T', H: '135.61', S: '334.15' }, { 0: 405.8 }, '例 2-8', 1e-3],
  ['dg-t', { ask: 'G', H: '135.61', S: '334.15', T: '298.15' }, { 0: 35.98 }, '例 2-7', 1e-3],
  ['dg-t', { ask: 'S', H: '135.61', G: '35.98', T: '298.15' }, { 0: 334.2 }, '例 2-7 倒过来', 1e-3],
  ['k-dg', { ask: 'K', G: '8.22', T: '320' }, { 0: .0455 }, '例 2-12(1)'],
  ['k-dg', { ask: 'G', K: '0.0455', T: '320' }, { 0: 8.22 }, '例 2-12 倒过来'],
  ['q-dir', { eq: 'HI(g) = 1/2H2(g) + 1/2I2(g)', now: '40.5 1.01 1.01', by: 'K', K: '0.0455', T: '320' }, { 0: '正向', 1: .0249 }, '例 2-12(2)'],
  ['q-dir', { eq: 'N2O4(g) = 2NO2(g)', now: '10 200', by: 'K', K: '0.116', T: '298.15' }, { 0: '逆向', 1: 40 }, '另算：Q = 4/0.1'],
  ['eq-comp', { eq: 'N2O4(g) = 2NO2(g)', K: '0.116', mode: 'P', n0: '1.00 0', p: '200' }, { 0: Math.sqrt(.116 / (.116 + 8)) }, '另算：K = 4α²p/(1−α²)', 1e-4],
  ['eq-comp', { eq: 'N2O4(g) = 2NO2(g)', K: '1.366', mode: 'P', n0: '1.00 0', p: '101.3' }, { 0: .502 }, '例 2-14(1) 倒过来'],
  ['eq-comp', { eq: 'HAc(aq) = H+(aq) + Ac-(aq)', K: '1.76e-5', mode: 'c', n0: '0.10 0 0' }, { 0: .0132 }, '5.2 节稀释定律表', 5e-3],
  ['k-from', { eq: 'N2O4(g) = 2NO2(g)', mode: 'P', n0: '1.00 0', by: 'a', who: 'N2O4(g)', a: '50.2', p: '101.3' }, { 0: 4 * .502 ** 2 * 1.013 / (1 - .502 ** 2) }, '例 2-14(1)', 1e-4],
  ['k-from', { eq: 'HAc(aq) = H+(aq) + Ac-(aq)', mode: 'c', n0: '0.10 0 0', by: 'a', who: 'HAc(aq)', a: '1.32' }, { 0: 1.766e-5 }, '5.2 节稀释定律表', 5e-3],
  ['vant-hoff', { ask: 'K2', K1: '1.61e-8', T1: '600', T2: '400', H: '175' }, { 0: 3.88e-16 }, '例 2-15', .01],
  ['vant-hoff', { ask: 'H', K1: '1.61e-8', T1: '600', K2: '3.88e-16', T2: '400' }, { 0: 175 }, '例 2-15 倒过来', 2e-3],
  ['rate-order', { nm: 'NO O2', rows: '0.010 0.010 1.6e-2\n0.010 0.020 3.2e-2\n0.010 0.030 4.8e-2\n0.020 0.010 6.4e-2\n0.030 0.010 1.44e-1', tu: 's' }, { 0: 3, 1: 1.6e4 }, '例 2-16', 1e-3],
  ['rate-order', { nm: 'A', rows: '0.10 0.020\n0.20 0.040\n0.40 0.080', tu: 's' }, { 0: 1, 1: .2 }, '另算：一级'],
  ['rate-order', { nm: 'A B', rows: '0.10 0.10 0.0010\n0.20 0.20 0.0080\n0.20 0.40 0.0160', tu: 'min' }, { 0: 3, 1: 1.0 }, '另算：没有只变第一种的两组', 2e-3],
  ['first-order', { ask: 'k', c0: '100', c: '50.0', t: '1392', tu: 's' }, { 0: Math.LN2 / 1392, 1: 1392 }, '另算：k = ln2/半衰期', 1e-4],
  ['first-order', { ask: 't', by: 'h', h: '5730', c0: '100', c: '25.0', tu: 'a' }, { 0: 11460 }, '另算：碳-14 两个半衰期', 1e-4],
  ['arrhenius', { ask: 'Ea', k1: '0.0280', T1: '600', k2: '0.220', T2: '650' }, { 0: 134 }, '例 2-17', 5e-3],
  ['arrhenius', { ask: 'k2', k1: '0.0280', T1: '600', T2: '650', Ea: '133.7' }, { 0: .220 }, '例 2-17 倒过来', .01],
  ['temp-coef', { ask: 'r', g: '2.0', d: '50' }, { 0: 32 }, '另算：2 的 5 次方', 1e-9],
  ['temp-coef', { ask: 'd', g: '3.0', r: '27' }, { 0: 30 }, '另算：3 的 3 次方', 1e-9],
  ['catalyst', { ask: 'r', E1: '75.3', E2: '56.5', T: '298.15' }, { 0: Math.exp(18800 / RG / 298.15) }, '另算：指数式', 1e-6],
  ['catalyst', { ask: 'E2', E1: '75.3', r: '2000', T: '298.15', H: '-98.0' }, { 0: 75.3 - RG * .29815 * ln(2000), 1: 173.3 }, '另算：Ea逆 = Ea正 − ΔH', 1e-6],
  ['rate-change', { od: '2 1', f: '2 2' }, { 0: 8 }, '2.5 节质量作用定律', 1e-9],
  ['rate-change', { od: '1 0.5', f: '3 4' }, { 0: 6 }, '另算', 1e-9],

  ['rydberg', { ask: 'l', n1: '2', n2: '4', Z: '1' }, { 0: 486.1 }, '例 1（3.1 节），Hβ', 5e-4],
  ['rydberg', { ask: 'l', n1: '2', n2: '3', Z: '1' }, { 0: 656.3 }, '3.1 节表里的 Hα', 5e-4],
  ['rydberg', { ask: 'n2', n1: '2', l: '434.0', Z: '1' }, { 0: 5 }, '3.1 节表里的 Hγ'],
  ['photon', { by: 'l', l: '589.0' }, { 0: 6.626e-34 * 2.998e8 / 589e-9 }, '另算：hc/λ', 1e-6],
  ['photon', { by: 'Em', Em: '1312' }, { 1: 2.179e-18 }, '3.1 节：1312 kJ/mol 是 2.179e-18 J', 1e-3],
  ['bohr', { Z: '1', n: '1' }, { 0: -13.6, 1: 52.9, 2: 1312 }, '3.1 节玻尔公式', 1e-3],
  ['bohr', { Z: '2', n: '1' }, { 0: -54.4 }, '3.1 节 He⁺', 1e-3],
  ['de-broglie', { m: '9.109e-31', u: '1.0e6' }, { 0: .7274 }, '另算：h/(mv)', 1e-3],
  ['de-broglie', { m: '9.109e-31', u: '1.0e6', dx: '0.10' }, { 1: 5.79e5 }, '另算：h/(4πmΔx)', 2e-3],
  ['e-config', { el: 'Fe^3+' }, { 0: '3d⁵', 1: 5, 2: 'VIII' }, '例 4（3.2 节）同类'],
  ['e-config', { el: 'Cr' }, { 0: '3d⁵4s¹', 1: 6, 2: 'VIB' }, '例 4（3.2 节）的例外元素'],
  ['e-config', { el: '30' }, { 0: '3d¹⁰4s²', 1: 0, 2: 'ds 区，IIB' }, '另查：锌'],
  ['e-config', { el: 'S^2-' }, { 0: '3s²3p⁶', 1: 0, 2: 'VIA' }, '另查：硫离子和氩同构型'],
  ['slater', { el: 'K', o: '4s' }, { 0: 2.20 }, '例 3（3.2 节）', 1e-6],
  ['slater', { el: 'K', o: '3d' }, { 0: 1.00 }, '例 3（3.2 节）', 1e-6],
  ['slater', { el: 'Li', o: '2s' }, { 0: 1.30 }, '3.2 节锂', 1e-6],
  ['vsepr', { f: 'SO4^2-' }, { 0: '正四面体', 1: 4, 2: 0 }, '例 8（3.4 节）'],
  ['vsepr', { f: 'XeF4' }, { 0: '平面正方形', 1: 6, 2: 2 }, '例 8（3.4 节）'],
  ['vsepr', { f: 'H2O' }, { 0: 'V 形', 1: 4, 2: 2 }, '3.4 节水'], ['vsepr', { f: 'NO2' }, { 0: 'V 形', 1: 3 }, '3.4 节：半个进成整数'],
  ['radius-ratio', { a: '95', b: '181' }, { 0: .525, 1: 'NaCl' }, '3.6 节 NaCl'],
  ['radius-ratio', { a: '169', b: '181' }, { 0: .934, 1: 'CsCl' }, '3.6 节 CsCl'],
  ['born-haber', { ask: 'U', x: '1', f: '-411.2', s: '107.5', I: '495.8', D: '243', A: '348.6' }, { 0: 787.4 }, '例 11（3.6 节）', 1e-5],
  ['born-haber', { ask: 'f', x: '1', U: '787.4', s: '107.5', I: '495.8', D: '243', A: '348.6' }, { 0: -411.2 }, '例 11 倒过来', 1e-5],
  ['cell-density', { ask: 'd', tp: 'fcc', by: 'r', r: '128', M: '63.55' }, { 0: 4 * 63.55 / 6.022e23 / (2 * Math.SQRT2 * 128e-10) ** 3 }, '3.7 节铜', 1e-6],
  ['cell-density', { ask: 'a', tp: 'NaCl', M: '58.44', d: '2.165' }, { 0: 564 }, '另查：NaCl 晶胞 564 pm', 1e-3],
  ['cell-density', { ask: 'M', tp: 'bcc', by: 'a', a: '287', d: '7.87' }, { 0: 56.0 }, '另查：α 铁', .01],
  ['dipole', { ask: 'b', m: '1.85', q: '104.5' }, { 0: 1.51 }, '例 9（3.5 节）'],
  ['dipole', { ask: 'm', b: '1.51', q: '104.5' }, { 0: 1.85 }, '例 9 倒过来'],

  ['dev', { data: '60.52 60.48 60.57 60.45 60.53', mu: '60.66' }, { 0: 60.51, 1: .046, 6: -.15 }, '例 1（4.4 节）', .012],
  ['dev', { data: '2 4 4 4 5 5 7 9' }, { 0: 5, 1: Math.sqrt(32 / 7), 3: 1.5 }, '另算', 1e-9],
  ['ci', { by: 'x', m: '60.51', s: '0.046', n: '5', P: 95 }, { 0: 2.78 * .046 / Math.sqrt(5) }, '例 3（4.5 节）', 1e-6],
  ['ci', { by: 'd', data: '60.52 60.48 60.57 60.45 60.53', P: 95 }, { 0: .0576, 1: 60.51 }, '例 3，由原始数据算', .01],
  ['q-test', { data: '0.1012 0.1014 0.1016 0.1025', P: 90 }, { 0: '保留', 1: .69 }, '例 4（4.5 节）', 5e-3],
  ['q-test', { data: '10.1 10.2 10.2 10.3 12.0', P: 90 }, { 0: '舍去', 1: 1.7 / 1.9 }, '另算'],
  ['grubbs', { data: '0.1012 0.1014 0.1016 0.1025' }, { 0: '保留', 1: .000825 / Math.sqrt((.000475 ** 2 + .000275 ** 2 + .000075 ** 2 + .000825 ** 2) / 3) }, '例 4（4.5 节）的数据', 1e-6],
  ['grubbs', { data: '10.1 10.2 10.2 10.3 12.0' }, { 0: '舍去' }, '另算'],
  ['four-d', { data: '0.1012 0.1014 0.1016 0.1025' }, { 0: '舍去', 1: 5.33e-4 }, '例 4（4.5 节）'],
  ['four-d', { data: '10.10 10.20 10.30 10.35' }, { 0: '保留' }, '另算'],
  ['t-mu', { by: 'x', m: '60.51', s: '0.046', n: '5', mu: '60.66', P: 95 }, { 0: '有显著性差异', 1: 7.29 }, '例 5(1)（4.5 节）'],
  ['t-mu', { by: 'x', m: '60.51', s: '0.046', n: '5', mu: '60.55', P: 95 }, { 0: '没有显著性差异', 1: 1.94 }, '另算'],
  ['t-two', { m1: '60.51', s1: '0.046', n1: '5', m2: '60.62', s2: '0.062', n2: '4', P: 95 }, { 0: '有显著性差异', 1: 3.07, 2: 1.82 }, '例 5(2)（4.5 节）'],
  ['t-two', { m1: '10.00', s1: '0.010', n1: '5', m2: '10.02', s2: '0.080', n2: '5', P: 95 }, { 0: '精密度', 1: 64 }, '另算：F 超过 6.39'],
  ['sig-round', { by: 'e', ex: '0.0121*25.64*1.05782' }, { 0: .328 }, '4.6 节乘除规则', 1e-9],
  ['sig-round', { by: 'e', ex: '50.1+1.45+0.5812' }, { 0: 52.1 }, '4.6 节加减规则', 1e-9],
  ['sig-round', { by: 'r', x: '0.32665', n: '4' }, { 0: .3266 }, '四舍六入五成双', 1e-9], ['sig-round', { by: 'r', x: '0.326651', n: '4' }, { 0: .3267 }, '五后有数要进', 1e-9],
  ['sig-round', { by: 'p', q: 'pH 4.74' }, { 0: 1.8e-5 }, '4.6 节对数规则', .02],
  ['titer', { ask: 'T', k: '6', M: '55.85', c: '0.02000', V: '21.50', m: '0.2500' }, { 0: 6.702e-3, 1: .5764 }, '例 7（4.7 节）', 1e-3],
  ['titer', { ask: 'c', k: '6', M: '55.85', T: '0.006702' }, { 0: .02000 }, '例 7 倒过来', 1e-3],
  ['standardize', { ask: 'c', bs: 'khp', m: '0.5105', V: '0.02486' }, { 0: .1006 }, '例 6（4.7 节）', 1e-3],
  ['standardize', { ask: 'c', bs: 'na', m: '0.1325', V: '0.02460' }, { 0: .1016 }, '5.8 节碳酸钠标定盐酸', 1e-3],
  ['standardize', { ask: 'm', bs: 'na', c: '0.1' }, { 0: .106 }, '5.8 节：称 0.11～0.16 g', .01],
  ['direct-w', { ask: 'w', c: '0.02000', V: '22.35', k: '5/2', M: '56.08', m: '0.2500', fr: '1' }, { 0: .2507 }, '例 9（4.7 节）', 1e-3],
  ['direct-w', { ask: 'c', c: '0.1000', V: '21.80', k: '1', V0: '20.00' }, { 0: .1090 }, '另算', 1e-3],
  ['back-titr', { c1: '0.2600', V1: '25.00', c2: '0.2450', V2: '12.50', j: '1', k: '1/2', M: '100.09', m: '0.1750' }, { 0: (6.5 - 3.0625) / 2 * .10009 / .175 }, '例 8（4.7 节）', 1e-5],
  ['back-titr', { c1: '0.5000', V1: '50.00', c2: '0.1000', V2: '20.00', j: '1', k: '1', M: '40.00', m: '1.000' }, { 0: .92 }, '另算', 1e-6],
  ['factor', { w: '55.84', a: 'Fe', b: 'Fe2O3' }, { 0: 55.84 * 159.69 / 2 / 55.85 }, '例 2（4.1 节）', 5e-4],
  ['factor', { w: '10.00', a: 'P', b: 'P2O5' }, { 0: 22.91 }, '另算：141.94/(2×30.97)', 1e-3],
  ['error-prop', { by: 'm', rows: '0.5105 0.000141\n24.86 0.0141' }, { 0: Math.hypot(.000141 / .5105, .0141 / 24.86) }, '例 3（4.4 节）', 1e-6],
  ['error-prop', { by: 'a', rows: '20.00 0.01\n0.00 0.01' }, { 0: .01 * Math.SQRT2 }, '4.4 节：一次滴定体积', 1e-6],
  ['sampling', { Q: '30', d: '4', K: '0.2' }, { 0: 3, 1: 3.75, 2: 3.2 }, '例 1（4.1 节）', 1e-6],
  ['sampling', { Q: '16', d: '2', K: '0.5' }, { 0: 3, 1: 2 }, '另算：刚好等于最少量', 1e-6],
  ['min-sample', { by: 'm', e: '0.0001', r: '0.1' }, { 0: .2 }, '4.4 节：不少于 0.2 g', 1e-9],
  ['min-sample', { by: 'V', e: '0.01', r: '0.1' }, { 0: 20 }, '4.4 节：不少于 20 mL', 1e-9],

  ['ph-strong', { ask: 'pH', ab: 'a', c: '0.010', z: '1' }, { pH: 2.00 }, '例 8 回头看（5.5 节）', 1e-3],
  ['ph-strong', { ask: 'pH', ab: 'a', c: '1.0e-7', z: '1' }, { pH: 6.79 }, '另算：二次方程', 1e-3], ['ph-strong', { ask: 'c', ab: 'b', pH: '12.00', z: '2' }, { 0: .005 }, '另算：Ba(OH)₂', 1e-6],
  ['ph-weak-acid', { ask: 'pH', c: '0.10', K: '1.76e-5' }, { pH: 2.88 }, '例 4(1)（5.4 节）', 2e-3],
  ['ph-weak-acid', { ask: 'pH', c: '0.010', K: '1.4e-3' }, { pH: 2.51 }, '例 4(2)（5.4 节）', 2e-3],
  ['ph-weak-acid', { ask: 'pH', c: '1.0e-4', K: '4.93e-10' }, { pH: 6.61 }, '例 4(3)（5.4 节）', 2e-3],
  ['ph-weak-acid', { ask: 'K', c: '0.10', pH: '2.8790' }, { 0: 1.77e-5 }, '例 4(1) 倒过来', .01], ['ph-weak-acid', { ask: 'c', K: '1.76e-5', pH: '2.8796' }, { 0: .10 }, '例 4(1) 倒过来', .01],
  ['ph-weak-base', { ask: 'pH', c: '0.10', K: '1.77e-5' }, { pH: 11.12 }, '例 4 同类，氨水', 1e-3],
  ['ph-weak-base', { ask: 'pH', c: '0.10', K: '5.68e-10' }, { pH: 8.88 }, '例 5（5.4 节）', 1e-3],
  ['ph-salt', { ty: 'a', c: '0.10', K: '1.76e-5' }, { pH: 8.88 }, '例 5（5.4 节）', 1e-3],
  ['ph-salt', { ty: 'b', c: '0.10', Kb: '1.77e-5' }, { pH: 5.12 }, '例 5 回头看，氯化铵', 1e-3],
  ['ph-poly', { ab: 'a', c: '0.040', K: '4.30e-7 5.61e-11' }, { pH: 3.88, 'A^{2-}': 5.6e-11 }, '例 6(1)（5.4 节）', 3e-3],
  ['ph-poly', { ab: 'b', c: '0.10', K: '4.30e-7 5.61e-11' }, { pH: 11.63 }, '例 6(2)（5.4 节）', 1e-3],
  ['ph-ampho', { ty: 'h', c: '0.10', K1: '7.52e-3', K2: '6.23e-8' }, { pH: 4.68 }, '例 7(1)（5.4 节）', 1e-3],
  ['ph-ampho', { ty: 'h', c: '0.10', K1: '6.23e-8', K2: '2.2e-13' }, { pH: 9.85 }, '例 7(2)（5.4 节）', 1e-3],
  ['ph-ampho', { ty: 'n', c: '0.10', K: '1.76e-5', Kb: '1.77e-5' }, { pH: 7.00 }, '另算：醋酸铵', 1e-3],
  ['ph-buffer', { ask: 'pH', ty: 'a', K: '1.76e-5', ca: '0.10', cb: '0.10' }, { pH: 4.75 }, '例 8(1)（5.5 节）', 1e-3],
  ['ph-buffer', { ask: 'r', ty: 'a', K: '1.76e-5', pH: '5.00' }, { 0: 1.76 }, '例 9（5.5 节）的比值', 1e-6],
  ['ph-buffer', { ask: 'pH', ty: 'b', Kb: '1.77e-5', ca: '0.10', cb: '0.20' }, { pH: 9.55 }, '另算：14 − 4.75 + lg2', 1e-3],
  ['buffer-add', { V: '1.0', ca: '0.10', cb: '0.10', K: '1.76e-5', ab: 'a', n: '0.010' }, { 0: 4.67, 1: 4.75 }, '例 8(2)（5.5 节）', 1e-3],
  ['buffer-add', { V: '1.0', ca: '0.10', cb: '0.10', K: '1.76e-5', ab: 'b', n: '0.010' }, { 0: 4.84 }, '例 8(3)（5.5 节）', 1e-3],
  ['buffer-add', { V: '1.0', ca: '0.10', cb: '0.10', K: '1.76e-5', ab: 'a', n: '0.15' }, { 0: 1.30 }, '另算：强酸过量 0.05', 2e-3],
  ['buffer-prep', { ty: 'n', pH: '5.00', K: '1.76e-5', c1: '0.20', V1: '100', c2: '0.10' }, { 0: 128 }, '例 9（5.5 节）', 5e-3],
  ['buffer-prep', { ty: 'm', pH: '4.75448733', K: '1.76e-5', c1: '0.20', c3: '0.20', V: '500' }, { 0: 250, 1: 250 }, '另算：pH = pKa，各半', 1e-5],
  ['buffer-prep', { ty: 's', pH: '5.00', K: '1.76e-5', c3: '0.20', V3: '100', c2: '0.10' }, { 0: 200 / 2.76 }, '另算：20/2.76 mmol', 1e-5],
  ['buffer-cap', { c: '0.20', K: '1.76e-5', pH: '4.754487' }, { 0: .576 * .2, 1: .1152 }, '5.5 节：最大 0.576c', 2e-3],
  ['buffer-cap', { c: '0.20', K: '1.76e-5', pH: '5.754487' }, { 0: 2.303 * .2 * 10 / 121 }, '另算：差一个 pH 单位', 5e-3],
  ['common-ion', { c: '0.10', K: '1.76e-5', ty: 's', c2: '0.10' }, { pH: 4.75, 1: 1.76e-4, 2: .0132 }, '例 1（5.2 节）', 5e-3],
  ['common-ion', { c: '0.10', K: '1.76e-5', ty: 'h', c2: '0.10' }, { pH: 1.00, 1: 1.76e-4 }, '另算：强酸也一样', 2e-3],
  ['delta', { pH: '5.00', K: '1.76e-5', c: '0.10' }, { 0: .36, 1: .64, 2: .036 }, '例 2（5.3 节）', .01],
  ['delta', { pH: '7.40', K: '4.30e-7 5.61e-11' }, { 0: .085, 1: .914, 2: .0013 }, '例 3（5.3 节）', .01],
  ['ka-kb', { by: 'K', K: '1.76e-5' }, { 0: 5.68e-10, 1: 4.75 }, '例 5（5.4 节）', 1e-3], ['ka-kb', { by: 'K', K: '4.30e-7 5.61e-11' }, { 1: 1.78e-4 }, '例 6（5.4 节）', 2e-3], ['ka-kb', { by: 'pb', K: '4.75' }, { 0: 5.62e-10 }, '另算：10^-9.25', 2e-3],
  ['dilution-law', { ask: 'a', c: '0.10', K: '1.76e-5' }, { 0: .0132 }, '5.2 节稀释定律表', .01],
  ['dilution-law', { ask: 'K', c: '0.10', a: '1.32' }, { 0: 1.766e-5 }, '同上倒过来', 2e-3],
  ['ph-mix', { a: 'wa', c1: '0.20', V1: '50', K1: '1.76e-5', b: 'sb', c2: '0.10', V2: '50' }, { pH: 4.75 }, '例 8(1)：剩下的和生成的一样多', 1e-3],
  ['ph-mix', { a: 'wa', c1: '0.1000', V1: '20.00', K1: '1.76e-5', b: 'sb', c2: '0.1000', V2: '20.00' }, { pH: 8.73 }, '5.7 节醋酸的计量点', 1e-3],
  ['ph-mix', { a: 'sa', c1: '0.10', V1: '50', b: 'sb', c2: '0.10', V2: '49.9' }, { pH: 4.00 }, '另算：剩 1e-4', 2e-3],
  ['titr-key', { ty: 'sa', c0: '0.1000', V0: '20.00', c: '0.1000' }, { 0: 7, 1: 5.40, 2: '溴百里酚蓝' }, '5.7 节：突跃 4.30～9.70', 1e-3],
  ['titr-key', { ty: 'wa', c0: '0.1000', V0: '20.00', c: '0.1000', K: '1.76e-5' }, { 0: 8.73, 1: 1.95, 2: '酚酞' }, '5.7 节：突跃 7.75～9.70', 3e-3],
  ['titr-key', { ty: 'wa', c0: '0.1000', V0: '20.00', c: '0.1000', K: '4.93e-10' }, { 2: '没有合适' }, '5.7 节：HCN 不能直接滴定'],
  ['titr-err', { ty: 'sa', p: '4.0', c: '0.050' }, { 0: -.0020 }, '例 11(1)（5.7 节）', 1e-3],
  ['titr-err', { ty: 'wa', p: '9.0', c: '0.050', K: '1.76e-5' }, { 0: .00014 }, '例 11(2)（5.7 节）', .03],
  ['titr-err', { ty: 'wa', p: '6.2', c: '0.050', K: '1.76e-5' }, { 0: -.0346 }, '例 11(2)（5.7 节）', .01],
  ['titr-poly', { ab: 'a', c: '0.10', K: '7.52e-3 6.23e-8 2.2e-13' }, { 0: 2, '第 1 计量点': 4.70, '第 2 计量点': 9.74 }, '例 12(1)（5.7 节）', 1e-3],
  ['titr-poly', { ab: 'a', c: '0.10', K: '5.90e-2 6.40e-5' }, { 0: 1, '第 1 计量点': 8.36 }, '5.8 节草酸：两个质子一起滴', 5e-3],
  ['titr-poly', { ab: 'b', c: '0.10', K: '4.30e-7 5.61e-11' }, { 0: 2, '第 1 计量点': 8.31 }, '例 12(2)（5.7 节）', 3e-3],
  ['mix-alkali', { c: '0.2000', V1: '15.33', V2: '20.98', by: 'm', m: '0.5000' }, { 0: '碳酸钠和碳酸氢钠', 1: .6499, 2: .1899 }, '例 13（5.8 节）', 5e-4],
  ['mix-alkali', { c: '0.1000', V1: '25.00', V2: '10.00', by: 'V', V: '20.00' }, { 0: '氢氧化钠和碳酸钠', 1: .075, 2: .05 }, '5.8 节混合碱的表', 1e-6],
  ['kjeldahl', { ty: 'f', c: '0.1000', V: '21.80', m: '0.1500' }, { 0: .2036 }, '5.8 节甲醛法', 5e-4],
  ['kjeldahl', { ty: 'r', c: '0.1000', V: '20.00', ca: '0.1000', Va: '50.00', m: '0.2000', F: '6.25' }, { 0: 3 * .01401 / .2, 1: 3 * .01401 / .2 * 6.25 }, '另算：返滴定', 1e-6],
  ['indicator', { pH: '2.0', pk: '3.4' }, { 0: '红', 1: .040 }, '例 10（5.6 节）', .01], ['indicator', { pH: '4.0', pk: '3.4' }, { 0: '橙', 1: 4.0 }, '例 10（5.6 节）', .01], ['indicator', { pH: '6.0', pk: '3.4' }, { 0: '黄', 1: 400 }, '例 10（5.6 节）', .01]
];
const pick = (r, k) => /^\d+$/.test(k) ? r.ans[k] : r.ans.find(a => k === 'pH' ? /^\\mathrm\{pH\}=/.test(a.tex) : a.t.includes(k) || a.tex.includes(k));
for (const [id, vals, want, src, tol = 6e-3, map] of C) {
  if (only && id !== only) continue; cnt[id] = (cnt[id] || 0) + 1; let r; try { r = S.run(id, vals); } catch (e) { fail(id, src, '报错：' + e.message, e instanceof TypeError ? e.stack.split('\n')[1] : ''); continue; }
  for (const k in want) { n1++; const a = pick(r, k), w = want[k]; if (!a) { fail(id, src, '没有“' + k + '”这一项'); continue; } const g = map ? map(a.val) : a.val, ok = typeof w === 'string' ? (S.plain('$' + a.tex + '$') + a.val).replace(/\s/g, '').includes(w.replace(/\s/g, '')) : k === 'pH' || /计量点/.test(k) ? Math.abs(g - w) < .0151 : near(+g, w, tol); if (!ok) fail(id, src, `第 ${k} 项得 ${typeof g === 'number' ? +g.toPrecision(6) : g}，应当是 ${typeof w === 'number' ? +w.toPrecision(6) : w}`); else if (V) console.log(`  ${id}  ${src}  ${S.plain('$' + a.tex + '$')}`); }
}
const L = S.list().filter(t => t.ch <= 5 && (!only || t.id === only)); L.forEach(t => { if ((cnt[t.id] || 0) < 2) fail(t.id, `只对过 ${cnt[t.id] || 0} 道`); });

/* ---------- 二、近似和严格比 ---------- */
let seed = 20240607; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }, U = (a, b) => a + (b - a) * rnd(), LU = (a, b) => Math.pow(10, U(lg(a), lg(b))), s4 = x => String(+x.toPrecision(4));
// 这里的严格解另写一遍：用分布系数列电荷平衡，再二分 pH
function strict(sp, na) { const f = p => { const h = 10 ** -p; let q = h - KW / h + na; for (const { c, K, z } of sp) { const d = [1]; K.forEach((k, i) => d.push(d[i] * k / h)); const D = d.reduce((a, b) => a + b); d.forEach((y, i) => { q += c * (z - i) * y / D; }); } return q; }; let a = -2, b = 17; for (let i = 0; i < 100; i++) { const m = (a + b) / 2; f(m) > 0 ? a = m : b = m; } return (a + b) / 2; }
const pHof = r => pick(r, 'pH').val;
function comp(name, id, gen, lim) { if (only && id !== only) return; let mx = 0, w = 0, n = 0, over = 0; for (let i = 0; i < 100; i++) { const [vals, ex, get = pHof, rel] = gen(); let r; try { r = S.run(id, vals); } catch (e) { fail(name, JSON.stringify(vals), e.message); continue; } n++; n2++; const g = get(r), e = rel ? Math.abs(g - ex) / Math.max(Math.abs(ex), 1e-300) : Math.abs(g - ex); if (r.warn) w++; if (!(e <= lim)) { if (r.warn && /近似|严格|实际/.test(r.warn)) over++; else { fail(name, JSON.stringify(vals), `得 ${g}，严格 ${ex}`); } } else mx = Math.max(mx, e); } lines.push(`${name}：${n} 组，最大偏差 ${mx.toPrecision(2)}${rel_(name)}${over ? `，另有 ${over} 组超过 ${lim}，都写了提醒` : ''}`); }
const rel_ = n => /相对/.test(n) ? '' : ''; const K2s = () => { const a = LU(1e-7, 1e-2), b = a / LU(20, 1e6); return [+s4(a), +s4(b)]; };
comp('一元弱酸 pH', 'ph-weak-acid', () => { const c = +s4(LU(1e-4, 1)), K = +s4(LU(1e-11, 1e-2)); return [{ ask: 'pH', c: String(c), K: String(K) }, strict([{ c, K: [K], z: 0 }], 0)]; }, .03);
comp('一元弱碱 pH', 'ph-weak-base', () => { const c = +s4(LU(1e-4, 1)), K = +s4(LU(1e-11, 1e-2)); return [{ ask: 'pH', c: String(c), K: String(K) }, strict([{ c, K: [KW / K], z: 1 }], 0)]; }, .03);
comp('盐水解 pH', 'ph-salt', () => { const c = +s4(LU(1e-3, 1)), K = +s4(LU(1e-11, 1e-3)); return [{ ty: 'a', c: String(c), K: String(K) }, strict([{ c, K: [K], z: 0 }], c)]; }, .03);
comp('强酸强碱 pH', 'ph-strong', () => { const c = +s4(LU(1e-9, 1)), b = rnd() < .5; return [{ ask: 'pH', ab: b ? 'b' : 'a', c: String(c), z: '1' }, strict([], b ? c : -c)]; }, .01);
comp('多元酸 pH', 'ph-poly', () => { const c = +s4(LU(1e-3, 1)), K = K2s(); return [{ ab: 'a', c: String(c), K: K.join(' ') }, strict([{ c, K, z: 0 }], 0)]; }, .05);
comp('多元碱 pH', 'ph-poly', () => { const c = +s4(LU(1e-3, 1)), K = K2s(); return [{ ab: 'b', c: String(c), K: K.join(' ') }, strict([{ c, K, z: 0 }], 2 * c)]; }, .05);
comp('酸式盐 pH', 'ph-ampho', () => { const c = +s4(LU(1e-3, 1)), K = K2s(); return [{ ty: 'h', c: String(c), K1: String(K[0]), K2: String(K[1]) }, strict([{ c, K, z: 0 }], c)]; }, .05);
comp('弱酸弱碱盐 pH', 'ph-ampho', () => { const c = +s4(LU(1e-2, 1)), a = +s4(LU(1e-9, 1e-3)), b = +s4(LU(1e-9, 1e-3)); return [{ ty: 'n', c: String(c), K: String(a), Kb: String(b) }, strict([{ c, K: [a], z: 0 }, { c, K: [KW / b], z: 1 }], 0)]; }, .05);
comp('缓冲溶液 pH', 'ph-buffer', () => { const a = +s4(LU(1e-2, 1)), b = +s4(LU(1e-2, 1)), K = +s4(LU(1e-10, 1e-3)); return [{ ask: 'pH', ty: 'a', ca: String(a), cb: String(b), K: String(K) }, strict([{ c: a + b, K: [K], z: 0 }], b)]; }, .05);
comp('缓冲加酸碱 pH', 'buffer-add', () => { const a = +s4(LU(1e-2, 1)), b = +s4(LU(1e-2, 1)), K = +s4(LU(1e-10, 1e-3)), n = +s4(LU(1e-3, 1)), ac = rnd() < .5; return [{ V: '1.0', ca: String(a), cb: String(b), K: String(K), ab: ac ? 'a' : 'b', n: String(n) }, strict([{ c: a + b, K: [K], z: 0 }], b + (ac ? -n : n)), r => r.ans[0].val]; }, .031);
comp('配缓冲（配成后的 pH）', 'buffer-prep', () => { const K = +s4(LU(1e-9, 1e-4)), p = +(-lg(K) + U(-1, 1)).toFixed(2), c = +s4(LU(.05, 1)); return [{ ty: 'n', pH: p.toFixed(2), K: String(K), c1: String(c), V1: '100', c2: '0.10' }, p, r => { const y = r.ans[0].val, T = 100 + y; return strict([{ c: c * 100 / T, K: [K], z: 0 }], .1 * y / T); }]; }, .05);
comp('同离子效应 pH', 'common-ion', () => { const c = +s4(LU(1e-2, 1)), d = +s4(LU(1e-2, 1)), K = +s4(LU(1e-9, 1e-3)); return [{ ty: 's', c: String(c), c2: String(d), K: String(K) }, strict([{ c: c + d, K: [K], z: 0 }], d)]; }, .05);
comp('混合溶液 pH', 'ph-mix', () => { const T = ['sa', 'sb', 'wa', 'wb'], a = T[Math.floor(rnd() * 4)], b = T[Math.floor(rnd() * 4)], c = [+s4(LU(1e-2, 1)), +s4(LU(1e-2, 1))], v = [+s4(U(10, 100)), +s4(U(10, 100))], K = [+s4(LU(1e-9, 1e-3)), +s4(LU(1e-9, 1e-3))], sp = []; let na = 0; [a, b].forEach((t, i) => { const q = c[i] * v[i] / (v[0] + v[1]); if (t === 'sa') na -= q; if (t === 'sb') na += q; if (t === 'wa') sp.push({ c: q, K: [K[i]], z: 0 }); if (t === 'wb') sp.push({ c: q, K: [KW / K[i]], z: 1 }); }); return [{ a, b, c1: String(c[0]), c2: String(c[1]), V1: String(v[0]), V2: String(v[1]), K1: String(K[0]), K2: String(K[1]) }, strict(sp, na)]; }, 1e-6);
comp('滴定突跃两端的差', 'titr-key', () => { const c0 = +s4(LU(.02, .5)), c = +s4(LU(.02, .5)), K = +s4(LU(1e-7, 1e-3)), Vs = c0 * 20 / c, at = f => { const T = 20 + Vs * f; return strict([{ c: c0 * 20 / T, K: [K], z: 0 }], c * Vs * f / T); }; return [{ ty: 'wa', c0: String(c0), V0: '20.00', c: String(c), K: String(K) }, at(1.001) - at(.999), r => r.ans[1].val]; }, 1e-6);
comp('终点误差（相对偏差）', 'titr-err', () => { const c = +s4(LU(.01, .2)), K = +s4(LU(1e-7, 1e-3)), p = +U(5, 11).toFixed(2), h = 10 ** -p, na = KW / h - h + c * K / (h + K); return [{ ty: 'wa', p: p.toFixed(2), c: String(c), K: String(K) }, na / c - 1, r => r.ans[0].val]; }, 1e-9);
comp('解离度（相对偏差）', 'dilution-law', () => { const c = +s4(LU(1e-3, 1)), K = +s4(LU(1e-8, 1e-2)); return [{ ask: 'a', c: String(c), K: String(K) }, (-K + Math.sqrt(K * K + 4 * K * c)) / 2 / c, r => r.ans[0].val, 1]; }, .025);
comp('恒压平衡的转化率', 'eq-comp', () => { const K = +s4(LU(1e-8, 1e6)), p = +s4(U(50, 1000)), a = +s4(U(.5, 5)), b = +s4(U(.5, 5)), w = +s4(U(0, 5)), f = x => 2 * ln(2 * x) - ln(a - x) - 3 * ln(b - 3 * x) + 2 * ln(a + b + w - 2 * x) - 2 * ln(p / 100) - ln(K); let l = 0, h = Math.min(a, b / 3); for (let i = 0; i < 200; i++) { const m = (l + h) / 2; f(m) < 0 ? l = m : h = m; } return [{ eq: 'N2(g) + 3H2(g) = 2NH3(g)', K: String(K), mode: 'P', n0: `${a} ${b} 0`, p: String(p), inert: String(w) }, (l + h) / 2 / a, r => pick(r, 'alpha(\\ch{N_2').val]; }, 1e-6);
comp('溶液平衡的转化率（相对偏差）', 'eq-comp', () => { const K = +s4(LU(1e-12, 1)), c = +s4(LU(1e-3, 1)); return [{ eq: 'HAc(aq) = H+(aq) + Ac-(aq)', K: String(K), mode: 'c', n0: `${c} 0 0` }, 2 / (1 + Math.sqrt(1 + 4 * c / K)), r => r.ans[0].val, 1]; }, 1e-6);
comp('平衡常数来回算（相对偏差）', 'k-from', () => { const a = +U(1, 99).toFixed(1), p = +s4(U(20, 500)), q = a / 100; return [{ eq: 'N2O4(g) = 2NO2(g)', mode: 'P', n0: '1.00 0', by: 'a', who: 'N2O4(g)', a: String(a), p: String(p) }, 4 * q * q * p / 100 / (1 - q * q), r => r.ans[0].val, 1]; }, 1e-9);
comp('范特霍夫方程来回算（相对偏差）', 'vant-hoff', () => { const K1 = +s4(LU(1e-8, 1e8)), H = +s4(U(-150, 150)) || 1, a = +s4(U(280, 600)), b = a + +s4(U(20, 200)), K2 = K1 * Math.exp(H * 1000 / RG * (1 / a - 1 / b)); return [{ ask: 'H', K1: String(K1), K2: String(K2), T1: String(a), T2: String(b) }, H, r => r.ans[0].val, 1]; }, 1e-9);
comp('阿仑尼乌斯方程来回算（相对偏差）', 'arrhenius', () => { const k = +s4(LU(1e-6, 1)), E = +s4(U(30, 250)), a = +s4(U(280, 600)), b = a + +s4(U(5, 80)), k2 = k * Math.exp(E * 1000 / RG * (1 / a - 1 / b)); return [{ ask: 'T2', k1: String(k), k2: String(k2), T1: String(a), Ea: String(E) }, b, r => r.ans[0].val, 1]; }, 1e-9);
comp('稀溶液蒸气压下降（相对偏差）', 'vapor-low', () => { const m = +s4(LU(.1, 20)), M = +s4(U(50, 400)), x = m / M / (m / M + 100 / 18.02); return [{ p0: '3.17', mB: String(m), M: String(M), mA: '100.0', MA: '18.02' }, 3.17 * x, r => r.ans[1].val, 1]; }, 1e-9);
comp('标准偏差（相对偏差）', 'dev', () => { const n = 3 + Math.floor(rnd() * 7), a = Array.from({ length: n }, () => U(20, 21).toFixed(3)), m = a.reduce((x, y) => x + +y, 0) / n; return [{ data: a.join(' ') }, Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (n - 1)), r => r.ans[1].val, 1]; }, 1e-8);
// 盖斯定律：用三条生成反应凑，和生成焓表对
comp('盖斯定律', 'hess', () => { const q = () => +(U(-500, 200)).toFixed(2), a = q(), b = q(), c = q(), x = 1 + Math.floor(rnd() * 3); return [{ by: 'H', rows: `C(s) + O2(g) = CO2(g)  ${a}\nH2(g) + 1/2O2(g) = H2O(l)  ${b}\nC(s) + 2H2(g) = CH4(g)  ${c}`, eq: `${x}CH4(g) + ${2 * x}O2(g) = ${x}CO2(g) + ${2 * x}H2O(l)` }, x * (a + 2 * b - c), r => r.ans[0].val]; }, 1e-6);
// 修约：用整数做四舍六入五成双，另写一遍
if (!only) { let k = 0; for (let i = 0; i < 2000; i++) { const d = 5 + Math.floor(rnd() * 3), a = Math.floor(rnd() * 9 * 10 ** (d - 1)) + 10 ** (d - 1), f = i % 4 === 0 ? Math.floor(a / 100) * 100 + 50 : a, n = d - 2, q = Math.floor(f / 100), r = f % 100, up = r > 50 || r === 50 && q % 2 === 1, w = (q + (up ? 1 : 0)) * 100, e = Math.floor(rnd() * 9) - 6, x = +(f + 'e' + e); if (!near(S.round(x, n), +(w + 'e' + e), 1e-12)) { fail('修约', x, n, S.round(x, n)); } k++; } n2 += k; lines.push(`四舍六入五成双：${k} 个数，和整数算法一致`); }

/* ---------- 三、乱填、排版、站点 ---------- */
let katex = null; try { katex = require(process.env.KATEX_PATH || R + '/nodetools/node_modules/katex'); } catch (e) { console.log('没有 KaTeX，式子没有排版检查'); }
if (fs.existsSync(A + 'solve-b.js')) { try { require(A + 'solve-b.js'); } catch (e) { fail('solve-b.js 加载不了', e.message); } }
const MAC = JSON.parse(fs.readFileSync(R + '/src/macros.json', 'utf8')), ids = new Set(); fs.readdirSync(R + '/src').filter(f => /\.sec$/.test(f)).forEach(f => { for (const m of fs.readFileSync(R + '/src/' + f, 'utf8').matchAll(/^@node (\S+)/gm)) ids.add(m[1]); }); const seen = new Set(); let nt = 0;
const chMac = Object.assign({}, MAC), chk = (id, s, w) => { if (/NaN(?!O)|undefined|\[object|null/.test(s)) return fail(id, w, '出现坏字：' + s.slice(0, 160)); if ((s.match(/\$/g) || []).length % 2) return fail(id, w, '美元号不成对：' + s.slice(0, 160)); if (!katex) return; s.replace(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g, (m, a, b) => { if (seen.has(m)) return ''; seen.add(m); nt++; try { katex.renderToString(a || b, { displayMode: !!a, throwOnError: true, macros: Object.assign({}, chMac), strict: 'ignore' }); } catch (e) { fail(id, w, 'TeX：' + e.message.slice(0, 150)); } return ''; }); if (!/pick|=/.test(w) && /[\\{}$]/.test(s.replace(/\$\$[\s\S]+?\$\$|\$[^$]+?\$/g, ''))) fail(id, w, '式子外面有反斜杠或括号：' + s.slice(0, 120)); };
const one = (t, vals, w) => { n3++; let r; try { r = S.run(t.id, vals); } catch (e) { if (e.constructor !== Error || !/[一-鿿]/.test(e.message)) fail(t.id, w, '报错不是中文提示：' + (e.stack || e).toString().split('\n').slice(0, 2).join(' ')); else chk(t.id, e.message, w); return null; } if (!r.ans || !r.ans.length || !r.steps || !r.steps.length) return fail(t.id, w, '没有结果或步骤'); r.ans.forEach(a => { chk(t.id, '$' + a.tex + '$', w); if (typeof a.val === 'number' && !isFinite(a.val)) fail(t.id, w, a.tex + ' 的值不是有限数'); }); [...r.steps, r.check, r.warn].forEach(s => s && chk(t.id, s, w)); if (/\\|\$|approx|cdot|dfrac|undefined|NaN(?!O)/.test(r.text)) fail(t.id, w, '抄写版里有没翻译的式子：' + (/.{0,30}(\\|\$|approx|cdot|dfrac|undefined|NaN).{0,30}/.exec(r.text) || [''])[0]); return r; };
const BADV = ['', '0', '-1', '-0.5', '1e-12', '1e12', '1e300', '7', '10', '0.5', '99.9', '100', '1/0', '乱写', '1.2.3', 'abc', '1 2 3', '10^-5', '1.8×10⁻⁵', '３．５', '(2+3', 'H2O', '25.0 25.0 25.0'], BADT = ['', '???', 'H2O', 'H2(g) = ', '= H2', 'Xx2 + O2 = XxO', '2H2(g) + O2(g) = 2H2O(l)', 'N2 + H2 = NH3', '<img src=x>', '1 2 3', 'C(s) + O2(g) = CO2(g)', '{}$\\', 'Na', 'Na^+', '5'];
S.list().filter(t => !only || t.id === only).forEach(t => {
  (t.n || []).forEach(x => { if (!ids.has(x)) fail(t.id, '没有这一站：' + x); }); if (!t.n || !t.n.length) fail(t.id, '没有写用到哪几站'); chk(t.id, t.say || '', 'say'); t.in.forEach(x => { chk(t.id, (x.hint || '') + (x.sym ? `$${x.sym}$` : ''), 'hint ' + x.k); (x.pick || []).forEach(p => chk(t.id, String(p[0]), 'pick')); });
  const O = t.in.filter(x => x.opt); let combos = [{}]; O.forEach(x => { combos = [].concat(...combos.map(c => x.opt.map(o => Object.assign({}, c, { [x.k]: o[0] })))); }); if (combos.length > 60) combos = combos.filter((_, i) => i % Math.ceil(combos.length / 60) === 0);
  combos.forEach(c => { const w = JSON.stringify(c); try { S.run(t.id, c); } catch (e) { if (t.ch <= 5) lines.push(`默认值换选项后有提示：${t.id} ${w} ${e.message}`); } one(t, c, w); if (t.ch > 5) return; t.in.forEach(x => { if (x.opt) return; (x.type === 'text' ? BADT : BADV).forEach(b => one(t, Object.assign({}, c, { [x.k]: b }), w + ` ${x.k}=${b}`)); (x.pick || []).forEach(p => one(t, Object.assign({}, c, { [x.k]: String(p[1]) }), w + ' 查表')); }); });
});
console.log(lines.join('\n')); if (other.length) console.log(`\nsolve-b.js 里 ${other.length} 处：\n  ` + other.slice(0, 12).join('\n  ')); console.log(`\n第一到五章 ${L.length} 个模板；对答案 ${C.filter(c => !only || c[0] === only).length} 道、${n1} 项；随机比较 ${n2} 组；乱填 ${n3} 次；排版 ${nt} 条式子。${bad ? `有 ${bad} 处不对。` : '全部通过。'}`); process.exit(bad ? 1 : 0);
