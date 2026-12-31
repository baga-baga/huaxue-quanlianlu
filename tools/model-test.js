/* 立体模型的几何自测：node tools/model-test.js（加 -v 列出每一行）
   坐标都是算出来的，这里拿书里印着的数字（src/s31 s33 s34 s35 s36 s37 s81 s83）和课本例题来对。
   题目里写的配位数、个数、异构体数也从坐标里重新数一遍。 */
const C = require('../web/assets/model.js'), fs = require('fs'); let ok = 0, bad = 0; const V = process.argv[2] === '-v';
const is = (n, got, want, tol = .05) => { const g = Math.abs(got - want) <= tol; g ? ok++ : bad++; if (!g || V) console.log(g ? '  对' : '不对', n, '算得', +(+got).toFixed(4), '应为', want); };
const yes = (n, v) => { v ? ok++ : bad++; if (!v || V) console.log(v ? '  对' : '不对', n); };
const A = {}; for (const k in C.MOL) A[k] = C.MOL[k]();
const an = (m, a, o, b) => C.ang(C.sub(m.atoms[a].p, m.atoms[o].p), C.sub(m.atoms[b].p, m.atoms[o].p)), dl = (m, a, b) => C.dist(m.atoms[a].p, m.atoms[b].p);

// 键角：3.4 节正文和表
for (const [id, a, o, b, w, t] of [['becl2', 1, 0, 2, 180], ['co2', 1, 0, 2, 180], ['bf3', 1, 0, 2, 120], ['bf3', 2, 0, 3, 120], ['so2', 1, 0, 2, 119.5], ['ch4', 1, 0, 2, 109.5], ['ch4', 2, 0, 4, 109.5], ['nh3', 1, 0, 2, 107.3], ['nh3', 2, 0, 3, 107.3], ['h2o', 1, 0, 2, 104.5], ['nh4', 1, 0, 3, 109.5], ['so4', 3, 0, 4, 109.5], ['chcl3', 2, 0, 3, 111.3], ['chcl3', 1, 0, 2, 107.6, .1], ['pcl5', 1, 0, 2, 180], ['pcl5', 1, 0, 3, 90], ['pcl5', 3, 0, 4, 120], ['sf4', 3, 0, 4, 101.6], ['sf4', 1, 0, 2, 173.1], ['clf3', 1, 0, 3, 87.5], ['xef2', 1, 0, 2, 180], ['i3', 1, 0, 2, 180], ['sf6', 1, 0, 3, 90], ['sf6', 1, 0, 2, 180], ['brf5', 1, 0, 2, 84.8], ['brf5', 2, 0, 3, 89.5, .1], ['xef4', 1, 0, 3, 90], ['c2h4', 2, 0, 3, 117.4], ['c2h2', 1, 0, 2, 180], ['c6h6', 1, 0, 5, 120], ['h2o2', 2, 0, 1, 94.8]]) is(`${id} 键角`, an(A[id], a, o, b), w, t);
// 键长：3.3 节的表
for (const [id, a, b, w] of [['ch4', 0, 1, 109], ['nh3', 0, 1, 101], ['h2o', 0, 1, 96], ['c2h4', 0, 1, 134], ['c2h2', 0, 1, 120], ['c2h4', 0, 2, 109], ['pcl5', 0, 1, 214], ['pcl5', 0, 3, 202], ['co2', 0, 1, 116], ['i3', 0, 1, 292]]) is(`${id} 键长`, dl(A[id], a, b), w);
for (let k = 0; k < 6; k++) is('苯的碳碳键', dl(A.c6h6, k, (k + 1) % 6), 139.7);
{ const m = A.h2o2.atoms.map(a => a.p), n1 = C.cross(C.sub(m[2], m[0]), C.sub(m[1], m[0])), n2 = C.cross(C.sub(m[1], m[0]), C.sub(m[3], m[1])); is('H2O2 两页夹角', 180 - C.ang(n1, n2), 111.8, .1); }
// C60：60 个碳各连三根，90 根键里 30 根是 140、60 根是 145；12 个平的正五边形，六边形的角都是 120°；球心到每个碳一样远
{ const g = A.c60, P = g.atoms.map(a => a.p), nb = P.map(() => []); g.bonds.forEach(b => { nb[b.a].push(b.b); nb[b.b].push(b.a); }); is('C60 碳数', P.length, 60, 0); is('C60 键数', g.bonds.length, 90, 0); yes('C60 每个碳三根键', nb.every(x => x.length === 3 && new Set(x).size === 3)); is('C60 双键数', g.bonds.filter(b => b.n === 2).length, 30, 0); g.bonds.forEach(b => is('C60 键长', dl(g, b.a, b.b), b.five ? 145 : 140)); is('C60 五边形', g.five.length, 12, 0); yes('C60 五边形互不共点', new Set(g.five.flat()).size === 60);
  P.forEach((p, i) => { const f = g.five.find(q => q.includes(i)), t = nb[i].filter(j => f.includes(j)), h = nb[i].find(j => !f.includes(j)); is('C60 五边形的角', an(g, t[0], i, t[1]), 108); t.forEach(j => is('C60 六边形的角', an(g, j, i, h), 120)); }); const r = P.map(p => C.len(p)); is('C60 半径', Math.max(...r) - Math.min(...r), 0, .01); is('C60 直径', 2 * r[0], 710, 1);
  const m = P.map((p, i) => nb[i].map(j => [i, j].sort((a, b) => a - b).join())), E = new Set(m.flat()).size; is('C60 欧拉公式给出的面数', 2 - P.length + E, 32, 0); is('五边形加六边形', 12 + (2 * E - 5 * 12) / 6, 32, 0); }
const flat = m => { const p = m.atoms.map(a => a.p), n = C.unit(p.slice(2).map(q => C.cross(C.sub(p[1], p[0]), C.sub(q, p[0]))).find(v => C.len(v) > 1)); return p.every(q => Math.abs(C.dot(n, C.sub(q, p[0]))) < .01); };
yes('C2H4 共平面', flat(A.c2h4)); yes('BF3 共平面', flat(A.bf3)); yes('H2O2 不共平面', !flat(A.h2o2)); yes('XeF4 共平面', flat(A.xef4)); yes('苯共平面', flat(A.c6h6)); yes('NH3 不共平面', !flat(A.nh3));

// 价层电子对数和孤对数：3.4 节的表；模型里画的孤对数要一致
for (const [id, c, l, z, p, lp] of [['becl2', 'Be', ['Cl', 'Cl'], 0, 2, 0], ['co2', 'C', ['O', 'O'], 0, 2, 0], ['bf3', 'B', ['F', 'F', 'F'], 0, 3, 0], ['so2', 'S', ['O', 'O'], 0, 3, 1], ['ch4', 'C', ['H', 'H', 'H', 'H'], 0, 4, 0], ['nh3', 'N', ['H', 'H', 'H'], 0, 4, 1], ['h2o', 'O', ['H', 'H'], 0, 4, 2], ['nh4', 'N', ['H', 'H', 'H', 'H'], 1, 4, 0], ['so4', 'S', ['O', 'O', 'O', 'O'], -2, 4, 0], ['pcl5', 'P', Array(5).fill('Cl'), 0, 5, 0], ['sf4', 'S', Array(4).fill('F'), 0, 5, 1], ['clf3', 'Cl', Array(3).fill('F'), 0, 5, 2], ['xef2', 'Xe', ['F', 'F'], 0, 5, 3], ['i3', 'I', ['I', 'I'], -1, 5, 3], ['sf6', 'S', Array(6).fill('F'), 0, 6, 0], ['brf5', 'Br', Array(5).fill('F'), 0, 6, 1], ['xef4', 'Xe', Array(4).fill('F'), 0, 6, 2]]) { const v = C.vsepr(c, l, z); is(id + ' 电子对', v.pairs, p, 0); is(id + ' 孤对', v.lone, lp, 0); is(id + ' 画出来的孤对', A[id].lone.length, lp, 0); }
is('NO2 进成 3 对', C.vsepr('N', ['O', 'O']).pairs, 3, 0); is('H3O+', C.vsepr('O', ['H', 'H', 'H'], 1).pairs, 4, 0);
// 极性：thm-polarity-geometry 和例 9
for (const id of ['co2', 'becl2', 'bf3', 'ch4', 'nh4', 'so4', 'pcl5', 'sf6', 'xef2', 'xef4', 'i3', 'c2h4', 'c2h2', 'c6h6', 'c60']) is(id + ' 合矢量', C.len(C.dipole(A[id]).sum), 0, .001);
for (const id of ['h2o', 'nh3', 'so2', 'chcl3', 'h2o2', 'sf4', 'clf3', 'brf5']) yes(id + ' 有极性', C.len(C.dipole(A[id]).sum) > .15);
is('例 9(b) 1.51 D 的两个键合成', 2 * 1.51 * Math.cos(an(A.h2o, 1, 0, 2) / 2 * C.RAD), 1.85, .005);

// 晶体：配位数、晶胞里的个数、距离
const X = {}; for (const k in C.XT) X[k] = C.cry(k);
for (const [id, f, el, n, d] of [['sc', [0, 0, 0], 'Po', 6, 336], ['bcc', [.5, .5, .5], 'Fe', 8, 248.2], ['bcc', [0, 0, 0], 'Fe', 8, 248.2], ['fcc', [0, 0, 0], 'Cu', 12, 256], ['hcp', [0, 0, 0], 'Mg', 12, 320], ['hcp', [1 / 3, 2 / 3, .5], 'Mg', 12, 320], ['nacl', [.5, .5, .5], 'Cl', 6, 282], ['nacl', [0, 0, 0], 'Na', 6, 282], ['cscl', [.5, .5, .5], 'Cl', 8, 356.8], ['cscl', [0, 0, 0], 'Cs', 8, 356.8], ['zns', [.25, .25, .25], 'S', 4, 234.3], ['zns', [0, 0, 0], 'Zn', 4, 234.3], ['caf2', [.5, .5, 0], 'F', 8, 236.4], ['caf2', [.25, .25, .25], 'Ca', 4, 236.4], ['diamond', [.25, .25, .25], 'C', 4, 154], ['graphite', [0, 0, 0], 'C', 3, 142], ['graphite', [2 / 3, 1 / 3, .5], 'C', 3, 142], ['dryice', [0, 0, 0], 'C', 12, 397.4]]) { const r = C.near(X[id], f); is(`${id} 配位数`, r.list.length, n, 0); is(`${id} 最近距离`, r.d, d, .1); yes(`${id} 邻居是 ${el}`, r.list.every(x => x.el === el)); }
for (const [id, el, n] of [['sc', 'Po', 1], ['bcc', 'Fe', 2], ['fcc', 'Cu', 4], ['hcp', 'Mg', 2], ['nacl', 'Na', 4], ['nacl', 'Cl', 4], ['cscl', 'Cs', 1], ['cscl', 'Cl', 1], ['zns', 'Zn', 4], ['zns', 'S', 4], ['caf2', 'Ca', 4], ['caf2', 'F', 8], ['diamond', 'C', 8], ['graphite', 'C', 4], ['dryice', 'C', 4]]) is(`${id} 晶胞里的 ${el}`, C.tally(X[id])[el].sum, n, 1e-9);
is('NaCl 图上画的 Cl', C.inCell(X.nacl).filter(a => a.el === 'Cl').length, 14, 0); is('NaCl 图上画的 Na', C.inCell(X.nacl).filter(a => a.el === 'Na').length, 13, 0); is('六方晶胞顶点合计', C.tally(X.hcp).Mg.by['顶点'].sum, 1, 1e-9);
is('体心图上 9 个', C.inCell(X.bcc).length, 9, 0); is('金刚石图上 18 个', C.inCell(X.diamond).length, 18, 0);
{ const n = C.near(X.diamond, [.25, .25, .25]).list, o = C.cart(X.diamond, [.25, .25, .25]); is('金刚石键角', C.ang(C.sub(n[0].p, o), C.sub(n[1].p, o)), 109.47, .01); } { const n = C.near(X.graphite, [0, 0, 0]).list; is('石墨键角', C.ang(n[0].p, n[1].p), 120, .01); is('石墨层间距', X.graphite.c / 2, 335, 0); }
// 空间利用率：3.7 节的表
for (const [id, w] of [['fcc', .7405], ['hcp', .7405], ['bcc', .6802], ['sc', .5236]]) is(id + ' 空间利用率', C.fill(X[id]), w, .0001);
is('c/a', X.hcp.c / X.hcp.a, 1.633, .001);
// 密度：例 12 的铜；其余和手册值比
is('例 12 铜的棱长', X.fcc.a, 362.0, .05); is('例 12 铜的密度', C.density(X.fcc), 8.90, .006);
for (const [id, w, t] of [['nacl', 2.165, .01], ['cscl', 3.99, .03], ['zns', 4.09, .02], ['caf2', 3.18, .01], ['diamond', 3.51, .04], ['graphite', 2.26, .02], ['bcc', 7.87, .03], ['hcp', 1.74, .01], ['dryice', 1.64, .02], ['sc', 9.2, .1]]) is(id + ' 密度', C.density(X[id]), w, t);
{ const f = Object.fromEntries([4, 6, 8].map((n, i) => [n, C.hull(C.near(X[['zns', 'nacl', 'cscl'][i]], [[.25, .25, .25], [.5, .5, .5], [.5, .5, .5]][i]).list.map(x => x.p))])); is('四面体 6 条棱', f[4].edges.length, 6, 0); is('四面体 4 个面', f[4].faces.length, 4, 0); is('八面体 12 条棱', f[6].edges.length, 12, 0); is('八面体 8 个面', f[6].faces.length, 8, 0); is('立方体 12 条棱', f[8].edges.length, 12, 0); is('立方体 6 个面', f[8].faces.length, 6, 0); }
{ const c = X.dryice, o = C.cart(c, [0, 0, 0]); let m = 1e9; const at = []; c.b.forEach(b => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const p = C.cart(c, [b.f[0] + i, b.f[1] + j, b.f[2] + k]), d = C.DRY(b.f); at.push([p, C.add(p, C.mul(d, c.co)), C.add(p, C.mul(d, -c.co))]); } }); at.forEach(a => { if (C.dist(a[0], o) > 1) for (const q of a) for (const s of [1, -1]) m = Math.min(m, C.dist(q, C.mul(C.DRY([0, 0, 0]), s * c.co))); }); yes('干冰里不同分子的原子不相碰（最近 ' + m.toFixed(0) + ' pm）', m > 290 && m < 340); }
// 半径比：3.6 节
is('NaCl 半径比', 102 / 181, .56, .005); is('CsCl 半径比', 167 / 181, .92, .005);

// 轨道：归一化、正交、峰的位置
const grid = f => { let s = 0; const n = 90; for (let i = 0; i < n; i++) for (let j = 0; j < 2 * n; j++) { const t = (i + .5) / n * 180, p = (j + .5) / n * 180; s += f(C.sph(t, p)) * Math.sin(t * C.RAD) * (Math.PI / n) ** 2; } return s; };
const ys = Object.keys(C.Y); ys.forEach((a, i) => ys.slice(i).forEach(b => is(`∫${a}·${b}`, grid(d => C.Y[a](d) * C.Y[b](d)), a === b ? 1 : 0, .002)));
for (const o of ['1s', '2s', '2p', '3s', '3p', '3d']) { let s = 0; for (let r = .005; r < 60; r += .01) s += C.D(o, r) * .01; is(`∫D(${o})`, s, 1, .001); }
const pk = (o, w) => { const g = C.peaks(o); is(`${o} 有几个峰`, g.length, w.length, 0); w.forEach((x, i) => is(`${o} 第 ${i + 1} 个峰`, g[i], x, .011)); };
pk('1s', [1]); pk('2s', [.76, 5.24]); pk('2p', [4]); pk('3d', [9]); is('3p 主峰', C.peaks('3p').pop(), 12, .02); is('3s 主峰', C.peaks('3s').pop(), 13.1, .05); is('3p 峰数', C.peaks('3p').length, 2, 0); is('3s 峰数', C.peaks('3s').length, 3, 0);
{ const p = (o, R) => { let s = 0; for (let r = .0005; r < R; r += .001) s += C.D(o, r) * .001; return s * 100; }; is('1s 在 a₀ 球内', p('1s', 1), 32.3, .3); is('2s 在 a₀ 球内', p('2s', 1), 3.4, .1); is('2p 在 a₀ 球内', p('2p', 1), .4, .05); }
// 杂化：正交归一，最大的方向就是画出来的方向；夹角公式
for (const k in C.HYB) { const H = C.HYB[k]; H.forEach((a, i) => { H.slice(i).forEach((b, j) => { let s = 0; for (let q = 0; q < 6; q++) s += (a[q] || 0) * (b[q] || 0); is(`${k} ${i}·${i + j}`, s, j ? 0 : 1, 1e-9); }); const f = C.hybF(a); let m = -1, best; for (let t = 0; t <= 180; t += 3) for (let p = 0; p < 360; p += 3) { const d = C.sph(t, p), v = f(d); if (v > m) { m = v; best = d; } } yes(`${k} 第 ${i + 1} 个的指向`, C.ang(best, C.HDIR[k][i]) < 3.1); }); }
for (const [k, a, th] of [['sp', 1 / 2, 180], ['sp2', 1 / 3, 120], ['sp3', 1 / 4, 109.47]]) { is(k + ' 夹角', C.ang(C.HDIR[k][0], C.HDIR[k][1]), th, .01); is(k + ' 公式', Math.acos(-a / (1 - a)) / C.RAD, th, .01); is(k + ' 的 s 成分', C.HYB[k][0][0] ** 2, a, 1e-9); }
is('dsp2 相邻', C.ang(C.HDIR.dsp2[0], C.HDIR.dsp2[2]), 90, .01); is('sp3d 上下和腰', C.ang(C.HDIR.sp3d[0], C.HDIR.sp3d[3]), 90, .01); is('NH3 成键轨道 s 成分', (x => -x / (1 - x))(Math.cos(107.3 * C.RAD)), .2292, .0002);
// d 轨道和配体的夹角：8.3 节
for (const o of ['dz2', 'dx2y2']) { is(o + ' 对八面体配体', C.gap(o, C.OCT), 0, .01); is(o + ' 对四面体配体', C.gap(o, C.TET), 54.74, .01); } for (const o of ['dxy', 'dxz', 'dyz']) { is(o + ' 对八面体配体', C.gap(o, C.OCT), 45, .01); is(o + ' 对四面体配体', C.gap(o, C.TET), 35.26, .01); }

// 配合物：配位数、键长、异构体数（把所有放法列出来，转得重合的算一种）
for (const [k, n] of [['ag', 2], ['zn', 4], ['ni', 4], ['pt', 4], ['co4', 6], ['co3', 6], ['en3', 6], ['en2', 6]]) for (const v in C.CX[k]) is(`${k} ${v} 配位数`, C.CX[k][v]().don.length, n, 0);
{ const m = C.CX.en3.one(); m.bonds.forEach(b => { const e = m.atoms[b.a].el + m.atoms[b.b].el, w = { CoN: 197, NC: 149, CN: 149, CC: 151 }[e]; is('en 的 ' + e, dl(m, b.a, b.b), w, .1); }); m.atoms.forEach((a, i) => m.atoms.slice(i + 1).forEach((b, j) => { if (C.dist(a.p, b.p) < 140) yes('en 里两个原子撞上了', false); })); }
for (const [k, w] of [['en3', false]]) yes('[Co(en)3]3+ 和镜像不重合', C.same(C.CX[k].one(), C.mirror(k, C.CX[k].one())) === w);
yes('顺式 [CoCl2(en)2]+ 和镜像不重合', !C.same(C.CX.en2.cis(), C.mirror('en2', C.CX.en2.cis()))); yes('反式和镜像重合', C.same(C.CX.en2.trans(), C.mirror('en2', C.CX.en2.trans()))); yes('自己和自己重合', C.same(C.CX.en3.one(), C.CX.en3.one())); yes('顺式反式不重合', !C.same(C.CX.co4.cis(), C.CX.co4.trans())); yes('面式经式不重合', !C.same(C.CX.co3.fac(), C.CX.co3.mer()));
{ const rot = C.OCT.flatMap(a => C.OCT.filter(b => Math.abs(C.dot(a, b)) < .1).map(b => [a, b, C.cross(a, b)])), rt = (R, d) => [C.dot(R[0], d), C.dot(R[1], d), C.dot(R[2], d)], count = (D, k, Rs) => { const seen = new Set(), all = new Set(); const id = s => s.slice().sort().join(); const ch = (i, s) => { if (s.length === k) { all.add(id(s)); return; } for (let j = i; j < D.length; j++) ch(j + 1, [...s, j]); }; ch(0, []); let n = 0; for (const s of all) { if (seen.has(s)) continue; n++; for (const R of Rs) { const t = s.split(',').map(j => { const q = rt(R, D[+j]); return D.findIndex(d => C.dist(d, q) < .01); }); if (t.every(x => x >= 0)) seen.add(id(t)); } } return n; };
  is('八面体 MA4B2', count(C.OCT, 2, rot), 2, 0); is('八面体 MA3B3', count(C.OCT, 3, rot), 2, 0); is('平面四方 MA2B2', count(C.OCT.slice(2), 2, rot), 2, 0); is('四面体 MA2B2', count(C.TET, 2, rot), 1, 0); }
console.log(`立体模型几何：${ok} 条对，${bad} 条不对`); process.exit(bad ? 1 : 0);
