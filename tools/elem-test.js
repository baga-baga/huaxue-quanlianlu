/* node tools/elem-test.js：核对 web/assets/elem.js 里的 118 个元素。
   构型的电子数、洪特和例外、周期表位置、周期律和它的反常、和书里数值的一致性、要点和颜色指向的东西都存在。 */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const M = require('../web/assets/elem.js'), { E, by } = M; let n = 0; const bad = [], ok = (c, s) => { n++; if (!c) bad.push(s); }, part = s => { console.log(`${s}：${n - part.n} 项`); part.n = n; }; part.n = 0;

// 1 构型
ok(E.length === 118, '元素个数'); ok(new Set(E.map(e => e.s)).size === 118, '符号重复'); ok(new Set(E.map(e => e.n)).size === 118, '名称重复'); ok(new Set(E.map(e => e.at.join())).size === 118, '两个元素占了同一格');
const total = s => [...s.matchAll(/\d[spdf]\^\{(\d+)\}/g)].reduce((a, m) => a + +m[1], 0), CORE = { He: 2, Ne: 10, Ar: 18, Kr: 36, Xe: 54, Rn: 86 };
for (const e of E) {
  const z = e.z, o = M.occ(z), s = M.config(z), c = /^\[(\w+)\]/.exec(s); ok(Object.values(o).reduce((a, b) => a + b, 0) === z, e.s + ' 电子总数'); ok(Object.entries(o).every(([k, v]) => v >= 0 && v <= M.cap(k)), e.s + ' 亚层超员'); ok(total(s) + (c ? CORE[c[1]] : 0) === z, e.s + ' 写出来的构型 ' + s);
  const t = M.step(z); ok(t.add.length === 1 && M.choices(z).includes(t.add[0]) && M.choices(z).includes(t.rule), e.s + ' 猜电子的选项'); ok(M.choices(z).length >= 2 && M.choices(z).length <= 4, e.s + ' 选项个数');
  ok(Math.max(...M.ORDER.filter(k => o[k]).map(k => +k[0])) === e.p || z === 46, e.s + ' 周期数和电子层数');
}
const CFG = { 24: '[Ar]3d^{5}4s^{1}', 29: '[Ar]3d^{10}4s^{1}', 26: '[Ar]3d^{6}4s^{2}', 41: '[Kr]4d^{4}5s^{1}', 42: '[Kr]4d^{5}5s^{1}', 44: '[Kr]4d^{7}5s^{1}', 45: '[Kr]4d^{8}5s^{1}', 46: '[Kr]4d^{10}', 47: '[Kr]4d^{10}5s^{1}', 57: '[Xe]5d^{1}6s^{2}', 58: '[Xe]4f^{1}5d^{1}6s^{2}', 64: '[Xe]4f^{7}5d^{1}6s^{2}', 78: '[Xe]4f^{14}5d^{9}6s^{1}', 79: '[Xe]4f^{14}5d^{10}6s^{1}', 82: '[Xe]4f^{14}5d^{10}6s^{2}6p^{2}', 35: '[Ar]3d^{10}4s^{2}4p^{5}' };
for (const z in CFG) ok(M.config(+z) === CFG[z], `${E[z - 1].s} 构型 ${M.config(+z)}`);
ok(M.unpaired(24) === 6 && M.unpaired(26) === 4 && M.unpaired(7) === 3 && M.unpaired(64) === 8, '未成对电子数'); [2, 8, 8, 18, 18, 32, 32].forEach((k, i) => ok(E.filter(e => e.p === i + 1).length === k, `第 ${i + 1} 周期元素个数`));
part('构型和位置');

// 2 周期律和例外
const v = (s, k = 'ie') => by[s][k], lt = (a, b, k) => ok(v(a, k) < v(b, k), `${k || 'ie'}：${a} 应小于 ${b}`);
[['O', 'N'], ['S', 'P'], ['B', 'Be'], ['Al', 'Mg'], ['Se', 'As'], ['Cs', 'Rb'], ['Rb', 'K'], ['K', 'Na'], ['Na', 'Li'], ['Sr', 'In'], ['Sb', 'Te'], ['Ag', 'Cu'], ['Cu', 'Au'], ['Ca', 'Zn']].forEach(p => lt(...p)); ok(v('Ga') >= v('Al') && v('Ga') - v('Al') < 5, '镓和铝');
ok(E.every(e => e.ie == null || e.s === 'He' || e.ie < v('He')), '氦的电离能最大'); ok(E.every(e => e.ie == null || e.s === 'Cs' || e.ie > v('Cs')), '铯的电离能最小');
ok(E.every(e => e.en == null || e.s === 'F' || e.en < 3.98), '氟的电负性最大'); ok(E.every(e => e.en == null || e.s === 'Cs' || e.en > .79), '铯的电负性最小'); lt('Al', 'Ga', 'en'); lt('Si', 'Ge', 'en');
for (const [a, b] of [[3, 9], [11, 17]]) for (let z = a; z < b; z++) { ok(E[z].cov < E[z - 1].cov, `${E[z].s} 半径应小于 ${E[z - 1].s}`); ok(E[z].en > E[z - 1].en, `${E[z].s} 电负性应大于 ${E[z - 1].s}`); }
ok(v('La', 'cov') === 207 && v('Lu', 'cov') === 187 && v('Zr', 'cov') === v('Hf', 'cov') && Math.abs(v('Zr', 'met') - v('Hf', 'met')) <= 2, '镧系收缩'); ok(M.LN3.length === 15 && M.LN3.every((x, i, a) => !i || x < a[i - 1]), 'Ln³⁺ 半径单调');
for (const s of ['Eu', 'Yb']) ok(v(s, 'met') > E[by[s].z - 2].met && v(s, 'met') > E[by[s].z].met, s + ' 金属半径冒尖');
const pk = (k, m) => M.peaks(E.filter(e => e[k] != null).map(e => [e.z, e[k]]), m), S = a => a.map(z => E[z - 1].s), P = pk('ie', 11); for (const s of ['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn', 'N', 'P', 'Be', 'Mg']) ok(S(P.up).includes(s), '电离能的峰缺 ' + s); for (const s of ['Li', 'Na', 'K', 'Rb', 'Cs', 'B', 'Al', 'O']) ok(S(P.dn).includes(s), '电离能的谷缺 ' + s);
for (const s of ['Na', 'K', 'Rb', 'Cs']) ok(S(pk('cov', 5).up).includes(s), '半径的峰缺 ' + s); ok(S(pk('mp', 160).up).includes('W'), '熔点的峰缺 W');
ok(E.every(e => e.mp == null || e.bp == null || e.mp < e.bp), '熔点高过沸点'); const st = q => E.filter(e => M.state(e, 25) === q).map(e => e.s).join(' '); ok(st('l') === 'Br Hg', '25 °C 的液体：' + st('l')); ok(st('g') === 'H He N O F Ne Cl Ar Kr Xe Rn', '25 °C 的气体：' + st('g'));
part('周期律和例外');

// 3 和书里的数对
const w = rd('src/s32-atom.widgets.js'), arr = k => (0, eval)(new RegExp(`const ${k} = (\\[[^\\]]*\\])`).exec(w)[1]), IE = arr('C3_IE'), EN = arr('C3_EN'), COV = arr('C3_COV'), SY = /C3_SYM = '([^']*)'/.exec(w)[1].split(' '), NM = [.../C3_NAME = '([^']*)'/.exec(w)[1]];
SY.forEach((s, i) => { const e = E[i]; ok(e.s === s && e.n === NM[i], `${i + 1} 号的符号、名称`); ok(Math.abs(e.ie - IE[i]) <= .51, `${s} 电离能 ${e.ie}，书 ${IE[i]}`); ok(e.en === EN[i], `${s} 电负性 ${e.en}，书 ${EN[i]}`); ok(e.cov === COV[i], `${s} 共价半径 ${e.cov}，书 ${COV[i]}`); });
const EXC = [.../C3_EXC = \{(.*)\};/.exec(w)[1].matchAll(/(\d+): \{ ([^}]*) \}/g)]; ok(EXC.length === 8, '书里前 54 号的例外个数'); EXC.forEach(([, z, t]) => t.split(', ').forEach(q => { const [k, m] = q.replace(/'/g, '').split(': '); ok(M.occ(+z)[k] === +m, `${E[z - 1].s} 的 ${k} 和书里不同`); })); ok(Object.keys(M.EXC).filter(z => z <= 54).length === 8, '前 54 号多出了例外');
const s101 = rd('src/s101-s-block.sec'), row = t => { const l = s101.split('\n').find(l => l.startsWith('<tr><td>' + t)); return [...l.matchAll(/<td>([\d.]+)<\/td>/g)].map(m => +m[1]); }, IAA = ['Li', 'Na', 'K', 'Rb', 'Cs', 'Be', 'Mg', 'Ca', 'Sr', 'Ba'];
for (const [t, k] of [['金属半径', 'met'], ['$I_1/', 'ie'], ['熔点', 'mp']]) { const r = row(t); ok(r.length === 10, '10.1 的表读不出来：' + t); r.forEach((x, i) => ok(by[IAA[i]][k] === x, `${IAA[i]} ${t} ${by[IAA[i]][k]}，书 ${x}`)); }
// 屏上写的要点里提到的数，要在 src 里找得到
const src = fs.readdirSync(path.join(root, 'src')).filter(f => /^s\d.*\.(sec|js)$/.test(f)).map(f => rd('src/' + f)).join('\n'), ej = rd('web/assets/elem.js');
for (const [s, k] of [['Hf', 'met'], ['Zr', 'met'], ['Au', 'ie'], ['Cu', 'ie'], ['Ag', 'ie'], ['Zn', 'ie']]) ok(src.includes(String(by[s][k])), `${s} ${k} ${by[s][k]} 书里没出现`);
[[0, '103.2'], [10, '90.1'], [14, '86.1']].forEach(([i, x]) => ok(String(M.LN3[i]) === x && src.includes(x), `Ln³⁺ 第 ${i + 1} 个半径和书里不同`));
part('和书里的数一致');

// 4 指向的站、模型、试剂、物种都在
const win = {}; new Function('window', rd('docs/data/graph.js'))(win); const G = win.GRAPH, ids = new Set(ej.match(/\b(?:prop|law|def|emp|thm|meth|mod|form|cor|bor)-[a-z0-9]+(?:-[a-z0-9]+)*/g)); ids.forEach(i => ok(G.nodes[i], '没有这一站 ' + i)); ok(ids.size > 60, '要点里的站太少');
const PT = ej.slice(ej.indexOf('const POINT = {}; `') + 19, ej.indexOf('`.trim().split', ej.indexOf('const POINT'))).trim().split('\n'); PT.forEach(l => { const p = l.split(' ~ '); ok(p.length === 3 && by[p[0]] && p[2], '要点格式不对：' + l.slice(0, 30)); });
const Chem = require('../web/assets/chem.js')(require('../web/assets/chem-data.js')), COLOR = (0, eval)('(' + /const COLOR = (\{[\s\S]*?\n  \});/.exec(ej)[1] + ')'), PALE = (0, eval)('(' + /const PALE = (\{.*\});/.exec(ej)[1] + ')'); let nc = 0;
for (const s in COLOR) { ok(by[s], '颜色表里的 ' + s); const [a, b] = COLOR[s].split('|'); a.replace(/(.+?)=([^=]+)=(\d+,\d+,\d+)(=s)?(?:\s|$)/g, '').split(' ').concat(b.split(' ')).filter(Boolean).forEach(q => { nc++; const [id, c] = q.split('*'), x = Chem.byId[id]; ok(x && Chem.atoms(x.f), `内核里没有 ${id}`); if (x && c) ok(Chem.hue({ [id]: +c }, 2).cn !== '无色', `${id} 画出来是无色`); if (x && !c) ok(x.rgb, `${id} 没有颜色`); }); }
const md = rd('web/assets/model.js'), MODEL = (0, eval)('(' + /const MODEL = (\{.*\});/.exec(ej)[1] + ')'); for (const s in MODEL) ok(by[s] && new RegExp(`['"]${MODEL[s][0]}['"]|\\b${MODEL[s][0]}:`).test(md), '没有模型 ' + MODEL[s][0]);
for (const s in PALE) ok(by[s], 'PALE ' + s);
part(`指向的站、模型和 ${nc} 种有颜色的物种`);

if (bad.length) { console.log(`\n不对的 ${bad.length} 项：\n` + bad.slice(0, 40).join('\n')); process.exit(1); } console.log(`\n${n} 项全部对上`);
