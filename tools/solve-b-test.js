/* solve-b.js 的测试：node tools/solve-b-test.js
   一、模板和书上的例题对答案（每个模板至少两组，注明出处；书里没有数字例题的，用书里的公式手算一组或者反算一组）；
   二、近似算法和不作近似的数值解随机对一百组；三、书里的方程式去掉系数重新配平；四、界面字符串能渲染、怪输入有中文提示。 */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const S = require(path.join(ROOT, 'web/assets/solve-b.js')), K = require(path.join(ROOT, 'nodetools/node_modules/katex')), MAC = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/macros.json'), 'utf8'));
let bad = 0, n = 0; const fail = (...a) => { bad++; console.log('  错：', ...a); }, ok = (c, ...a) => { n++; if (!c) fail(...a); }, near = (a, b, r = .006) => Math.abs(a - b) <= Math.abs(b) * r + 1e-300, part = t => { console.log(`${t}：${n} 项，累计错 ${bad}`); n = 0; };
const lg = Math.log10, root = (f, lo, hi, log) => { let a = f(lo) > 0; for (let i = 0; i < 300; i++) { const m = log ? Math.sqrt(lo * hi) : (lo + hi) / 2; if ((f(m) > 0) === a) lo = m; else hi = m; } return log ? Math.sqrt(lo * hi) : (lo + hi) / 2; };
let seed = 20261223; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, U = (a, b) => a + (b - a) * rnd(), LU = (a, b) => Math.pow(10, U(lg(a), lg(b))), pick = a => a[Math.floor(rnd() * a.length)], s3 = x => (+x.toPrecision(3)).toExponential();
const IDS = [...new Set(S.list().map(t => t.id))].filter(id => S.get(id).ch >= 6), run = (id, v, o) => S.run(id, v, o), val = (r, k) => { const a = typeof k === 'number' ? r.ans[k] : r.ans.find(x => x.t === k || x.tex.startsWith(k)); if (!a) throw new Error('没有这个结果 ' + k + '：' + r.ans.map(x => x.t).join(' ')); return a.val; };

/* ---------- 一、例题 ---------- [模板, 输入, {结果名: 应得的值}, 出处[, 容许相对误差]] */
const SY = 's61 例 2', G = [
  ['ksp-s', { sub: 'AgCl' }, { 0: 1.33e-5, 1: 1.91e-3 }, SY], ['ksp-s', { sub: 'Ag2CrO4' }, { 0: 6.54e-5, 1: 2.17e-2 }, SY], ['ksp-s', { sub: 'Ag2CrO4', ask: 'K', s: '6.54e-5' }, { 0: 1.12e-12 }, SY + ' 反算'], ['ksp-s', { sub: 'AgCl', ask: 'K', su: 'g', sg: '1.91e-3' }, { 0: 1.77e-10 }, SY + ' 反算', .01],
  ['ksp-common', { sub: 'AgCl', c: '0.010' }, { 0: 1.77e-8 }, 's62 例 4'], ['ksp-common', { sub: 'Ag2CrO4', c: '0.010' }, { 0: 5.3e-6 }, 's62 例 4'], ['ksp-common', { sub: 'Ag2CrO4', ion: 'M', c: '0.010' }, { 0: 1.12e-8 }, 's62 例 4'], ['ksp-common', { sub: 'AgCl', c: '1.0e-5' }, { 0: 9.2e-6 }, 's62 例 4 回头看', .01], ['ksp-common', { sub: 'AgCl', ask: 'c', s: '1.77e-8' }, { 0: .010 }, 's62 例 4 反算'],
  ['ksp-mix', {}, { 离子积: 9.4e-6, 残留: 8.6e-8 }, 's61 例 3、s63 例 7', .01], ['ksp-mix', { sub: 'AgCl', c1: '1e-5', V1: '10', c2: '1e-5', V2: '10' }, { 离子积: 2.5e-11 }, '手算：各稀释一倍，不沉淀'],
  ['ksp-frac', {}, { 第一种的残留: 4.8e-9 }, 's63 例 10'], ['ksp-frac', { s1: 'AgCl', c1: '0.010', s2: 'Ag2CrO4', c2: '0.010' }, { 第一种的残留: 1.7e-5 }, 's63 例 10', .02],
  ['ksp-oh', { sub: 'Fe(OH)3', c: '0.010' }, { 沉淀完全: 2.82 }, 's63 例 8', .002], ['ksp-oh', { two: 'yes' }, { 'pH 范围': 2.82, 上限: 8.87 }, 's63 例 8', .002], ['ksp-oh', { sub: 'Mg(OH)2', c: '0.010' }, { 开始沉淀: 9.37 }, 's121 氢氧化物分离', .002],
  ['oh-buffer', {}, { 0: .24 }, 's63 例 8', .02], ['oh-buffer', { ask: 'j', ca: '0.24' }, { 离子积: 5.44e-12 }, 's63 例 8 反算', .01],
  ['sulfide-ph', {}, { 'pH 范围': 1.70, 上限: 4.20 }, 's63 例 9', .002], ['sulfide-ph', { two: 'no', sub: 'MnS' }, { 开始沉淀: 4.20 }, 's63 例 9', .002],
  ['ksp-convert', {}, { 平衡常数: .042, 一次能转化: .064 }, 's63 例 12', .01], ['ksp-convert', { s1: 'CaSO4', s2: 'CaCO3', ask: 'K' }, { 0: 1.5e4 }, 's63 例 12', .03], ['ksp-convert', { s1: 'AgCl', s2: 'AgSCN', ask: 'K' }, { 0: 172 }, 's64 佛尔哈德法'],
  ['acid-dissolve', { sub: 'ZnS' }, { 盐酸至少: 2.2 }, 's63 例 11', .01], ['acid-dissolve', { sub: 'FeS' }, { 盐酸至少: .21 }, 's63 例 11', .02], ['acid-dissolve', { sub: 'MnS' }, { 盐酸至少: .20 }, 's63 例 11', .01], ['acid-dissolve', { sub: 'CuS' }, { 盐酸至少: 1.26e7 }, 's63 例 11 溶不了', .01],
  ['ksp-acid-s', {}, { 0: 7.7e-5 }, 's62 例 5'], ['ksp-acid-s', { pH: '2.00' }, { 0: 6.5e-4 }, 's62 例 5', .01], ['ksp-acid-s', { sub: 'CaF2', pH: '2.00' }, { 0: 1.95e-3 }, 's62 例 5'], ['ksp-acid-s', { ask: 'pH', sub: 'CaC2O4', s: '7.71e-5' }, { 0: 4.00 }, 's62 例 5 反算', .003],
  ['mohr', { c: '0.1000', V: '25.00', Vs: '20.00' }, { 浓度: .1250 }, '手算 0.1×25/20'], ['mohr', { x: 'NaCl', by: 'm', ms: '0.2000', V: '30.50', V0: '0.50' }, { 质量分数: 87.66 }, '手算 0.1×30.00×58.44/200.0', .001],
  ['mohr-ind', {}, { 0: 6.3e-3 }, 's64 莫尔法', .01], ['mohr-ind', { ask: 'p', c: '5e-3' }, { 变色时: -lg(Math.sqrt(1.12e-12 / 5e-3)), 计量点: 4.88 }, 's64 滴定曲线的计量点', .002],
  ['volhard', {}, { 0: 30.26 }, 's64 例 13', .0005], ['volhard', { way: 'd', c2: '0.1000', V2: '20.00', by: 'V', Vs: '25.00' }, { 浓度: .08000 }, '手算 0.1×20/25'],
  ['fajans', {}, { 0: 39.88 }, '手算 0.1×22.5×35.453/200', .0005], ['fajans', { x: 'KBr', ind: 'e', pH: '5', by: 'V', Vs: '25.00' }, { 浓度: .0900 }, '手算 0.1×22.5/25'],
  ...[['10.00', 8.27], ['19.98', 5.48], ['20.00', 4.88], ['20.02', 4.27], ['22.00', 2.32]].map(([V, p]) => ['ag-curve', { V }, { 这一点: p }, 's64 滴定曲线的表', .0015]),
  ['gravimetry', {}, { 质量分数: 37.99, 换算因数: .6994 }, 's64 例 14', .0005], ['gravimetry', { x: 'Fe3O4' }, { 质量分数: 52.50, 换算因数: .9666 }, 's64 例 14', .0005], ...[['Cl', 'AgCl', .2474], ['S', 'BaSO4', .1374], ['P2O5', 'Mg2P2O7', .6378]].map(([x, y, f]) => ['gravimetry', { x, y, ask: 'F' }, { 0: f }, 's64 换算因数的表', .0003]),
  ['oxid', { f: 'S4O6^2-' }, { S: 2.5 }, 's71'], ['oxid', { f: 'Fe3O4' }, { Fe: 8 / 3 }, 's71'], ['oxid', { f: 'KO2' }, { O: -.5 }, 's71'], ['oxid', { f: 'OF2' }, { O: 2 }, 's71'], ['oxid', { f: 'Cr2O7^2-' }, { Cr: 6 }, 's71'], ['oxid', { f: 'H2O2' }, { O: -1 }, 's71'],
  ['balance', {}, { 转移电子: 10 }, 's72'], ['balance', { eq: 'Cl2 + OH- = ClO3^- + Cl-' }, { 转移电子: 5 }, 's72'],
  ['nernst', {}, { 0: .949 }, 's73 例 4', .001], ['nernst', { cp: 'Zn2+/Zn', cs: 'Zn2+ 0.010' }, { 0: -.822 }, 's73 例 4', .001], ['nernst', { cp: 'Cr2O7^2-/Cr3+', cs: '', pH: '3.00' }, { 0: .916 }, 's73 例 5', .001], ['nernst', { cp: 'MnO2/Mn2+', cs: 'H+ 12' }, { 0: 1.358 }, 's74 例 8', .001], ['nernst', { ask: 'c' }, { 0: 9.8e-4 }, 's73 例 4 反算', .01], ['nernst', { ask: 'pH' }, { 0: 3.00 }, 's73 例 5 反算', .003],
  ['e-ppt', {}, { 0: 1.8e-10 }, 's74 溶度积一节', .02], ['e-ppt', { cp: 'Cu2+/Cu+', sub: 'CuI', ask: 'E' }, { 0: .857 }, 's73 例 6', .001], ['e-ppt', { ask: 'E' }, { 0: .2223 }, 's73 表里的 AgCl/Ag', .003],
  ['e-cplx', {}, { 0: .382 }, 's73 例 6', .001], ['e-cplx', { cp: 'Fe3+/Fe2+', bo: '1e42', br: '1e35' }, { 0: .357 }, 's73 例 6', .0015], ['e-cplx', { ask: 'K' }, { 0: 1.1e7 }, 's74 稳定常数一节', .03],
  ['cell', {}, { 电动势: 1.159 }, 's73 例 4 的两个电极', .001], ['cell', { cb: 'Zn2+ 1.0' }, { 电动势: 1.100, 吉布斯函数变: -212.3 }, 's73 铜锌电池', .001], ['cell', { a: 'MnO2/Mn2+', ca: 'H+ 12', b: 'Cl2/Cl-', cb: 'Cl- 12' }, { 电动势: .064 }, 's74 例 8', .02],
  ['redox-dir', {}, { 电动势: -.020 }, 's74 例 7', .02], ['redox-dir', { cs: '' }, { 电动势: .010 }, 's74 例 7', .02], ['redox-dir', { eq: 'MnO2 + H+ + Cl- = Mn2+ + Cl2 + H2O', cs: 'H+ 12, Cl- 12' }, { 电动势: .064 }, 's74 例 8', .02],
  ['redox-k', {}, { 0: 37.16 }, 's74 例 9', .0005], ['redox-k', { eq: 'Sn2+ + Fe3+ = Sn4+ + Fe2+' }, { 0: 20.84, 1: 7.0e20 }, 's74 例 9', .02], ['redox-k', { ask: 'E', K: '1.45e37' }, { 0: 1.100 }, 's74 例 9 反算', .001],
  ['ka-e', {}, { 解离常数: 1.8e-5, pH: 4.75 }, 's74 解离常数一节', .02], ['ka-e', { E: '-0.2368', ca: '0.10', cb: '0.10' }, { pH: 4.00 }, '手算 0.2368/0.0592'],
  ['latimer', {}, { 0: 1.51 }, 's75 例 10', .002], ['latimer', { b: 'MnO2' }, { 0: 1.695 }, 's75 例 10', .001], ['latimer', { g: 'Cu2+ 0.153 Cu+ 0.521 Cu', a: 'Cu2+', b: 'Cu' }, { 0: .337 }, 's73 的表'], ['latimer', { g: 'Cu2+ ? Cu+ 0.521 Cu', a: 'Cu2+', b: 'Cu', tot: '0.337' }, { 0: .153 }, 's73 的表，反求'],
  ['disp', {}, { 0: .938 }, 's75 例 11', .001], ['disp', { g: 'HClO 1.63 Cl2 1.358 Cl-' }, { 0: -.272 }, 's75 例 11', .001],
  ['cond-e', {}, { 0: .712 }, '手算 0.771−0.0592', .001], ['cond-e', { cp: 'Cr2O7^2-/Cr3+', ao: '1', ar: '1', pH: '3' }, { 0: .916 }, 's73 例 5', .001],
  ['redox-sp', {}, { 计量点电势: .33, 突跃范围: .52 - .23 }, 's77 例 13', .03], ['redox-sp', { E1: '1.44', E2: '0.68', n2: '1', In: '0.84' }, { 计量点电势: 1.06, 终点误差: -.2 }, 's77 例 13', .02], ['redox-sp', { E1: '1.45', n1: '5', E2: '0.68', n2: '1' }, { 计量点电势: 1.32 }, 's77 例 13', .003], ['redox-sp', { kind: 'cr', In: '0.84' }, { 计量点电势: .97, 终点误差: -.43 }, 's77 例 13', .01],
  ['redox-curve', {}, { 0: .68 }, 's77 铈滴定铁的表', .002], ['redox-curve', { a: '99.9' }, { 0: .86 }, 's77 铈滴定铁的表', .003], ['redox-curve', { a: '100.1' }, { 0: 1.26 }, 's77 铈滴定铁的表', .003], ['redox-curve', { ask: 'a', E: '0.84' }, { 0: 99.8 }, 's77 例 13', .0003],
  ['kmno4-std', {}, { 0: .02001 }, 's77 例 14(1)', .0003], ['kmno4-std', { ask: 'm', c: '0.02001', V: '28.38' }, { 0: .1902 }, 's77 例 14(1) 反算', .0005],
  ['kmno4', {}, { 0: 50.69 }, 's77 例 14(2)', .0003], ['kmno4', { x: 'fe2o3' }, { 0: 72.47 }, 's77 例 14(2)', .0003],
  ['dichromate-c', {}, { 0: .01667 }, 's77 例 15(1)', .0003], ['dichromate-c', { ask: 'm' }, { 0: 1.2260 }, 's77 例 15(1) 反算', .0003],
  ['k2cr2o7', { c: '0.01667', V: '25.20', ms: '0.2801' }, { 0: 6 * .01667 * 25.20 * 55.85 / 280.1 * 100 / 1 }, '手算，铬和铁 1 : 6', .0003], ['k2cr2o7', { x: 'fe2o3' }, { 0: 3 * .01667 * 25.20 * 159.69 / 280.1 * 100 }, '手算，铬和三氧化二铁 1 : 3', .0003],
  ['na2s2o3-std', {}, { 0: .1006 }, 's77 例 15(1)', .0003], ['na2s2o3-std', { ask: 'm', c: '0.1006', V: '24.85' }, { 0: 1.2257 }, 's77 例 15(1) 反算', .0005],
  ['cu-iodo', {}, { 0: 64.26 }, 's77 例 15(2)', .0003], ['cu-iodo', { x: 'cs' }, { 0: .1006 * 25.13 * 249.68 / 250 * 100 }, '手算，1 : 1', .0005],
  ['iodometry', {}, { 0: .5 * .1 * 24 * 70.906 / 250 * 100 }, '手算，氯和硫代硫酸根 1 : 2', .0005], ['iodometry', { x: 'vc' }, { 0: .1 * 24 * 176.12 / 250 * 100 }, '手算，1 : 1', .0005],
  ['cod', {}, { 0: 400.0 }, 's77 COD 的公式'], ['cod', { way: 'mn' }, { 0: (2e-3 * 12.5 - .4 * 5e-3 * 10) * 1.25 * 32 / 20 * 1000 }, 's77 高锰酸钾法的关系'],
  ['redox-titr', {}, { 0: .1 * 24.5 * 55.845 / 500 * 100 }, '手算，1 : 1', .0003], ['redox-titr', { eq: 'MnO4- + Fe2+ + H+ = Mn2+ + Fe3+ + H2O', T: 'MnO4-', c: '0.02001', V: '25.40', ms: '0.2800', rep: 'Fe2O3' }, { 0: 72.47 }, 's77 例 14(2)', .0004],
  ['cplx-free', {}, { 0: 1.0e-16 }, 's84 例 1', .06], ['cplx-free', { ask: 'K', fM: '1.05e-16' }, { 0: 2.09e13 }, 's84 例 1 反算', .01], ['cplx-free', { ask: 'L', fM: '1.047e-16' }, { 0: 6.0 }, 's84 例 1 反算', .005],
  ['cplx-dissolve', {}, { 0: .041 }, 's62 例 6', .01], ['cplx-dissolve', { sub: 'AgBr' }, { 0: 2.4e-3 }, 's62 例 6', .02], ['cplx-dissolve', { sub: 'AgI' }, { 0: 3.1e-5 }, 's62 例 6', .01], ['cplx-dissolve', { sub: 'AgBr', cx: '[Ag(S2O3)2]3-' }, { 0: .44 }, 's84 例 2', .01], ['cplx-dissolve', { ask: 'c', s: '0.0409' }, { 0: 1.0 }, 's62 例 6 反算', .005],
  ['cplx-ppt', {}, { 游离金属离子: 8.9e-9 }, 's84 例 3', .005], ['cplx-ppt', { sub: 'AgBr' }, { 离子积: 8.9e-11 }, 's84 例 3', .005],
  ['cplx-dist', { L: '1.0e-3' }, { 0: 1 / (1 + Math.pow(10, 1.31) + Math.pow(10, 1.98) + Math.pow(10, 2.02) + Math.pow(10, 1.32)) }, 's84 分布系数的式子'], ['cplx-dist', { sys: 'nh3ag', L: '1.0' }, { 2: Math.pow(10, 7.05) / (1 + Math.pow(10, 3.24) + Math.pow(10, 7.05)) }, 's84 分布系数的式子'],
  ...[23.64, 18.01, 13.51, 10.60, 8.44, 6.45, 4.65, 3.32, 2.27, 1.28, .45, .07, .01].map((a, p) => ['alpha-y', { pH: String(p) }, { 0: a }, 's85 酸效应系数的表', a < .1 ? .5 : a < .5 ? .02 : .004]), ['alpha-y', { ask: 'pH', a: '8.44' }, { 0: 4.0 }, 's85 酸效应系数的表，反查', .003],
  ['alpha-m', {}, { 0: 9.34 }, 's85 铜在氨性溶液中', .001], ['alpha-m', { sys: 'nh3zn', L: '0.10' }, { 0: lg(1 + Math.pow(10, 1.37) + Math.pow(10, 2.81) + Math.pow(10, 4.31) + Math.pow(10, 5.46)) }, 's85 副反应系数的式子', .001],
  ['cond-k', {}, { 0: 10.05 }, 's85 例 1', .001], ['cond-k', { m: 'Mg' }, { 0: 2.25 }, 's85 例 1', .003], ['cond-k', { m: 'Cu', pH: '10', am: '9.34' }, { 0: 9.01 }, 's85 铜在氨性溶液中', .001],
  ...[['Mg', 9.7], ['Ca', 7.6], ['Mn', 5.3], ['Al', 4.1], ['Zn', 3.97], ['Pb', 3.2], ['Cu', 2.9], ['Hg', 2.0], ['Fe3', 1.2], ['Bi', .6]].map(([m, p]) => ['min-ph', { m }, { 0: p }, 's85 最低 pH 的表', p < 1 ? .09 : .03]),
  ...[['0', 1.70], ['10.00', 2.18], ['19.98', 5.00], ['20.00', 6.12], ['20.02', 7.24]].map(([V, p]) => ['edta-curve', { V }, { 这一点: p }, 's85 钙的滴定曲线', .002]),
  ['edta-err', {}, { 0: .1 }, 's85 例 2', .05], ['edta-err', { m: 'Ca' }, { 0: -1.6 }, 's85 例 2', .02],
  ['edta-select', {}, { 差值: 9.9 }, 's85 铋和铅', .001], ['edta-select', { m: 'Pb', n: 'Zn' }, { 差值: 1.54 }, 's85 稳定常数的表', .002],
  ['edta-std', {}, { 0: 500.2 / 100.09 / 10 / 24.90 }, '手算', .0003], ['edta-std', { p: 'zn', ask: 'm', c: '0.02000', V: '25.00' }, { 0: .02 * 25 * 65.38 / 1000 * 10 }, '手算', .0003],
  ['edta-back', {}, { 0: .02 * 15 * 26.982 / 100 * 100 }, '手算', .0003], ['edta-back', { way: 'rep', x: 'Al2O3' }, { 0: .02 * 10 / 2 * 101.96 / 100 * 100 }, '手算', .0003],
  ['edta-seq', {}, { 0: .02 * 18.5 / 25, 2: .02 * 22.3 / 25 }, '手算'], ['edta-seq', { how: 'tot', V2: '40.80' }, { 2: .02 * 22.3 / 25 }, '手算'],
  ['hardness', {}, { 总硬度: 1.420, 以碳酸钙计: 142.1, 德国度: 7.96, 钙: 40.68, 镁: 9.85 }, 's85 例 3', .001], ['hardness', { V1: '10.00', V2: '' }, { 总硬度: 1.000 }, '手算'],
  ['magnetic', { ask: 'mu', n: '4' }, { 0: 4.90 }, 's83 例 1', .001], ['magnetic', { mu: '5.92', M: 'Fe3+' }, { 0: 5 }, 's83 磁矩一节'], ['magnetic', { mu: '1.73', M: 'Fe3+' }, { 0: 1 }, 's83 磁矩一节'],
  ['cfse', {}, { 稳定化能: -4160, 3: -49.8, 磁矩: 4.90 }, 's83 例 1', .001], ['cfse', { D: '33000' }, { 稳定化能: -44000 }, 's83 例 1'], ['cfse', { M: 'Co3+', D: '23000', P: '21000' }, { 稳定化能: -13200, 3: -158 }, 's83', .002],
  ['beer', {}, { 0: .197, 1: 63.5 }, 's91 例 1', .002], ['beer', { b: '2' }, { 0: .394, 1: 40.4 }, 's91 例 1', .002], ['beer', { ask: 'c', A: '0.197' }, { 1: 1.00 }, 's91 例 1 反算'], ['beer', { ask: 'e', rd: 'T', T: '63.5' }, { 0: 1.1e4 }, 's91 例 1 反算'],
  ['photo-err', {}, { 0: 4.6, 1: .29 }, 's91 例 2', .01], ['photo-err', { A: '0.434', As: '', dT: '1' }, { 0: 2.72 }, 's91 误差最小处', .003],
  ['calib', { x: '0 1 2 3', y: '0.057 0.099 0.141 0.183', A: '0.120' }, { 0: 1.5 }, 's93 例 1 的数据'], ['calib', { x: '1 2 3 4', y: '0.1 0.2 0.3 0.4', A: '0.25', d: '10' }, { 0: 25, 1: 2.5 }, '手算'],
  ['two-comp', {}, { 0: 3.00e-5, 1: 4.00e-5 }, 's91 多组分一节'], ['two-comp', { x1: '1e4', y1: '0', x2: '0', y2: '1e4', A1: '0.3', A2: '0.5' }, { 0: 3e-5, 1: 5e-5 }, '手算，不重叠'],
  ['diff-photo', {}, { 0: 1.5e-3 }, 's91 示差法的式子'], ['diff-photo', { how: 's' }, { 0: 1.5e-3 }, '手算'],
  ['ph-electrode', {}, { 0: 5.74 }, 's92 例 1', .001], ['ph-electrode', { T: '37' }, { 0: 5.67 }, 's92 例 1', .001], ['ph-electrode', { way: '2', p1: '4.00', E1: '0', p2: '6.86', E2: '0.1693', Ex: '0.0592' }, { 0: 5.00 }, '手算', .001],
  ['std-add', {}, { 0: 6.80e-5 }, 's92 例 2', .002], ['std-add', { d: '2' }, { 0: 1.36e-4 }, 's92 例 2 乘 2', .002],
  ['ise-direct', { Ex: '60.8' }, { 0: 1.00e-4 }, '手算，差一个 59.2 mV'], ['ise-direct', { z: '2', Ex: '90.4' }, { 0: 1.00e-4 }, '手算，差一个 29.6 mV'],
  ['pot-titr', {}, { 0: 24.35, 1: .1218 }, 's92 例 3', .0005], ['pot-titr', { x: '9.8 9.9 10.0 10.1 10.2', y: '100 110 140 170 180', c: '' }, { 0: 10.0 }, '手算，数据对称'],
  ['nikolsky', {}, { 0: 10 }, 's92 钾电极'], ['nikolsky', { K: '4.1e-5', ask: 'ai', nj: '2' }, { 0: 2.6e-4 }, 's92 硝酸根电极', .01],
  ['aas-add', {}, { 0: 13.6, 1: 1.36 }, 's93 例 1', .003], ['aas-add', { x: '0 1.00', y: '0.057 0.099' }, { 1: 1.36 }, 's93 例 1 回头看', .003],
  ['aas-sens', {}, { 0: .10, 1: .086 }, 's93 特征浓度一节', .05], ['aas-sens', { A: '0.0044', s: '' }, { 0: 1.00 }, '定义'],
  ['plates', {}, { 0: 3600, 有效塔板数: 2470, 容量因子: 4.81, 塔板高度: .56 }, 's94 例 1', .01], ['plates', { t: '4.20', W: '0.28' }, { 0: 3600, 容量因子: 4.25 }, 's94 例 1'], ['plates', { ask: 'W' }, { 0: .31 }, 's94 例 1 反算'],
  ['resolution', {}, { 0: 1.53, 选择因子: 1.13, 需要的柱长: 3.44 }, 's94 例 1', .005], ['resolution', { t1: '10', t2: '11.5', W1: '1', W2: '1', t0: '', L: '', R: '' }, { 0: 1.5 }, '手算'],
  ['res-eq', { ask: 'R', a: '1.132', k: '4.81' }, { 0: Math.sqrt(3600) / 4 * .132 / 1.132 * 4.81 / 5.81 }, 's94 基本方程'], ['res-eq', { a: '1.10', k: '4', R: '1.5' }, { 0: 16 * 2.25 / Math.pow(.1 / 1.1 * .8, 2) }, 's94 基本方程'],
  ['chrom-norm', {}, { 0: 22.3, 1: 52.0, 2: 25.7 }, 's94 例 2(1)', .003], ['chrom-norm', { y: '1 1 1' }, { 0: 27.3, 1: 50.9, 2: 21.8 }, 's94 例 2 回头看', .003],
  ['chrom-is', {}, { 0: 8.50 }, 's94 例 2(2)', .001], ['chrom-is', { way: 'e' }, { 0: 62.5 }, '手算 50×3.20/2.56'],
  ['van-deemter', {}, { 最佳流速: 4.0, 最小板高: .26, 这个流速的板高: .31 }, 's94 最佳流速一节', .001], ['van-deemter', { way: 'd', x: '2 4 8', y: '0.31 0.26 0.31', u: '' }, { 0: .06, 1: .40, 2: .025 }, 's94 最佳流速一节反求', .001],
  ['extract', {}, { 0: 90.9 }, 's122 例 2(1)', .001], ['extract', { ask: 'D', E: '90.909' }, { 0: 10 }, 's122 例 2 反算', .001], ['extract', { ask: 'V', E: '90.909' }, { 0: 100 }, 's122 例 2 反算', .001],
  ['extract-n', {}, { 0: 99.588 }, 's122 例 2(3)', .0001], ['extract-n', { Vo: '50', n: '2' }, { 0: 97.2 }, 's122 例 2(2)', .001], ['extract-n', { ask: 'n', Vo: '20', E: '99.5' }, { 0: 5 }, 's122 例 2 反算'],
  ['dist-ph', { pH: '4.00' }, { 0: 5 }, 's122：pH 等于 pKa 时减半'], ['dist-ph', { ask: 'pH', E: '83.3333' }, { 0: 4.00 }, '上一条反算', .001],
  ['sep-factor', {}, { 0: 1e4, 1: 99.0, 2: .99 }, 's122 分离因数的表', .002], ['sep-factor', { Da: '10', Db: '0.1' }, { 0: 100, 1: 90.9, 2: 9.1 }, 's122 分离因数的表', .002],
  ['chelate', {}, { 0: 1000, 1: 99.9, '半萃取 pH': 3.0 }, 's122 螯合物萃取的例子', .001], ['chelate', { lK: '-8' }, { 0: 1e-3, 1: .10, '半萃取 pH': 6.0 }, 's122 螯合物萃取的例子', .002],
  ['ion-ex', {}, { 0: 4.65 }, 's124 例 3'], ['ion-ex', { ask: 'm', mr: '2.00' }, { 0: 4.65, 1: 186 }, 's124 例 3', .003], ['ion-ex', { ask: 'b' }, { 0: 73.1 }, 's124 例 3', .001], ['ion-ex', { ask: 'r' }, { 0: 17 / 4.65 }, 's124 例 3 的量'],
  ['rf', {}, { 0: .40, 1: .60, 分配系数之比: 2.25, 斑点间距: 3.0 }, 's125 例 4', .001], ['rf', { b: '15.0', a1: '6.0', a2: '9.0' }, { 0: .40, 1: .60 }, 's125 例 4(3)', .001],
  ['recovery', {}, { 0: 2.8e-24, 回收率: 98.6, 分离因数: 2.8e-22, 再沉淀后: 99.98 }, 's121 例 1', .012], ['recovery', { loss: '0' }, { 回收率: 100 }, '没有吸附']
];
const times = {}; for (const [id, v, want, src, tol] of G) { times[id] = (times[id] || 0) + 1; try { const r = run(id, v); for (const k in want) { const key = /^\d+$/.test(k) ? +k : k, g = val(r, key); ok(near(g, want[k], tol || .006), id, JSON.stringify(v), k, '得', g, '应是', want[k], '，', src); } } catch (e) { fail(id, JSON.stringify(v), e.message, src); } }
IDS.forEach(id => ok(times[id] >= 2, id, '只对了', times[id] || 0, '组')); part(`例题对照（${IDS.length} 个模板，${G.length} 组输入）`);
// 文字结论
const W = [['ksp-mix', {}, '有沉淀'], ['ksp-mix', { sub: 'AgCl', c1: '1e-5', V1: '10', c2: '1e-5', V2: '10' }, '没有沉淀'], ['ksp-frac', {}, '可以分开'], ['ksp-frac', { s1: 'AgCl', s2: 'Ag2CrO4' }, '分不完全'], ['acid-dissolve', { sub: 'CuS' }, '盐酸溶不了'], ['redox-dir', {}, '逆向自发'], ['redox-dir', { cs: '' }, '正向自发'], ['redox-dir', { eq: 'MnO2 + H+ + Cl- = Mn2+ + Cl2 + H2O', cs: '' }, '逆向自发'], ['disp', {}, '歧化'], ['disp', { g: 'Fe3+ 0.771 Fe2+ -0.440 Fe' }, '不歧化'], ['cplx-ppt', {}, '没有沉淀'], ['cplx-ppt', { sub: 'AgBr' }, '有沉淀'], ['cond-k', {}, '可以准确滴定'], ['cond-k', { m: 'Mg' }, '不能准确滴定'], ['edta-select', {}, '可以分别滴定'], ['edta-select', { m: 'Pb', n: 'Zn' }, '不能分别滴定'], ['magnetic', {}, '外轨型，高自旋'], ['magnetic', { mu: '0', M: 'Co3+' }, '内轨型，低自旋'], ['magnetic', { mu: '0', M: 'Ni2+', cn: '4' }, '平面正方形，内轨型'], ['cfse', {}, '高自旋'], ['cfse', { D: '33000' }, '低自旋'], ['sep-factor', {}, '可以'], ['cell', {}, '是正极']];
W.forEach(([id, v, w]) => ok(run(id, v).text.includes(w), id, JSON.stringify(v), '里没有', w)); part('文字结论');

/* ---------- 二、随机对严格解 ---------- */
const KS = { AgCl: [1.77e-10, 1, 1], AgBr: [5.35e-13, 1, 1], BaSO4: [1.08e-10, 1, 1], Ag2CrO4: [1.12e-12, 2, 1], CaF2: [3.45e-11, 1, 2], PbI2: [9.8e-9, 1, 2] }, SALT = Object.keys(KS), R = (name, N_, f) => { let w = 0; for (let i = 0; i < N_; i++) { try { const e = f(i); if (e != null) w = Math.max(w, e); } catch (x) { fail(name, x.message); return; } } ok(w <= LIM[name], name, '最大偏差', w); console.log(`  ${name}：${N_} 组，最大相对偏差 ${(w * 100).toPrecision(2)}%`); }, dev = (a, b) => Math.abs(a / b - 1);
const LIM = { 同离子效应: .052, 混合后的残留: .055, 铵盐控制: .055, 酸溶所需盐酸: 1e-3, 酸效应溶解度: 1e-6, 配位平衡: .052, 沉淀溶于配体: 1e-6, 银量法曲线: 1e-6, 'EDTA 曲线': 1e-6, 'EDTA 终点误差': 2e-5, 氧化还原曲线: 2e-3, 重铬酸钾计量点: 2e-3, 能斯特反算: 1e-6, 电池和总反应: 1e-6, 标准加入法: 1e-6, 多次萃取: 1e-9, 双组分: 1e-6, 标准曲线: 1e-9, 分布系数: 1e-9 };
R('同离子效应', 100, () => { const s = pick(SALT), [K0, m, q] = KS[s], c = +s3(LU(1e-6, 1)), ion = pick(['A', 'M']), g = val(run('ksp-common', { sub: s, ion, c: String(c) }), 0), x = root(y => Math.pow(m * y + (ion === 'M' ? c : 0), m) * Math.pow(q * y + (ion === 'A' ? c : 0), q) - K0, 1e-40, 10, 1); return dev(g, x); });
R('混合后的残留', 100, () => { const s = pick(SALT), [K0, m, q] = KS[s], v = { sub: s, c1: s3(LU(1e-3, .5)), V1: s3(U(5, 50)), c2: s3(LU(1e-3, .5)), V2: s3(U(5, 50)) }, V = +v.V1 + +v.V2, a = v.c1 * v.V1 / V, b = v.c2 * v.V2 / V; if (Math.pow(a, m) * Math.pow(b, q) <= K0) return null; const x = root(y => K0 - Math.pow(a - m * y, m) * Math.pow(b - q * y, q), 0, Math.min(a / m, b / q)), left = a / m < b / q ? a - m * x : b - q * x; if (left < 1e-9) return null; return dev(val(run('ksp-mix', v), '残留'), left); });
R('铵盐控制', 100, () => { const c = +s3(LU(.01, 1)), cb = +s3(LU(.02, 2)), ca = +s3(LU(1e-3, 2)), o = root(y => 1.77e-5 * (cb - y) - y * (ca + y), 1e-20, cb, 1); return dev(val(run('oh-buffer', { ask: 'j', c: String(c), cb: String(cb), ca: String(ca) }), '离子积'), c * o * o) / 2; });
R('酸溶所需盐酸', 100, () => { const [s, K0, m, q, k1, k2] = pick([['CaC2O4', 2.32e-9, 1, 1, 5.9e-2, 6.4e-5], ['CaF2', 3.45e-11, 1, 2, 3.53e-4, null]]), x = +s3(LU(.005, .2)), c = val(run('acid-dissolve', { sub: s, n: String(x), V: '1' }), '盐酸至少'); // 用这么浓的酸，正向算溶解度，应该正好是 x
  const f = y => { const h = root(H => H - c + q * y * (k2 ? (H / k2 + 2 * H * H / k1 / k2) / (1 + H / k2 + H * H / k1 / k2) : H / (H + k1)), 1e-14, c, 1), d = k2 ? 1 / (1 + h / k2 + h * h / k1 / k2) : k1 / (k1 + h); return Math.pow(m * y, m) * Math.pow(q * y * d, q) - K0; }; return dev(root(f, x / 100, x * 3), x); });
R('酸效应溶解度', 100, () => { const p = U(1, 9), h = Math.pow(10, -p.toFixed(2)), d = 1 / (1 + h / 6.4e-5 + h * h / 6.4e-5 / 5.9e-2); return dev(val(run('ksp-acid-s', { pH: p.toFixed(2) }), 0), Math.sqrt(2.32e-9 / d)); });
R('配位平衡', 100, () => { const [cx, M, n, b] = pick([['[Cu(NH3)4]2+', 'Cu', 4, 2.09e13], ['[Ag(NH3)2]+', 'Ag', 2, 1.12e7], ['[Zn(NH3)4]2+', 'Zn', 4, 2.9e9]]), a = +s3(LU(.01, .4)), L = +s3(n * a * U(1.05, 8)), ma = a / 2, l = L / 2 - n * ma, x = root(y => ma - y - b * y * Math.pow(l + n * y, n), 1e-40, ma, 1); return dev(val(run('cplx-free', { cx, cM: String(a), cL: String(L) }), 0), x); });
R('沉淀溶于配体', 100, () => { const [s, K0] = pick([['AgCl', 1.77e-10], ['AgBr', 5.35e-13], ['AgI', 8.52e-17]]), [cx, b] = pick([['[Ag(NH3)2]+', 1.12e7], ['[Ag(S2O3)2]3-', 2.88e13]]), c = +s3(LU(.01, 8)); return dev(val(run('cplx-dissolve', { sub: s, cx, cL: String(c) }), 0), root(y => y * y - K0 * b * (c - 2 * y) ** 2, 1e-30, c / 2, 1)); });
R('银量法曲线', 100, () => { const V = +U(1, 40).toFixed(2), D = (2 - .1 * V) / (20 + V), m = root(y => 1.77e-10 / y - y - D, 1e-14, 1, 1); return dev(val(run('ag-curve', { V: String(V) }), '这一点'), -lg(m)); });
R('EDTA 曲线', 100, () => { const V = +U(.5, 40).toFixed(2), m = pick([['Ca', 10.69], ['Zn', 16.50], ['Mg', 8.70]]), pH = pick([9, 10, 11]), al = S.run('alpha-y', { pH: String(pH) }).ans[0].val, K0 = Math.pow(10, m[1] - al), M = .4 / (20 + V), Y = .02 * V / (20 + V), x = root(y => M - y - K0 * y * (Y - M + y), Math.max(1e-30, M - Y), M, 1); return dev(val(run('edta-curve', { m: m[0], pH: String(pH), V: String(V) }), '这一点'), -lg(x)); });
R('EDTA 终点误差', 100, () => { const p = +U(4.3, 6).toFixed(1), g = val(run('edta-err', { how: 'p', pe: String(p) }), 0) / 100, K0 = Math.pow(10, 8.70 - S.run('alpha-y', { pH: '10.0' }).ans[0].val), m = Math.pow(10, -p), my = .01 - m, y = my / K0 / m; return Math.abs(g - ((my + y) / .01 - 1)) - .02 * Math.abs(g); });
R('氧化还原曲线', 100, () => { const a = +U(5, 200).toFixed(1); if (Math.abs(a - 100) < .05) return null; const f = E => { const r = Math.pow(10, (E - .68) / .0592), t = Math.pow(10, (1.44 - E) / .0592); return r / (1 + r) * (1 + 1 / t); }; return dev(val(run('redox-curve', { a: String(a) }), 0), root(E => f(E) - a / 100, 0, 1.6)); });
R('重铬酸钾计量点', 100, () => { const c = +s3(LU(.002, .1)), E2 = +U(.45, .75).toFixed(2), u = root(x => 1.00 + .0592 / 6 * lg(c / 2 * x / c / c) - E2 - .0592 * lg(1 / x), 1e-25, 1, 1); return dev(val(run('redox-sp', { kind: 'cr', cr: String(c), F2: String(E2) }), 0), E2 + .0592 * lg(1 / u)); });
R('能斯特反算', 100, () => { const [cp, k, x, z] = pick([['Fe3+/Fe2+', 'Fe3+', 'Fe2+', 1], ['Cu2+/Cu', '', 'Cu2+', 1], ['I2/I-', '', 'I-', 1], ['MnO4-/Mn2+', 'H+', 'Mn2+', 1]]), c = +s3(LU(1e-5, 2)), o = k ? `${k} ${s3(LU(1e-3, 2))}` : '', E = val(run('nernst', { cp, cs: `${o}${o ? ', ' : ''}${x} ${c}` }), 0); return dev(val(run('nernst', { ask: 'c', cp, cs: o, x, E: E.toPrecision(15) }), 0), c); });
R('电池和总反应', 100, () => { const a = s3(LU(1e-4, 2)), b = s3(LU(1e-4, 2)), h = s3(LU(1e-3, 2)), r = run('cell', { a: 'Cr2O7^2-/Cr3+', ca: `Cr2O7^2- ${a}, H+ ${h}`, b: 'Fe3+/Fe2+', cb: `Fe2+ ${b}` }), E = 1.33 - .771 - .0592 / 6 * lg(1 / (a * Math.pow(h, 14) * Math.pow(b, 6))); return Math.abs(E) < 1e-3 ? null : dev(val(r, '电动势'), Math.abs(E)); });
R('标准加入法', 100, () => { const c = LU(1e-6, 1e-2), cs = +s3(c * U(50, 200)), Vs = +U(.1, 2).toFixed(2), d = 59.2 * lg((c * 50 + cs * Vs) / (50 + Vs) / c); return dev(val(run('std-add', { cs: String(cs), Vs: String(Vs), dE: d.toPrecision(15) }), 0), c); });
R('多次萃取', 100, () => { const D = +s3(LU(.1, 100)), o = +s3(U(5, 100)), k = 1 + Math.floor(rnd() * 10); let w = 1; for (let i = 0; i < k; i++) w -= w * D * o / (D * o + 100); return dev(1 - val(run('extract-n', { D: String(D), Vo: String(o), n: String(k) }), 0) / 100, w) * w; });
R('双组分', 100, () => { const e = [U(8e3, 2e4), U(0, 3e3), U(0, 3e3), U(8e3, 2e4)].map(s3), x = LU(1e-6, 1e-4), y = LU(1e-6, 1e-4), r = run('two-comp', { x1: e[0], y1: e[1], x2: e[2], y2: e[3], A1: (e[0] * x + e[1] * y).toPrecision(14), A2: (e[2] * x + e[3] * y).toPrecision(14) }); return Math.max(dev(val(r, 0), x), dev(val(r, 1), y)); });
R('标准曲线', 100, () => { const k = 4 + Math.floor(rnd() * 5), X = [...Array(k)].map((_, i) => i + 1), b = U(.05, .2), Y = X.map(q => +(b * q + U(-.004, .004)).toFixed(3)), r = run('calib', { x: X.join(' '), y: Y.join(' '), A: '' }), n0 = k, sx = X.reduce((p, q) => p + q, 0), sy = Y.reduce((p, q) => p + q, 0), xy = X.reduce((p, q, i) => p + q * Y[i], 0), xx = X.reduce((p, q) => p + q * q, 0); return dev(val(r, 0), (n0 * xy - sx * sy) / (n0 * xx - sx * sx)); });
R('分布系数', 100, () => { const L = LU(1e-6, 1), r = run('cplx-dist', { L: L.toPrecision(15) }), B = [0, 4.31, 7.98, 11.02, 13.32].map((b, i) => Math.pow(10, b) * Math.pow(L, i)), D = B.reduce((a, b) => a + b); return Math.max(...B.map((b, i) => dev(r.ans[i].val, b / D))); });
part('随机对严格解');
// 反过来算要回到原数
const back = (id, a, k, id2, b, k2, w) => { const x = val(run(id, a), k), y = val(run(id2, typeof b === 'function' ? b(x) : b), k2); ok(near(y, w, .002), id, '反算', y, w); };
back('ksp-convert', { ask: 'c' }, '试剂的起始浓度', 'ksp-convert', x => ({ ask: 'x', c: x.toPrecision(12) }), '一次能转化', .10); back('extract', { D: '7', Vo: '30' }, 0, 'extract', x => ({ ask: 'D', E: x.toPrecision(12), Vo: '30' }), 0, 7); back('chelate', { ask: 'pH', E: '99' }, 0, 'chelate', x => ({ pH: x.toPrecision(12) }), 1, 99); back('dist-ph', { pH: '4.6' }, 1, 'dist-ph', x => ({ ask: 'pH', E: x.toPrecision(12) }), 0, 4.6); back('nikolsky', { ask: 'aj' }, 0, 'nikolsky', x => ({ aj: x.toPrecision(12) }), 0, 5); back('ksp-acid-s', { sub: 'CaF2', pH: '3.2' }, 0, 'ksp-acid-s', x => ({ sub: 'CaF2', ask: 'pH', s: x.toPrecision(12) }), 0, 3.2); back('res-eq', {}, 0, 'res-eq', x => ({ ask: 'R', N: x.toPrecision(12) }), 0, 1.5); part('反算');

/* ---------- 三、配平 ---------- */
const EQ = `s101 | 4Li + O2 = 2Li2O
s101 | 2Na + O2 = Na2O2
s101 | K + O2 = KO2
s101 | Na2O + H2O = 2NaOH
s101 | Na2O2 + 2H2O = 2NaOH + H2O2
s101 | 2KO2 + 2H2O = 2KOH + H2O2 + O2
s101 | 2Na2O2 + 2CO2 = 2Na2CO3 + O2
s101 | 4KO2 + 2CO2 = 2K2CO3 + 3O2
s101 | 2Na2O2 + 2H2O = 4NaOH + O2
s101 | 4LiNO3 = 2Li2O + 4NO2 + O2
s101 | 2NaNO3 = 2NaNO2 + O2
s101 | Be(OH)2 + 2OH^- = (Be(OH)4)^2-
s101 | 2NaHCO3 = Na2CO3 + H2O + CO2
s101 | Ca(HCO3)2 = CaCO3 + CO2 + H2O
s101 | Mg(HCO3)2 = MgCO3 + CO2 + H2O
s101 | MgCO3(s) + 2OH^- = Mg(OH)2(s) + CO3^2-
s102 | B(OH)3 + H2O = (B(OH)4)^- + H^+
s102 | (B4O5(OH)4)^2- + 5H2O = 2H3BO3 + 2(B(OH)4)^-
s102 | 2Al + 2OH^- + 6H2O = 2(Al(OH)4)^- + 3H2
s102 | Al2O3 + 2OH^- + 3H2O = 2(Al(OH)4)^-
s102 | CO + PdCl2 + H2O = Pd + CO2 + 2HCl
s102 | SiO2 + 2OH^- = SiO3^2- + H2O
s102 | SiO3^2- + CO2 + H2O = H2SiO3 + CO3^2-
s102 | PbO2 + 4HCl = PbCl2 + Cl2 + 2H2O
s102 | SnCl2 + H2O = Sn(OH)Cl + HCl
s102 | 2HgCl2 + SnCl2 = Hg2Cl2 + SnCl4
s102 | Hg2Cl2 + SnCl2 = 2Hg + SnCl4
s102 | Pb3O4 + 4HNO3 = 2Pb(NO3)2 + PbO2 + 2H2O
s102 | NH4Cl = NH3 + HCl
s102 | NH4HCO3 = NH3 + CO2 + H2O
s102 | (NH4)2SO4 = NH3 + NH4HSO4
s102 | NH4NO2 = N2 + 2H2O
s102 | NH4NO3 = N2O + 2H2O
s102 | 2HNO2 = NO + NO2 + H2O
s102 | 2Pb(NO3)2 = 2PbO + 4NO2 + O2
s102 | 2AgNO3 = 2Ag + 2NO2 + O2
s102 | Au + HNO3 + 4HCl = H(AuCl4) + NO + 2H2O
s102 | P4O10 + 6H2O = 4H3PO4
s102 | BiCl3 + H2O = BiOCl + 2HCl
s102 | 2O3 = 3O2
s102 | O3 + 2I^- + H2O = I2 + O2 + 2OH^-
s102 | 2H2O2 = 2H2O + O2
s102 | SO2 + 2H2S = 3S + 2H2O
s102 | O2 + 2H2S = 2S + 2H2O
s102 | 2SO3^2- + O2 = 2SO4^2-
s102 | 2S2O3^2- + I2 = S4O6^2- + 2I^-
s102 | S2O3^2- + 4Cl2 + 5H2O = 2SO4^2- + 8Cl^- + 10H^+
s102 | AgBr + 2S2O3^2- = (Ag(S2O3)2)^3- + Br^-
s102 | Ag2S2O3 + H2O = Ag2S + H2SO4
s102 | 3CuS + 8HNO3 = 3Cu(NO3)2 + 3S + 2NO + 4H2O
s102 | SnS2 + S^2- = SnS3^2-
s102 | Cl2 + 2Br^- = 2Cl^- + Br2
s102 | 2F2 + 2H2O = 4HF + O2
s102 | SiO2 + 4HF = SiF4 + 2H2O
s102 | NaBr + H3PO4 = NaH2PO4 + HBr
s102 | Cl2 + 2OH^- = Cl^- + ClO^- + H2O
s102 | 3ClO^- = ClO3^- + 2Cl^-
s102 | 3Cl2 + 6OH^- = 5Cl^- + ClO3^- + 3H2O
s102 | 3I2 + 6OH^- = 5I^- + IO3^- + 3H2O
s102 | 2Cl2 + 2Ca(OH)2 = Ca(ClO)2 + CaCl2 + 2H2O
s102 | Ca(ClO)2 + CO2 + H2O = CaCO3 + 2HClO
s103 | TiCl4 + 2H2O = TiO2 + 4HCl
s103 | 2Cr(OH)3 + 3HO2^- + OH^- = 2CrO4^2- + 5H2O
s103 | 2(Cr(OH)4)^- + 3H2O2 + 2OH^- = 2CrO4^2- + 8H2O
s103 | 2MnO4^- + 3SO3^2- + H2O = 2MnO2 + 3SO4^2- + 2OH^-
s103 | 2MnO4^- + SO3^2- + 2OH^- = 2MnO4^2- + SO4^2- + H2O
s103 | 3MnO4^2- + 2H2O = 2MnO4^- + MnO2 + 4OH^-
s103 | 3MnO4^2- + 2CO2 = 2MnO4^- + MnO2 + 2CO3^2-
s103 | 2Mn(OH)2 + O2 = 2MnO2 + 2H2O
s103 | 4Fe(OH)2 + O2 + 2H2O = 4Fe(OH)3
s103 | 2Ni(OH)2 + ClO^- + H2O = 2Ni(OH)3 + Cl^-
s104 | (CuCl2)^- = CuCl + Cl^-
s104 | Cu(OH)2 = CuO + H2O
s104 | 2(Cu(OH)4)^2- + C6H12O6 = Cu2O + C6H11O7^- + 3OH^- + 3H2O
s104 | Cu2O + 2HCl = 2CuCl + H2O
s104 | Hg2Cl2 + 2NH3 = HgNH2Cl + Hg + NH4Cl
s104 | Hg2Cl2 = HgCl2 + Hg
s104 | HgCl2 + 2NH3 = HgNH2Cl + NH4Cl
s104 | HgI2 + 2I^- = (HgI4)^2-
s104 | HgS + S^2- = (HgS2)^2-
s104 | Zn + 2OH^- + 2H2O = (Zn(OH)4)^2- + H2
s106 | Ca5(PO4)3OH(s) + F^- = Ca5(PO4)3F(s) + OH^-
s112 | AgCl + Cl^- = (AgCl2)^-
s112 | Al(OH)3 + OH^- = (Al(OH)4)^-
s112 | As2S3 + 3S^2- = 2AsS3^3-
s112 | SnS + S2^2- = SnS3^2-
s113 | H2SO3 + 2H2S = 3S + 3H2O
s113 | S^2- + (Fe(CN)5NO)^2- = (Fe(CN)5NOS)^4-
s113 | CdCO3(s) + S^2- = CdS(s) + CO3^2-
s113 | CH3COOH + C2H5OH = CH3COOC2H5 + H2O
s113 | I2 + 5Cl2 + 6H2O = 2IO3^- + 10Cl^- + 12H^+
s113 | Br2 + Cl2 = 2BrCl
s12- | 2H2 + O2 = 2H2O
s121 | Al(OH)3 + OH^- = Al(OH)4^-
s121 | Zn(OH)2 + 2OH^- = Zn(OH)4^2-
s121 | CH3CSNH2 + 3OH^- = CH3COO^- + NH3 + S^2- + H2O
s123 | NH3(aq) = NH3(g)
s123 | H3BO3 + 3CH3OH = B(OCH3)3 + 3H2O
s123 | AsCl3 + 3H2O = H3AsO3 + 3HCl
s123 | GeCl4 + 2H2O = GeO2 + 4HCl
s123 | SiO2 + 6HF = H2SiF6 + 2H2O
s24- | H2(g) + I2(g) = 2HI(g)
s24- | H2 + I2 = 2HI
s24- | 2NO2(g) = N2O4(g)
s24- | N2(g) + 3H2(g) = 2NH3(g)
s24- | N2 + 3H2 = 2NH3
s24- | PCl5(g) = PCl3(g) + Cl2(g)
s24- | N2O4(g) = 2NO2(g)
s24- | PCl3(g) + Cl2(g) = PCl5(g)
s24- | C6H5C2H5(g) = C6H5C2H3(g) + H2(g)
s24- | C(s) + H2O(g) = CO(g) + H2(g)
s24- | BeSO4(s) = BeO(s) + SO3(g)
s25- | H2 + Cl2 = 2HCl
s25- | SO2Cl2 = SO2 + Cl2
s25- | 2NO2 = 2NO + O2
s25- | NO2 + CO = NO + CO2
s25- | Cl  + H2 = HCl + H
s25- | H  + Cl2 = HCl + Cl
s25- | 2NO + 2H2 = N2 + 2H2O
s25- | 2NO + H2 = N2 + H2O2
s25- | H2O2 + H2 = 2H2O
s25- | 2NO(g) + O2(g) = 2NO2(g)
s25- | 2NO + O2 = 2NO2
s25- | NO2(g) + CO(g) = NO(g) + CO2(g)
s25- | 2N2O5(g) = 4NO2(g) + O2(g)
s25- | 2HI = H2 + I2
s41- | SiO2 + Na2CO3 = Na2SiO3 + CO2
s41- | TiO2 + 2K2S2O7 = Ti(SO4)2 + 2K2SO4
s47- | I2 + 2S2O3^2- = 2I^- + S4O6^2-
s47- | CaCO3 + 2HCl = CaCl2 + CO2 + H2O
s47- | HCl + NaOH = NaCl + H2O
s51- | H2O + NH3 = OH^- + NH4^+
s57- | HPO4^2- + OH^- = PO4^3- + H2O
s58- | HP^- + OH^- = P^2- + H2O
s58- | H2C2O4 + 2OH^- = C2O4^2- + 2H2O
s58- | 2OH^- + CO2 = CO3^2- + H2O
s58- | OH^- + HCO3^- = CO3^2- + H2O
s61- | AgCl(s) = Ag^+(aq) + Cl^-(aq)
s63- | Zn(OH)2 + 2OH^- = (Zn(OH)4)^2-
s63- | 3HgS + 2HNO3 + 12HCl = 3H2(HgCl4) + 3S + 2NO + 4H2O
s63- | CaSO4(s) + CO3^2- = CaCO3(s) + SO4^2-
s63- | BaSO4(s) + CO3^2- = BaCO3(s) + SO4^2-
s63- | Ag2CrO4(s) + 2Cl^- = 2AgCl(s) + CrO4^2-
s63- | AgCl(s) + SCN^- = AgSCN(s) + Cl^-
s64- | Ag2CrO4 + 2Cl^- = 2AgCl + CrO4^2-
s64- | CO(NH2)2 + H2O = CO2 + 2NH3
s71- | 2KMnO4 + 16HCl = 2MnCl2 + 5Cl2 + 2KCl + 8H2O
s71- | 2KClO3 = 2KCl + 3O2
s72- | 3Cu + 8HNO3 = 3Cu(NO3)2 + 2NO + 4H2O
s75- | 3HClO = ClO3^- + 2Cl^- + 3H^+
s77- | 2S2O8^2- + 2H2O = 4HSO4^- + O2
s77- | C6H8O6 + I2 = C6H6O6 + 2HI
s77- | 3I2 + 6OH^- = IO3^- + 5I^- + 3H2O
s77- | S2O3^2- + 4I2 + 10OH^- = 2SO4^2- + 8I^- + 5H2O
s84- | AgBr(s) + 2S2O3^2- = (Ag(S2O3)2)^3- + Br^-
s91- | Cr2O7^2- + H2O = 2HCrO4^-
s92- | LaF3 + 3OH^- = La(OH)3 + 3F^-`.split('\n');
const wantOf = q => { const e = S.parseEq(q), m = {}; e.L.forEach(x => { m[x.key] = (m[x.key] || 0) - x.c; }); e.R.forEach(x => { m[x.key] = (m[x.key] || 0) + x.c; }); return m; }, same = (w, r) => { const g = {}; r.coef.forEach(x => { g[x.key] = x.nu; }); let t = null; for (const k of new Set([...Object.keys(w), ...Object.keys(g)].filter(k => w[k] || g[k]))) { if (!w[k] || !g[k]) return false; const q = g[k] / w[k]; if (t == null) t = q; if (Math.abs(q - t) > 1e-9) return false; } return t > 0; }, strip = s => s.replace(/(^|[=\s])(\d+)(?=[A-Z([])/g, '$1');
const conserve = r => { const t = { z: 0 }; r.coef.forEach(x => { const f = S.formula(x.s || x.key); t.z += x.nu * f.z; for (const e in f.a) t[e] = (t[e] || 0) + x.nu * f.a[e]; }); return Object.values(t).every(v => Math.abs(v) < 1e-9); };
let nq = 0, nr = 0, nc = 0; const skip = [];
for (const l of EQ) { const [f, q] = l.split(' | '), sd = q.split('=').map(t => t.trim().replace(/\((g|s|aq|l)\)/g, '')); if (sd[0] === sd[1]) continue; if (/\s\+\s+H$|^H\s+\+/.test(q)) { skip.push(q); continue; } nq++; let w; try { w = wantOf(q); const r = S.balance(strip(q)); if (r.redox) nr++; ok(same(w, r), f, q, '配成', r.text); ok(conserve(r), f, q, '不守恒'); r.steps.concat(r.steps2 || [], r.checks).forEach(math); } catch (e) { fail(f, q, e.message); continue; }
  const med = /H\^\+/.test(q) ? 'acid' : /OH\^-/.test(q) ? 'base' : 'auto', s = strip(q).split('=').map(t => t.trim().split(/\s\+\s/).filter(x => !/^(H\^\+|OH\^-|H2O)$/.test(x.trim())).join(' + ')); if (!/\^/.test(q) || !s[0] || !s[1] || s.join(' = ') === strip(q)) continue; nc++; try { ok(same(w, S.balance(s.join(' = '), { med })), f, '缺酸碱水时', s.join(' = ')); } catch (e) { fail(f, s.join(' = '), e.message); } }
console.log(`  书里的方程式 ${nq} 条（氧化还原 ${nr} 条），去掉 H⁺、OH⁻、水再补齐 ${nc} 条；自由基反应 ${skip.length} 条不在支持范围内，没有算进去`);
const HAND = [['MnO4- + Fe2+ + H+ = Mn2+ + Fe3+ + H2O', '1 5 8 1 5 4'], ['MnO4- + H2O2 + H+ = Mn2+ + O2 + H2O', '2 5 6 2 5 8'], ['Cr2O7^2- + C2H5OH + H+ = Cr3+ + CH3COOH + H2O', '2 3 16 4 3 11'], ['P4 + OH- + H2O = PH3 + H2PO2^-', '1 3 3 1 3'], ['Cu + HNO3 = Cu(NO3)2 + NO + H2O', '3 8 3 2 4'], ['As2S3 + NO3^- + H2O + H+ = H3AsO4 + SO4^2- + NO', null], ['KMnO4 + HCl = KCl + MnCl2 + Cl2 + H2O', '2 16 2 2 5 8'], ['Zn + NO3^- + H+ = Zn2+ + NH4+ + H2O', '4 1 10 4 1 3'], ['CrO2^- + H2O2 + OH- = CrO4^2- + H2O', '2 3 2 2 4'], ['C6H12O6 + O2 = CO2 + H2O', '1 6 6 6'], ['Fe3O4 + CO = Fe + CO2', '1 4 3 4'], ['I2 + S2O3^2- = I- + S4O6^2-', '1 2 2 1'], ['IO3^- + I- + H+ = I2 + H2O', '1 5 6 3 3'], ['MnO4^2- + H+ = MnO4- + MnO2 + H2O', '3 4 2 1 2'], ['C2H5OH+MnO4-+H+=CH3COOH+Mn2++H2O', '5 4 12 5 4 11'], ['Fe2++Cl2=Fe3++Cl-', '2 1 2 2']];
for (const [q, c] of HAND) try { const r = S.balance(q); ok(conserve(r), q, '不守恒'); if (c) { const e = S.parseEq(q), k = [...e.L, ...e.R].map(x => Math.abs(r.coef.find(y => y.key === x.key).nu)).join(' '); ok(k === c, q, '得', k, '应是', c); } } catch (e) { fail(q, e.message); }
for (const [q, w] of [['MnO4- + Fe2+', '等号'], ['', ''], ['Xx + O2 = XxO', '认不出来'], ['Na = K', ''], ['H2 = O2', ''], ['Fe = Fe', '']]) { let m = ''; try { m = '没有报错：' + S.balance(q).text; } catch (e) { m = e.message; } ok(/[一-龥]/.test(m) && !m.startsWith('没有报错') && m.includes(w), q, m); } part('配平');

/* ---------- 四、渲染、提示、站名 ---------- */
function math(s) { for (const m of String(s || '').matchAll(/\$([^$]+)\$/g)) K.renderToString(m[1], { macros: { ...MAC }, throwOnError: true, strict: false }); }
const ST = new Set(); for (const f of fs.readdirSync(path.join(ROOT, 'src'))) if (/\.sec$/.test(f)) for (const m of fs.readFileSync(path.join(ROOT, 'src', f), 'utf8').matchAll(/^@node ([a-z0-9-]+)/gm)) ST.add(m[1]);
let combos = 0, tips = 0; const words = new Set();
for (const id of IDS) { const t = S.get(id); [t.t, t.say, ...t.in.flatMap(x => [x.t, x.hint, ...(x.opt || []).map(o => o[1])])].forEach(s => { math(s); if (s) words.add(s); }); t.in.forEach(x => math(x.sym && '$' + x.sym + '$')); t.n.forEach(s => ok(ST.has(s), id, '的站', s, '不存在')); ok(new Set(t.in.map(x => x.k)).size === t.in.length, id, '输入的键重复');
  t.in.forEach(x => { if (x.us) ok(x.us[x.u1 || 0] && x.us.every(u => u[1] > 0), id, x.k, '单位的序号不对'); if (x.opt) ok(x.opt.some(o => o[0] === x.v), id, x.k, '默认值不在选项里'); }); ok(!t.ex || / \d+\.\d 节/.test(t.ex), id, '例题出处要写成“ 6.1 节例 2”');
  let C = [{}]; for (const o of t.in.filter(x => x.opt)) { C = C.flatMap(c => o.opt.map(p => ({ ...c, [o.k]: p[0] }))); if (C.length > 200) C = C.filter((_, i) => i % Math.ceil(C.length / 200) === 0); }
  for (const c of C) { const T = [{}]; if (C.length <= 24 || rnd() < .12) for (const x of t.in) if (!x.opt) for (const z of x.type === 'text' ? ['', 'abc', 'H2O', '$x', '<b>'] : ['0', '-1', '1e30', '1e-30', '', '一', '7']) T.push({ [x.k]: z });
    for (const q of T) { combos++; try { const r = run(id, { ...c, ...q }); [...r.steps, r.check, r.warn, ...r.ans.map(a => '$' + a.tex + '$')].forEach(math); if (!Object.keys(q).length) [...r.steps, r.check, r.warn].forEach(s => s && words.add(s)); ok(!/NaN(?!O)|undefined|\\|Infinity|null/.test(r.text), id, JSON.stringify({ ...c, ...q }), '文本里有残留'); ok(r.steps.length > 0 && r.ans.length > 0, id, '没有步骤'); } catch (e) { tips++; words.add(e.message); ok(e.constructor === Error && /[一-龥]/.test(e.message) && !/NaN|undefined/.test(e.message), id, JSON.stringify({ ...c, ...q }), e.message); } } } }
IDS.forEach(id => { try { ok(run(id, {}).ans.length, id); } catch (e) { fail(id, '默认值算不出来', e.message); } });
console.log(`  ${combos} 组输入，其中 ${tips} 组给出中文提示`); part('渲染和提示');
if (process.argv[2] === 'words') fs.writeFileSync(process.argv[3], [...words].map(s => S.plain(s)).join('\n'));
if (fs.existsSync(path.join(ROOT, 'web/assets/solve-a.js'))) { const A = fs.readFileSync(path.join(ROOT, 'web/assets/solve-a.js'), 'utf8'); IDS.forEach(id => ok(!A.includes(`id: '${id}'`), id, '和 solve-a.js 重名')); part('和前五章的模板不重名'); }
console.log(bad ? `有 ${bad} 处不对` : `全部通过，第六章以后共 ${IDS.length} 个模板`); process.exit(bad ? 1 : 0);
