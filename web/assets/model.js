/* model.js：立体模型。
   第一段 ModelCore 不碰 DOM：坐标全部由键长、键角、晶胞参数算出来，node 里 require 就能用，自测在 tools/model-test.js。
   第二段是题目和文字；第三段是画法（投影、按远近排序、墨线和排线）；第四段是屏幕。
   约定：长度用 pm，z 轴朝上，屏幕正对 yz 平面。 */
(function (root, make) { const M = make(); if (typeof module === 'object' && module.exports) module.exports = M; else root.ModelCore = M; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const RAD = Math.PI / 180, NA = 6.022e23;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]), unit = a => mul(a, 1 / len(a)), ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / len(a) / len(b)))) / RAD;
  const perp = d => unit(cross(d, Math.abs(d[2]) < .9 ? [0, 0, 1] : [0, 1, 0])), dist = (a, b) => len(sub(a, b));

  /* ---------- 方向 ---------- */
  const sph = (t, f) => [Math.sin(t * RAD) * Math.cos(f * RAD), Math.sin(t * RAD) * Math.sin(f * RAD), Math.cos(t * RAD)];
  const bent = th => [[0, Math.sin(th / 2 * RAD), -Math.cos(th / 2 * RAD)], [0, -Math.sin(th / 2 * RAD), -Math.cos(th / 2 * RAD)]];           // 两根键夹 th，开口朝下
  const pyr = th => { const t = Math.asin(2 / Math.sqrt(3) * Math.sin(th / 2 * RAD)) / RAD; return [90, 210, 330].map(f => sph(180 - t, f)); };  // 三根键两两夹 th，尖朝上
  const TET = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(unit), TT = Math.acos(-1 / 3) / RAD, TETUP = [[0, 0, 1], ...[90, 210, 330].map(f => sph(TT, f))];
  const TRI = [90, 210, 330].map(f => sph(90, f)), TRIV = [0, 120, 240].map(a => [0, Math.sin(a * RAD), Math.cos(a * RAD)]), OCT = [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]];

  /* ---------- 分子 ---------- */
  const CHI = { H: 2.20, B: 2.04, C: 2.55, N: 3.04, O: 3.44, F: 3.98, S: 2.58, P: 2.19, Cl: 3.16, Br: 2.96, I: 2.66, Xe: 2.6, Be: 1.57 };
  // 中心原子放在原点；L：[[元素, 键长, 方向, 键级]]；lone：孤对的方向
  const mol = (A, L, lone = [], x = {}) => Object.assign({ atoms: [{ el: A, p: [0, 0, 0] }, ...L.map(([el, d, v]) => ({ el, p: mul(unit(v), d) }))], bonds: L.map((l, i) => ({ a: 0, b: i + 1, n: l[3] || 1, side: l[4] })), lone: lone.map(d => ({ at: 0, d: unit(d) })) }, x);
  const each = (el, d, dirs, n) => dirs.map(v => [el, d, v, n]);
  const tilt = (a, b, t) => add(mul(a, Math.cos(t * RAD)), mul(b, Math.sin(t * RAD)));   // 从 a 朝 b 偏 t 度
  const eqL = [30, 150, 270].map(f => sph(90, f));
  const MOL = {
    becl2: () => mol('Be', each('Cl', 177, [[0, 1, 0], [0, -1, 0]])),
    co2: () => mol('C', [['O', 116, [0, 1, 0], 2, [0, 0, 1]], ['O', 116, [0, -1, 0], 2, [1, 0, 0]]]),
    bf3: () => mol('B', each('F', 131, TRIV)),
    so2: () => mol('S', each('O', 143, bent(119.5), 2), [[0, 0, 1]]),
    ch4: () => mol('C', each('H', 109, TETUP)),
    nh3: () => mol('N', each('H', 101, pyr(107.3)), [[0, 0, 1]]),
    h2o: () => mol('O', each('H', 96, bent(104.5)), [sph(57, 0), sph(57, 180)]),
    nh4: () => mol('N', each('H', 103, TETUP)),
    so4: () => mol('S', each('O', 149, TETUP)),
    chcl3: () => { const t = 180 - Math.asin(2 / Math.sqrt(3) * Math.sin(111.3 / 2 * RAD)) / RAD; return mol('C', [['H', 109, [0, 0, 1]], ...[90, 210, 330].map(f => ['Cl', 176, sph(t, f)])]); },
    pcl5: () => mol('P', [...each('Cl', 214, [[0, 0, 1], [0, 0, -1]]), ...each('Cl', 202, TRI)]),
    sf4: () => { const l = [0, 1, 0], b = [0, -1, 0]; return mol('S', [...each('F', 164.6, [tilt([0, 0, 1], b, 3.45), tilt([0, 0, -1], b, 3.45)]), ...each('F', 154.5, [tilt(b, [1, 0, 0], 50.8), tilt(b, [-1, 0, 0], 50.8)])], [l]); },
    clf3: () => { const b = [0, -1, 0]; return mol('Cl', [...each('F', 169.8, [tilt([0, 0, 1], b, 2.5), tilt([0, 0, -1], b, 2.5)]), ['F', 159.8, b]], [sph(90, 30), sph(90, 150)]); },
    xef2: () => mol('Xe', each('F', 198, [[0, 0, 1], [0, 0, -1]]), eqL),
    i3: () => mol('I', each('I', 292, [[0, 0, 1], [0, 0, -1]]), eqL),
    sf6: () => mol('S', each('F', 156, OCT)),
    brf5: () => mol('Br', [['F', 169, [0, 0, 1]], ...each('F', 177, [0, 90, 180, 270].map(f => sph(84.8, f)))], [[0, 0, -1]]),
    xef4: () => mol('Xe', each('F', 195, OCT.slice(2)), [[0, 0, 1], [0, 0, -1]]),
    c2h4: () => { const y = 67, a = 121.3; const h = s => [[0, -Math.cos(a * RAD) * s, Math.sin(a * RAD)], [0, -Math.cos(a * RAD) * s, -Math.sin(a * RAD)]]; const c = [[0, -y, 0], [0, y, 0]]; return { atoms: [{ el: 'C', p: c[0] }, { el: 'C', p: c[1] }, ...h(-1).map(d => ({ el: 'H', p: add(c[0], mul(d, 109)) })), ...h(1).map(d => ({ el: 'H', p: add(c[1], mul(d, 109)) }))], bonds: [{ a: 0, b: 1, n: 2, side: [0, 0, 1] }, { a: 0, b: 2 }, { a: 0, b: 3 }, { a: 1, b: 4 }, { a: 1, b: 5 }], lone: [], pi: [{ at: [0, 1], d: [1, 0, 0] }] }; },
    c2h2: () => ({ atoms: [{ el: 'C', p: [0, -60, 0] }, { el: 'C', p: [0, 60, 0] }, { el: 'H', p: [0, -166, 0] }, { el: 'H', p: [0, 166, 0] }], bonds: [{ a: 0, b: 1, n: 3, side: [0, 0, 1] }, { a: 0, b: 2 }, { a: 1, b: 3 }], lone: [], pi: [{ at: [0, 1], d: [1, 0, 0] }, { at: [0, 1], d: [0, 0, 1] }] }),
    // C₆₀：正二十面体的 12 个顶点各削掉一刀。每条棱截成三段，两头 145（五边形的边），中间 140（两个六边形共用的边）
    c60: () => {
      const s = 145, h = 140, L = h + 2 * s, G = (1 + Math.sqrt(5)) / 2, V = []; for (const x of [1, -1]) for (const y of [G, -G]) V.push([0, x, y], [x, y, 0], [y, 0, x]);
      const P = V.map(v => mul(v, L / 2)), by = P.map((v, i) => P.map((_, j) => j).filter(j => j !== i && Math.abs(dist(v, P[j]) - L) < 1)), no = {}, A = [], B = [], five = [];
      by.forEach((q, i) => q.forEach(j => { no[i + '.' + j] = A.length; A.push({ el: 'C', p: add(P[i], mul(sub(P[j], P[i]), s / L)) }); }));
      by.forEach((q, i) => { const f = [q[0]]; while (f.length < 5) f.push(q.find(j => !f.includes(j) && by[f[f.length - 1]].includes(j))); five.push(f.map(j => no[i + '.' + j])); q.forEach(j => { if (i < j) B.push({ a: no[i + '.' + j], b: no[j + '.' + i], n: 2 }); }); });
      five.forEach(f => f.forEach((a, k) => B.push({ a, b: f[(k + 1) % 5], n: 1, five: 1 }))); return { atoms: A, bonds: B, lone: [], five };
    },
    c6h6: () => { const A = [], B = []; for (let k = 0; k < 6; k++) A.push({ el: 'C', p: mul(sph(90, k * 60), 139.7) }); for (let k = 0; k < 6; k++) A.push({ el: 'H', p: mul(sph(90, k * 60), 248) }); for (let k = 0; k < 6; k++) { B.push({ a: k, b: (k + 1) % 6 }); B.push({ a: k, b: k + 6 }); } return { atoms: A, bonds: B, lone: [], pi: [{ at: [0, 1, 2, 3, 4, 5], d: [0, 0, 1] }], ring: 92 }; },
    h2o2: () => { const O = 73.7, h = 95, a = 94.8, t = 111.8 / 2, s = Math.sin(a * RAD) * h, c = -Math.cos(a * RAD) * h; return { atoms: [{ el: 'O', p: [0, -O, 0] }, { el: 'O', p: [0, O, 0] }, { el: 'H', p: [s * Math.sin(t * RAD), -O - c, s * Math.cos(t * RAD)] }, { el: 'H', p: [-s * Math.sin(t * RAD), O + c, s * Math.cos(t * RAD)] }], bonds: [{ a: 0, b: 1 }, { a: 0, b: 2 }, { a: 1, b: 3 }], lone: [] }; }
  };
  // 价层电子对数：中心原子价电子数 + 氢和卤素各出 1 个（氧、硫出 0 个）∓ 电荷，除以 2，半个进成整数
  const VE = { Be: 2, B: 3, C: 4, N: 5, O: 6, F: 7, S: 6, P: 5, Cl: 7, Br: 7, I: 7, Xe: 8 };
  const vsepr = (A, L, z = 0) => { const e = VE[A] + L.reduce((s, x) => s + (x === 'O' || x === 'S' ? 0 : 1), 0) - z, p = Math.ceil(e / 2); return { e, pairs: p, lone: p - L.length }; };
  // 每根键的极性按电负性差记，方向从正端指向负端；加起来就是分子的（孤对的贡献没有算）
  const dipole = m => { const b = m.bonds.map(({ a, b }) => { const A = m.atoms[a], B = m.atoms[b], d = CHI[B.el] - CHI[A.el]; return { a: d >= 0 ? a : b, b: d >= 0 ? b : a, v: mul(unit(sub(B.p, A.p)), d) }; }); return { bonds: b, sum: b.reduce((s, x) => add(s, x.v), [0, 0, 0]) }; };

  /* ---------- 晶体：晶格矢量 + 基元。z 是一个晶胞里的化学式单位数，M 是摩尔质量，r 是硬球半径 ---------- */
  const cube = a => [[a, 0, 0], [0, a, 0], [0, 0, a]], hex = (a, c) => [[a, 0, 0], [-a / 2, a * Math.sqrt(3) / 2, 0], [0, 0, c]];
  const FCC = [[0, 0, 0], [.5, .5, 0], [.5, 0, .5], [0, .5, .5]], put = (el, l) => l.map(f => ({ el, f })), sh = (l, d) => l.map(f => f.map((x, i) => (x + d[i]) % 1));
  const XT = {
    sc: { a: 336, L: a => cube(a), b: put('Po', [[0, 0, 0]]), r: { Po: 168 }, M: 209, z: 1 },
    bcc: { a: 286.6, L: a => cube(a), b: put('Fe', [[0, 0, 0], [.5, .5, .5]]), r: { Fe: 286.6 * Math.sqrt(3) / 4 }, M: 55.85, z: 2 },
    fcc: { a: 2 * Math.SQRT2 * 128, L: a => cube(a), b: put('Cu', FCC), r: { Cu: 128 }, M: 63.55, z: 4 },
    hcp: { a: 320, c: 320 * Math.sqrt(8 / 3), L: (a, c) => hex(a, c), b: put('Mg', [[0, 0, 0], [1 / 3, 2 / 3, .5]]), r: { Mg: 160 }, M: 24.31, z: 2 },
    nacl: { a: 564, L: a => cube(a), b: [...put('Cl', FCC), ...put('Na', sh(FCC, [.5, 0, 0]))], r: { Na: 102, Cl: 181 }, M: 58.44, z: 4 },
    cscl: { a: 412, L: a => cube(a), b: [...put('Cl', [[0, 0, 0]]), ...put('Cs', [[.5, .5, .5]])], r: { Cs: 167, Cl: 181 }, M: 168.4, z: 1 },
    zns: { a: 541, L: a => cube(a), b: [...put('S', FCC), ...put('Zn', sh(FCC, [.25, .25, .25]))], r: { Zn: 74, S: 160 }, M: 97.5, z: 4 },
    caf2: { a: 546, L: a => cube(a), b: [...put('Ca', FCC), ...put('F', [...sh(FCC, [.25, .25, .25]), ...sh(FCC, [.75, .75, .75])])], r: { Ca: 103, F: 133 }, M: 78.08, z: 4 },
    diamond: { a: 4 * 154 / Math.sqrt(3), L: a => cube(a), b: put('C', [...FCC, ...sh(FCC, [.25, .25, .25])]), r: { C: 77 }, M: 12.01, z: 8 },
    graphite: { a: 142 * Math.sqrt(3), c: 670, L: (a, c) => hex(a, c), b: put('C', [[0, 0, 0], [1 / 3, 2 / 3, 0], [0, 0, .5], [2 / 3, 1 / 3, .5]]), r: { C: 71 }, M: 12.01, z: 4 },
    dryice: { a: 562, L: a => cube(a), b: put('C', FCC), r: { C: 60 }, M: 44.01, z: 4, co: 116 }
  };
  const DRY = f => { const k = [f[0] % 1, f[1] % 1, f[2] % 1].map(x => Math.abs(x) > .25 ? 1 : 0).join(''); return unit({ '000': [1, 1, 1], '101': [-1, -1, 1], '011': [-1, 1, -1], '110': [1, -1, -1] }[k]); };   // 干冰里四个位置的分子各朝一条体对角线
  const cry = id => { const x = XT[id]; return Object.assign({ id, V: x.L(x.a, x.c) }, x); };
  const cart = (c, f) => add(add(mul(c.V[0], f[0]), mul(c.V[1], f[1])), mul(c.V[2], f[2]));
  const vol = c => Math.abs(dot(c.V[0], cross(c.V[1], c.V[2])));
  const E = 1e-6, on = x => Math.abs(x) < E ? 0 : Math.abs(x - 1) < E ? 1 : -1;
  // 晶胞里（含边界上）的全部原子；share 是归这个晶胞的份额，由它在哪几个面上决定
  function inCell(c) {
    const out = [];
    c.b.forEach((b, k) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let l = 0; l < 2; l++) { const f = [b.f[0] + i, b.f[1] + j, b.f[2] + l]; if (f.some(x => x > 1 + E)) continue; const s = f.map(on), n = s.filter(x => x >= 0).length; const wedge = s[0] >= 0 && s[1] >= 0 ? ang(mul(c.V[0], s[0] ? -1 : 1), mul(c.V[1], s[1] ? -1 : 1)) / 360 : s[0] >= 0 || s[1] >= 0 ? .5 : 1; out.push({ el: b.el, k, f, p: cart(c, f), on: s, kind: ['体内', '面上', '棱上', '顶点'][n], share: wedge * (s[2] >= 0 ? .5 : 1) }); } });
    return out;
  }
  const tally = c => { const T = {}; inCell(c).forEach(a => { const t = T[a.el] = T[a.el] || { sum: 0, by: {} }; t.sum += a.share; const b = t.by[a.kind] = t.by[a.kind] || { n: 0, sum: 0 }; b.n++; b.sum += a.share; }); return T; };
  // 离 f 最近的一圈：不同元素的晶体里最近的必是异号离子，单质里是同种原子
  function near(c, f) {
    const p = cart(c, f), all = []; for (const b of c.b) for (let i = -3; i < 4; i++) for (let j = -3; j < 4; j++) for (let l = -3; l < 4; l++) { const g = [b.f[0] + i, b.f[1] + j, b.f[2] + l], q = cart(c, g), d = dist(p, q); if (d > 1) all.push({ el: b.el, f: g, p: q, d }); }
    const m = all.reduce((s, x) => Math.min(s, x.d), 1e9); return { d: m, list: all.filter(x => x.d < m * 1.005) };
  }
  const density = c => c.z * c.M / (NA * vol(c) * 1e-30);
  const fill = c => { const T = tally(c); let v = 0; for (const e in T) v += T[e].sum * 4 / 3 * Math.PI * c.r[e] ** 3; return v / vol(c); };
  // 凸多面体的棱和面（点数不多，直接试每三个点）
  function hull(P) {
    const F = [], c = mul(P.reduce(add, [0, 0, 0]), 1 / P.length), seen = new Set();
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) for (let k = j + 1; k < P.length; k++) {
      let n = cross(sub(P[j], P[i]), sub(P[k], P[i])); if (len(n) < 1) continue; n = unit(n); if (dot(n, sub(P[i], c)) < 0) n = mul(n, -1); const h = dot(n, P[i]); if (P.some(q => dot(n, q) > h + .5)) continue;
      const on = P.map((q, m) => m).filter(m => Math.abs(dot(n, P[m]) - h) < .5), key = on.join(); if (seen.has(key)) continue; seen.add(key);
      const m = mul(on.reduce((s, x) => add(s, P[x]), [0, 0, 0]), 1 / on.length), u = unit(sub(P[on[0]], m)), v = cross(n, u); on.sort((a, b) => Math.atan2(dot(sub(P[a], m), v), dot(sub(P[a], m), u)) - Math.atan2(dot(sub(P[b], m), v), dot(sub(P[b], m), u))); F.push({ n, i: on });
    }
    const e = new Map(); F.forEach(f => f.i.forEach((a, k) => { const b = f.i[(k + 1) % f.i.length]; e.set(Math.min(a, b) + '-' + Math.max(a, b), [a, b]); })); return { faces: F, edges: [...e.values()] };
  }

  /* ---------- 原子轨道：角度部分（归一化）、氢原子的径向部分（r 以 a₀ 为单位） ---------- */
  const q4 = Math.sqrt(4 * Math.PI), Y = {
    s: () => 1 / q4, px: d => Math.sqrt(3) * d[0] / q4, py: d => Math.sqrt(3) * d[1] / q4, pz: d => Math.sqrt(3) * d[2] / q4,
    dz2: d => Math.sqrt(5) / 2 * (3 * d[2] * d[2] - 1) / q4, dx2y2: d => Math.sqrt(15) / 2 * (d[0] * d[0] - d[1] * d[1]) / q4, dxy: d => Math.sqrt(15) * d[0] * d[1] / q4, dxz: d => Math.sqrt(15) * d[0] * d[2] / q4, dyz: d => Math.sqrt(15) * d[1] * d[2] / q4
  };
  const RR = {
    '1s': r => 2 * Math.exp(-r), '2s': r => (2 - r) * Math.exp(-r / 2) / (2 * Math.SQRT2), '2p': r => r * Math.exp(-r / 2) / (2 * Math.sqrt(6)),
    '3s': r => 2 / (81 * Math.sqrt(3)) * (27 - 18 * r + 2 * r * r) * Math.exp(-r / 3), '3p': r => 4 / (81 * Math.sqrt(6)) * (6 * r - r * r) * Math.exp(-r / 3), '3d': r => 4 / (81 * Math.sqrt(30)) * r * r * Math.exp(-r / 3)
  };
  const D = (o, r) => (r * RR[o](r)) ** 2;
  const peaks = o => { const a = []; for (let r = .02; r < 30; r += .01) if (D(o, r) > D(o, r - .01) && D(o, r) >= D(o, r + .01) && D(o, r) > 1e-5) a.push(+r.toFixed(2)); return a; };
  // 杂化轨道：每一行是 s、px、py、pz、dz²、dx²−y² 的系数
  const h = Math.SQRT1_2, t3 = 1 / Math.sqrt(3), t6 = 1 / Math.sqrt(6), r23 = Math.sqrt(2 / 3), s3 = Math.sqrt(3) / 2;
  const HYB = {
    sp: [[h, 0, 0, h], [h, 0, 0, -h]], sp2: TRI.map(d => [t3, r23 * d[0], r23 * d[1], 0]), sp3: TET.map(d => [.5, s3 * d[0], s3 * d[1], s3 * d[2]]),
    dsp2: [[.5, h, 0, 0, 0, .5], [.5, -h, 0, 0, 0, .5], [.5, 0, h, 0, 0, -.5], [.5, 0, -h, 0, 0, -.5]],
    sp3d: [...TRI.map(d => [t3, r23 * d[0], r23 * d[1], 0]), [0, 0, 0, h, h], [0, 0, 0, -h, h]],
    sp3d2: [[t6, 0, 0, h, t3], [t6, 0, 0, -h, t3], [t6, h, 0, 0, -.5 * t3, .5], [t6, -h, 0, 0, -.5 * t3, .5], [t6, 0, h, 0, -.5 * t3, -.5], [t6, 0, -h, 0, -.5 * t3, -.5]]
  };
  const BASE = ['s', 'px', 'py', 'pz', 'dz2', 'dx2y2'], hybF = c => d => c.reduce((s, k, i) => s + (k ? k * Y[BASE[i]](d) : 0), 0);
  const HDIR = { sp: [[0, 0, 1], [0, 0, -1]], sp2: TRI, sp3: TET, dsp2: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], sp3d: [...TRI, [0, 0, 1], [0, 0, -1]], sp3d2: [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]] };
  const LOBE = { px: [[1, 0, 0]], py: [[0, 1, 0]], pz: [[0, 0, 1]], dx2y2: [[1, 0, 0], [0, 1, 0]], dxy: [[1, 1, 0], [1, -1, 0]], dxz: [[1, 0, 1], [1, 0, -1]], dyz: [[0, 1, 1], [0, 1, -1]], dz2: [[0, 0, 1]] };   // 每个瓣的轴（对面那一瓣自动补上）
  const lobes = o => LOBE[o].flatMap(d => { d = unit(d); return [d, mul(d, -1)]; });
  const gap = (o, lig) => { let m = 180; for (const a of o === 'dz2' ? [[0, 0, 1], [0, 0, -1]] : lobes(o)) for (const b of lig) m = Math.min(m, ang(a, b)); return m; };   // 瓣和最近的配体差多少度

  /* ---------- 配合物 ---------- */
  const amm = (d, l) => { const N = mul(d, l), u = perp(d), v = cross(d, u), t = 111 * RAD; return [{ el: 'N', p: N }, ...[0, 120, 240].map(a => ({ el: 'H', p: add(N, mul(add(mul(d, -Math.cos(t)), mul(add(mul(u, Math.cos(a * RAD)), mul(v, Math.sin(a * RAD))), Math.sin(t))), 101)) }))]; };
  // 乙二胺：两个 N 在 a、b 两个方向，C–N 149、C–C 151 定出两个碳
  const en = (a, b, l) => { const A = mul(a, l), B = mul(b, l), m = mul(add(A, B), .5), t = unit(sub(B, A)), u = unit(m), n = unit(cross(a, b)), half = dist(A, B) / 2, y = 35, x = Math.sqrt(75.5 ** 2 - y * y), H = Math.sqrt(149 ** 2 - (half - x) ** 2 - y * y); return [{ el: 'N', p: A }, { el: 'C', p: add(add(m, mul(u, H)), add(mul(t, -x), mul(n, y))) }, { el: 'C', p: add(add(m, mul(u, H)), add(mul(t, x), mul(n, -y))) }, { el: 'N', p: B }]; };
  // lig：[种类, 方向(或两个方向), 键长]
  function cx(A, lig) {
    const atoms = [{ el: A, p: [0, 0, 0] }], bonds = [], don = [];
    lig.forEach(([k, d, l, d2]) => { const i = atoms.length;
      if (k === 'NH3') { atoms.push(...amm(d, l)); bonds.push({ a: 0, b: i, co: 1 }, { a: i, b: i + 1 }, { a: i, b: i + 2 }, { a: i, b: i + 3 }); don.push(i); }
      else if (k === 'CN') { atoms.push({ el: 'C', p: mul(d, l) }, { el: 'N', p: mul(d, l + 115) }); bonds.push({ a: 0, b: i, co: 1 }, { a: i, b: i + 1, n: 3 }); don.push(i); }
      else if (k === 'en') { atoms.push(...en(d, d2, l)); bonds.push({ a: 0, b: i, co: 1 }, { a: 0, b: i + 3, co: 1 }, { a: i, b: i + 1 }, { a: i + 1, b: i + 2 }, { a: i + 2, b: i + 3 }); don.push(i, i + 3); }
      else { atoms.push({ el: k, p: mul(d, l) }); bonds.push({ a: 0, b: i, co: 1 }); don.push(i); } });
    return { atoms, bonds, don, lone: [] };
  }
  const X = [1, 0, 0], X_ = [-1, 0, 0], Yy = [0, 1, 0], Y_ = [0, -1, 0], Z = [0, 0, 1], Z_ = [0, 0, -1];
  const mix6 = cl => cx('Co', OCT.map(d => cl.some(c => dist(c, d) < .1) ? ['Cl', d, 225] : ['NH3', d, 197])), mix4 = (cl, D) => D.map(d => cl.includes(d) ? ['Cl', d, 232] : ['NH3', d, 203]);
  const CX = {
    ag: { a: () => cx('Ag', [Yy, Y_].map(d => ['NH3', d, 212])) },
    zn: { a: () => cx('Zn', TETUP.map(d => ['NH3', d, 203])), b: () => cx('Zn', TETUP.map((d, i) => i < 2 ? ['Cl', d, 225] : ['NH3', d, 203])) },
    ni: { a: () => cx('Ni', [Yy, Y_, Z, Z_].map(d => ['CN', d, 187])) },
    pt: { cis: () => cx('Pt', mix4([Yy, Z], [Yy, Y_, Z, Z_])), trans: () => cx('Pt', mix4([Z, Z_], [Yy, Y_, Z, Z_])) },
    co4: { cis: () => mix6([Yy, Z]), trans: () => mix6([Z, Z_]) },
    co3: { fac: () => mix6([X, Yy, Z]), mer: () => mix6([Yy, Z, Z_]) },
    en3: { one: () => cx('Co', [['en', X, 197, Yy], ['en', Z, 197, X_], ['en', Y_, 197, Z_]]) },
    en2: { cis: () => cx('Co', [['Cl', X, 225], ['Cl', Yy, 225], ['en', X_, 197, Z], ['en', Y_, 197, Z_]]), trans: () => cx('Co', [['Cl', Z, 225], ['Cl', Z_, 225], ['en', X, 197, Yy], ['en', X_, 197, Y_]]) }
  };
  const MIR = { en3: p => [p[1], p[0], p[2]], en2: p => [p[1], p[0], p[2]] };   // 取 x=y 那个面照镜子，配位原子还落在原来的位置上
  // 能不能转到完全重合：试遍八面体（立方体）的 24 种转法；puck 是五元环的翘曲，太小，不参与比较
  const ROT24 = (() => { const o = []; for (const a of OCT) for (const b of OCT) if (Math.abs(dot(a, b)) < .1) o.push([a, b, cross(a, b)]); return o; })();
  const links = m => { const i = p => OCT.findIndex(d => ang(d, p) < 5), s = []; for (let k = 0; k < m.don.length; k++) { const a = m.atoms[m.don[k]]; s.push(a.el + i(a.p)); } m.bonds.forEach(b => { if (m.atoms[b.a].el === 'C' && m.atoms[b.b].el === 'C') { const n = c => m.bonds.map(x => x.a === c ? x.b : x.b === c ? x.a : -1).find(x => x >= 0 && m.atoms[x].el === 'N'); s.push('en' + [i(m.atoms[n(b.a)].p), i(m.atoms[n(b.b)].p)].sort().join('')); } }); return s.sort().join(' '); };
  const same = (m, w) => ROT24.some(R => links(Object.assign({}, m, { atoms: m.atoms.map(a => ({ el: a.el, p: [dot(R[0], a.p), dot(R[1], a.p), dot(R[2], a.p)] })) })) === links(w));
  const mirror = (id, m) => Object.assign({}, m, { atoms: m.atoms.map(a => ({ el: a.el, p: MIR[id](a.p) })) });

  return { add, sub, mul, dot, cross, len, unit, ang, perp, dist, sph, TET, TETUP, OCT, TRI, MOL, vsepr, dipole, XT, cry, cart, vol, inCell, tally, near, density, fill, hull, DRY, Y, D, peaks, HYB, hybF, HDIR, lobes, gap, CX, mirror, same, RAD };
});

/* ==================== 题目和文字 ====================
   q 先猜的问题，o 选项，a 正确的是第几个，w 一句道理，n 书里的站；ask 之外的字段：f 化学式，t 名字，x 一行交代，go 答完以后打开什么 */
(function () {
  'use strict'; if (typeof App === 'undefined') return;
  const C = ModelCore, GROUPS = [['orb', '原子轨道'], ['mol', '分子的形状'], ['cry', '晶体'], ['cx', '配合物']];
  const M = [
    { id: '1s', g: 'orb', t: '1s 轨道', o: ['核上', '离核 52.9 pm 的球面上', '哪里都一样'], q: '氢原子的 1s 电子，最可能在离核多远的地方找到？', a: 1, w: '核那里概率密度最大，可是那里几乎没有体积。每个球壳的面积乘上概率密度，在 r = a₀ = 52.9 pm 处最大。', n: ['prop-radial-peaks', 'def-radial-distribution'], cmp: [], node: 0 },
    { id: '2s', g: 'orb', t: '2s 轨道', o: ['没有', '1 个', '2 个'], q: '2s 轨道有几个球形的节面？', a: 1, w: 'ns 轨道有 n−1 个球形节面。2s 的波函数在 r = 2a₀ 处变号，曲线在那里碰到零，左右各一个峰：0.76a₀ 和 5.24a₀。', n: ['prop-radial-peaks', 'prop-penetration'], cmp: ['2p'], node: 0, go: { cloud: 1 } },
    { id: '2p', g: 'orb', t: '2p 轨道', o: ['正电荷和负电荷', '波函数的正号和负号', '两种自旋'], q: '两瓣上写的 ＋ 和 −，说的是什么？', a: 1, w: '像水波有峰有谷，这是波函数数值的符号，和电荷无关。成键时同号的瓣重叠才互相加强。', n: ['def-electron-cloud', 'mod-valence-bond'], cmp: ['2s'], pick: ['px', 'py', 'pz'], at: 'pz' },
    { id: '3d', g: 'orb', t: '3d 轨道', o: ['0 个', '1 个', '2 个'], q: '一个 3d 轨道有几个过核的节面？', a: 2, w: '过核的节面有 l 个，d 轨道 l = 2。dz² 的两个节面是锥面，另外四个 d 轨道的是互相垂直的平面。', n: ['prop-radial-peaks', 'def-electron-cloud'], cmp: ['3p', '3s'], pick: ['dxy', 'dxz', 'dyz', 'dx2y2', 'dz2'], at: 'dxy', go: { nodes: 1 } },
    { id: 'sp', g: 'orb', t: 'sp 杂化', o: ['90°', '120°', '180°'], q: '两个 sp 杂化轨道夹多少度？', a: 2, w: '记 α 是轨道里 s 的成分，cos θ = −α/(1−α)。sp 轨道 s 占一半，α = 1/2，cos θ = −1，θ = 180°。', n: ['form-hybrid-angle', 'prop-sp-types'], go: { angle: 1 }, s: '1/2', eg: 'BeCl₂、C₂H₂', arcs: [[0, 1]] },
    { id: 'sp2', g: 'orb', t: 'sp² 杂化', o: ['就在这个平面里', '垂直于这个平面', '没有剩下的 p 轨道'], q: '还剩一个 p 轨道没参加杂化，它朝哪边？', a: 1, w: '一个 s 和两个 p 杂化，三个轨道都在同一平面内；第三个 p 垂直于这个平面，留着和邻居肩并肩成 π 键。', n: ['prop-sp-types', 'def-sigma-pi'], go: { p: 1 }, s: '1/3', eg: 'BF₃、C₂H₄', arcs: [[0, 2]] },
    { id: 'sp3', g: 'orb', t: 'sp³ 杂化', o: ['90°', '109.5°', '120°'], q: '四个 sp³ 杂化轨道，两两夹多少度？', a: 1, w: '每个轨道 s 占四分之一，α = 1/4，cos θ = −α/(1−α) = −1/3，θ = 109.5°，正好指向正四面体的四个顶点。', n: ['form-hybrid-angle', 'prop-sp-types'], go: { angle: 1 }, s: '1/4', eg: 'CH₄、NH₄⁺', arcs: [[0, 2]] },
    { id: 'dsp2', g: 'orb', t: 'dsp² 杂化', o: ['正四面体的四个顶点', '正方形的四个角', '三角锥的四个顶点'], q: '同样是四个轨道，dsp² 指向哪里？', a: 1, w: '参加进来的是 d(x²−y²)，它的四个瓣就沿 x、y 轴，四个杂化轨道于是都在一个平面里，相邻的夹 90°。', n: ['mod-vb-complex', 'def-inner-outer'], go: { angle: 1 }, s: '1/4', eg: '[Ni(CN)₄]²⁻、[PtCl₄]²⁻', arcs: [[0, 2]] },
    { id: 'sp3d', g: 'orb', t: 'sp³d 杂化', o: ['90°', '109.5°', '120°'], q: '上下两个轨道，和腰上的夹多少度？', a: 0, w: '五个轨道指向三角双锥的顶点：腰上三个互成 120°，上下两个和腰上的成 90°。五个位置并不等同。', n: ['prop-sp-types', 'mod-vb-complex'], go: { angle: 1 }, eg: 'PCl₅', arcs: [[0, 3], [0, 2]] },
    { id: 'sp3d2', g: 'orb', t: 'sp³d² 杂化', o: ['一样，都是正八面体', 'd²sp³ 是三棱柱', 'd²sp³ 是平面六边形'], q: '写成 d²sp³ 的时候，六个轨道的指向变不变？', a: 0, w: '指向都是正八面体的六个顶点。d 写在前面用的是 (n−1)d，叫内轨型；写在后面用的是 nd，叫外轨型。', n: ['mod-vb-complex', 'def-inner-outer'], go: { angle: 1 }, eg: 'SF₆、[FeF₆]³⁻', arcs: [[0, 2]] },

    { id: 'becl2', g: 'mol', f: 'BeCl_2', t: '气态氯化铍', c: ['Be', ['Cl', 'Cl']], sh: '直线形', q: '铍周围有几对价层电子？', o: ['2 对', '3 对', '4 对'], a: 0, w: '铍出 2 个电子，两个氯各出 1 个，(2＋2)/2 = 2 对。两对电子离得最远的办法是排成一条直线，对应 sp 杂化。', n: ['meth-vsepr', 'prop-sp-types'], go: { angle: 1 }, arcs: [[1, 0, 2]] },
    { id: 'co2', g: 'mol', f: 'CO_2', t: '二氧化碳', c: ['C', ['O', 'O']], sh: '直线形', q: '两个 C=O 键都有极性，整个分子有没有极性？', o: ['有', '没有'], a: 1, w: '两个键的极性大小相等、方向正好相反，加起来是零。', n: ['thm-polarity-geometry', 'meth-vsepr'], go: { dip: 1 }, arcs: [[1, 0, 2]] },
    { id: 'bf3', g: 'mol', f: 'BF_3', t: '三氟化硼', c: ['B', ['F', 'F', 'F']], sh: '平面三角形', q: 'F–B–F 键角是多少？', o: ['90°', '109.5°', '120°'], a: 2, w: '硼周围 3 对电子，没有孤对，三对平分一圈，每两根键夹 120°。', n: ['meth-vsepr', 'prop-sp-types'], go: { angle: 1 }, arcs: [[1, 0, 2]] },
    { id: 'so2', g: 'mol', f: 'SO_2', t: '二氧化硫', c: ['S', ['O', 'O']], sh: 'V 形', q: '和 CO₂ 一样是一个带两个氧，SO₂ 是什么形状？', o: ['直线形', 'V 形', '三角锥'], a: 1, w: '硫有 6 个价电子，氧算提供 0 个，6/2 = 3 对，比 CO₂ 多出一对孤对。孤对占去一个方向，两个氧就弯下来了，键角约 119.5°。', n: ['meth-vsepr', 'mod-vsepr'], go: { lone: 1, angle: 1 }, arcs: [[1, 0, 2]] },
    { id: 'ch4', g: 'mol', f: 'CH_4', t: '甲烷', c: ['C', ['H', 'H', 'H', 'H']], sh: '正四面体', q: 'H–C–H 键角是多少？', o: ['90°', '109.5°', '120°'], a: 1, w: '4 对电子在空间里分得最开，指向正四面体的顶点，两两夹 109.5°。画在纸上像 90°，转一转就看出来了。', n: ['meth-vsepr', 'form-hybrid-angle'], go: { angle: 1 }, arcs: [[1, 0, 2]] },
    { id: 'nh3', g: 'mol', f: 'NH_3', t: '氨', c: ['N', ['H', 'H', 'H']], sh: '三角锥', q: 'H–N–H 键角是多少？', o: ['107.3°', '109.5°', '120°'], a: 0, w: '氮周围也是 4 对电子，其中一对是孤对。孤对比成键的占地方，把三根 N–H 键往一起压，109.5° 就成了 107.3°。', n: ['mod-vsepr', 'prop-unequal-hybridization'], go: { lone: 1, angle: 1 }, arcs: [[1, 0, 3]] },
    { id: 'h2o', g: 'mol', f: 'H_2O', t: '水', c: ['O', ['H', 'H']], sh: 'V 形', q: 'H–O–H 键角是多少？', o: ['90°', '104.5°', '107.3°', '180°'], a: 1, w: '氧周围 4 对电子，两对是孤对，压得比氨更厉害，键角收到 104.5°。', n: ['mod-vsepr', 'prop-unequal-hybridization'], go: { lone: 1, angle: 1 }, arcs: [[1, 0, 2]], mu: '1.85 D' },
    { id: 'nh4', g: 'mol', f: 'NH_4^+', t: '铵根', c: ['N', ['H', 'H', 'H', 'H'], 1], sh: '正四面体', q: '有一根 N–H 键是配位键，它和另外三根有区别吗？', o: ['更长一些', '更短一些', '没有区别'], a: 2, w: '配位键只说明那对电子原先全归氮。键一旦形成，四根 N–H 键的键长、键能都相同，键角都是 109.5°。', n: ['def-coordinate-bond', 'meth-vsepr'], go: { angle: 1 }, arcs: [[1, 0, 2]] },
    { id: 'so4', g: 'mol', f: 'SO_4^{2-}', t: '硫酸根', c: ['S', ['O', 'O', 'O', 'O'], -2], sh: '正四面体', q: '硫周围有几对价层电子？', o: ['3 对', '4 对', '6 对'], a: 1, w: '硫 6 个，氧算提供 0 个，两个负电荷要加上，(6＋0＋2)/2 = 4 对，全用来连氧，正四面体。', n: ['meth-vsepr', 'mod-vsepr'], go: { angle: 1 }, arcs: [[1, 0, 2]] },
    { id: 'chcl3', g: 'mol', f: 'CHCl_3', t: '氯仿', c: ['C', ['H', 'Cl', 'Cl', 'Cl']], sh: '变形四面体', q: 'CH₄ 没有极性。换掉三个氢，氯仿有没有极性？', o: ['有', '没有'], a: 0, w: '四个配位原子不全相同，对称性破了。三根 C–Cl 键的极性合起来朝着氯那一边，没有东西把它抵掉。', n: ['thm-polarity-geometry', 'def-dipole-moment'], go: { dip: 1 }, arcs: [[2, 0, 4]] },
    { id: 'pcl5', g: 'mol', f: 'PCl_5', t: '五氯化磷', c: ['P', ['Cl', 'Cl', 'Cl', 'Cl', 'Cl']], sh: '三角双锥', q: '上下两根 P–Cl 键，和腰上的三根比？', o: ['上下的长', '一样长', '上下的短'], a: 0, w: '上下的键和腰上三根都夹 90°，受到的排斥更大，被推得远一些：214 pm，腰上的是 202 pm。', n: ['meth-vsepr', 'prop-sp-types'], go: { len: 1 }, arcs: [[1, 0, 3], [3, 0, 5]], lens: [[0, 1], [0, 3]] },
    { id: 'sf4', g: 'mol', f: 'SF_4', t: '四氟化硫', c: ['S', ['F', 'F', 'F', 'F']], sh: '变形四面体，也叫跷跷板形', q: '5 对电子里有 1 对孤对，它放在哪里？', o: ['顶上', '腰上'], a: 1, w: '腰上的位置只有 2 个成 90° 的邻居，顶上有 3 个。孤对最占地方，放在腰上排斥最小。', n: ['meth-vsepr', 'mod-vsepr'], go: { lone: 1 }, arcs: [[3, 0, 4], [1, 0, 2]] },
    { id: 'clf3', g: 'mol', f: 'ClF_3', t: '三氟化氯', c: ['Cl', ['F', 'F', 'F']], sh: 'T 形', q: '一个氯带三个氟，是什么形状？', o: ['平面三角形', '三角锥', 'T 形'], a: 2, w: '(7＋3)/2 = 5 对，3 对成键、2 对孤对。两对孤对都躲在腰上，剩下三个氟排成一个 T。', n: ['meth-vsepr', 'mod-vsepr'], go: { lone: 1 }, arcs: [[1, 0, 3]] },
    { id: 'xef2', g: 'mol', f: 'XeF_2', t: '二氟化氙', c: ['Xe', ['F', 'F']], sh: '直线形', q: '氙上有几对孤对电子？', o: ['1 对', '2 对', '3 对'], a: 2, w: '(8＋2)/2 = 5 对，两对成键，剩 3 对孤对，全在腰上围成一圈，两个氟只能在上下两头。', n: ['meth-vsepr', 'thm-polarity-geometry'], go: { lone: 1 }, arcs: [[1, 0, 2]] },
    { id: 'i3', g: 'mol', f: 'I_3^-', t: '三碘离子', c: ['I', ['I', 'I'], -1], sh: '直线形', q: '三个碘是怎么排的？', o: ['V 形', '一条直线', '三角形'], a: 1, w: '把中间的碘当中心，(7＋2＋1)/2 = 5 对，别漏了负电荷那个电子。3 对孤对都在腰上，三个碘在一条直线上。', n: ['meth-vsepr', 'mod-vsepr'], go: { lone: 1, angle: 1 }, arcs: [[1, 0, 2]] },
    { id: 'sf6', g: 'mol', f: 'SF_6', t: '六氟化硫', c: ['S', ['F', 'F', 'F', 'F', 'F', 'F']], sh: '正八面体', q: '相邻的两根 S–F 键夹多少度？', o: ['60°', '90°', '109.5°'], a: 1, w: '6 对电子指向正八面体的顶点，相邻的夹 90°。八个面是说它的外形，中心只连着 6 个氟。', n: ['meth-vsepr', 'prop-sp-types'], go: { angle: 1 }, arcs: [[1, 0, 3]] },
    { id: 'brf5', g: 'mol', f: 'BrF_5', t: '五氟化溴', c: ['Br', ['F', 'F', 'F', 'F', 'F']], sh: '四方锥', q: '一个溴带五个氟，是什么形状？', o: ['三角双锥', '四方锥', '平面五边形'], a: 1, w: '(7＋5)/2 = 6 对，八面体排布里有一对是孤对。拿掉一个顶点，剩下四方锥；孤对还把底下四个氟往上顶了一点。', n: ['meth-vsepr', 'mod-vsepr'], go: { lone: 1 }, arcs: [[1, 0, 2]] },
    { id: 'xef4', g: 'mol', f: 'XeF_4', t: '四氟化氙', c: ['Xe', ['F', 'F', 'F', 'F']], sh: '平面正方形', q: '氙上带着孤对电子，分子有没有极性？', o: ['有', '没有'], a: 1, w: '两对孤对一上一下正好相对，四根 Xe–F 键两两相对，全部抵消。有孤对不等于有极性，要看矢量和。', n: ['thm-polarity-geometry', 'meth-vsepr'], go: { lone: 1, dip: 1 }, arcs: [[1, 0, 3]] },
    { id: 'c2h4', g: 'mol', f: 'C_2H_4', t: '乙烯', hy: '每个碳 sp² 杂化', q: '六个原子在不在同一个平面里？', o: ['在', '不在'], a: 0, w: '两个碳各剩一个 p 轨道，要肩并肩重叠成 π 键就得互相平行，两头的平面于是被锁成同一个。', n: ['prop-sp-types', 'def-sigma-pi'], go: { pi: 1 }, arcs: [[2, 0, 3]] },
    { id: 'c2h2', g: 'mol', f: 'C_2H_2', t: '乙炔', hy: '每个碳 sp 杂化', q: '两个碳之间的三根键里，有几根是 π 键？', o: ['1 根', '2 根', '3 根'], a: 1, w: '每个碳 sp 杂化后剩两个互相垂直的 p 轨道，各配成一个 π 键；第三根是沿轴的 σ 键。', n: ['prop-sp-types', 'def-sigma-pi'], go: { pi: 1 }, arcs: [[1, 0, 2]] },
    { id: 'c6h6', g: 'mol', f: 'C_6H_6', t: '苯', hy: '每个碳 sp² 杂化', q: '六根碳碳键是长短相间的吗？', o: ['是，单双键交替', '不是，六根一样长'], a: 1, w: '六个 p 轨道互相平行，一起重叠成环形的大 π 键，电子不归哪两个碳。六根键都是 140 pm，介于 C–C 的 154 和 C=C 的 134 之间。石墨的层里也是这样。', n: ['prop-mixed-crystal', 'def-sigma-pi'], go: { pi: 1, len: 1 }, arcs: [[1, 0, 5]], lens: [[0, 1], [3, 4]] },
    { id: 'h2o2', g: 'mol', f: 'H_2O_2', t: '过氧化氢', hy: '每个氧不等性 sp³ 杂化', q: '四个原子在不在同一个平面里？', o: ['在', '不在'], a: 1, w: '像一本翻开的书，O–O 在书脊上，两个 O–H 各在一页，两页夹约 112°。两边的极性抵不掉，所以它是极性分子。', n: ['prop-unequal-hybridization', 'thm-polarity-geometry'], go: { book: 1 }, arcs: [[2, 0, 1]] },

    { id: 'sc', g: 'cry', t: '简单立方', f: 'Po', el: '钋', q: '每个原子有几个最近的邻居？', o: ['4 个', '6 个', '8 个'], a: 1, w: '前后、左右、上下各一个。空间利用率只有 52.36%，太松，金属里只有钋这样堆。', n: ['form-packing-efficiency'], go: { mode: 'near' }, c0: [0, 0, 0] },
    { id: 'bcc', g: 'cry', t: '体心立方', f: 'Fe', el: '铁', q: '一个晶胞里有几个铁原子？', o: ['1 个', '2 个', '9 个'], a: 1, w: '图上画着 9 个，可顶点上的由 8 个晶胞分，8×1/8 = 1，加上体心 1 个，一共 2 个。', n: ['form-packing-efficiency'], go: { mode: 'count' }, c0: [.5, .5, .5] },
    { id: 'fcc', g: 'cry', t: '面心立方', f: 'Cu', el: '铜', q: '每个铜原子有几个最近的邻居？', o: ['6 个', '8 个', '12 个'], a: 2, w: '同一密排层里 6 个，上一层 3 个，下一层 3 个。等大的球挨得最近也就是 12 个。', n: ['form-packing-efficiency'], go: { mode: 'near' }, c0: [.5, .5, 1] },
    { id: 'hcp', g: 'cry', t: '六方最密', f: 'Mg', el: '镁', q: '和面心立方比，谁的空间利用率大？', o: ['面心立方大', '六方大', '一样大'], a: 2, w: '两种堆法用的是同一种密排层，层间距也相同，只差叠放的次序：这里是 ABAB，面心立方是 ABCABC。都是 74.05%。', n: ['form-packing-efficiency'], go: { mode: 'pack' }, c0: [1 / 3, 2 / 3, .5] },
    { id: 'nacl', g: 'cry', f: 'NaCl', t: '氯化钠', q: '图上画了 14 个氯、13 个钠，真正归这个晶胞的氯有几个？', o: ['1 个', '4 个', '8 个', '14 个'], a: 1, w: '顶点 8×1/8 = 1，面心 6×1/2 = 3，合 4 个 Cl⁻。钠在棱上 12×1/4 = 3，体心 1，也是 4 个，所以是 1:1。', n: ['def-ionic-crystal-types', 'thm-radius-ratio'], go: { mode: 'count' }, c0: [.5, .5, .5], ion: { Na: 'Na^+', Cl: 'Cl^-' }, rr: ['Na', 'Cl', '0.414 到 0.732 之间，配位数 6'] },
    { id: 'cscl', g: 'cry', f: 'CsCl', t: '氯化铯', q: '每个 Cs⁺ 周围最近的 Cl⁻ 有几个？', o: ['4 个', '6 个', '8 个'], a: 2, w: 'Cs⁺ 在立方体中心，八个顶点上的 Cl⁻ 离它一样近。Cs⁺ 够大，撑得开 8 个 Cl⁻。体心和顶点不是同一种离子，所以它不叫体心立方。', n: ['def-ionic-crystal-types', 'thm-radius-ratio'], go: { mode: 'near' }, c0: [.5, .5, .5], ion: { Cs: 'Cs^+', Cl: 'Cl^-' }, rr: ['Cs', 'Cl', '在 0.732 以上，配位数 8'] },
    { id: 'zns', g: 'cry', f: 'ZnS', t: '立方硫化锌', q: '每个 Zn²⁺ 周围最近的 S²⁻ 有几个？', o: ['4 个', '6 个', '8 个'], a: 0, w: 'Zn²⁺ 小，周围只排得下 4 个 S²⁻，围成正四面体。S²⁻ 按面心立方排，Zn²⁺ 填了一半的四面体空隙。', n: ['def-ionic-crystal-types', 'thm-radius-ratio'], go: { mode: 'near' }, c0: [.75, .25, .75], ion: { Zn: 'Zn^{2+}', S: 'S^{2-}' }, rr: ['Zn', 'S', '在 0.225 到 0.414 之间，配位数 4', '74/184 = 0.40'] },
    { id: 'caf2', g: 'cry', f: 'CaF_2', t: '氟化钙', q: 'F⁻ 是 Ca²⁺ 的两倍。每个 Ca²⁺ 周围有几个 F⁻？', o: ['4 个', '6 个', '8 个'], a: 2, w: 'Ca²⁺ 周围 8 个 F⁻，F⁻ 周围只有 4 个 Ca²⁺。两边的个数比是 2:1，配位数的比就倒过来。点一个 F⁻ 数数看。', n: ['def-ionic-crystal-types'], go: { mode: 'near' }, c0: [.5, .5, 0], ion: { Ca: 'Ca^{2+}', F: 'F^-' }, x: '课本只讲了三种 AB 型，这一种是 AB₂ 型里最常见的，放在这里对照。' },
    { id: 'diamond', g: 'cry', f: 'C', t: '金刚石', q: '一个晶胞里有几个碳原子？', o: ['4 个', '8 个', '18 个'], a: 1, w: '顶点合 1 个，面心合 3 个，体内还有 4 个，一共 8 个。每个碳和 4 个碳相连，键角 109.5°，整块晶体是一个大分子。', n: ['prop-molecular-atomic-crystal', 'prop-sp-types'], go: { mode: 'count' }, c0: [.75, .25, .75] },
    { id: 'graphite', g: 'cry', f: 'C', t: '石墨', q: '层和层之间靠什么连着？', o: ['共价键', '分子间力', '离子键'], a: 1, w: '两层相距 335 pm，比层内的 142 pm 长得多，中间没有化学键，所以一层一层容易滑开，铅笔能写字。', n: ['prop-mixed-crystal'], go: { mode: 'cell', gap: 1 }, c0: [1 / 3, 2 / 3, 0] },
    { id: 'c60', g: 'mol', f: 'C_{60}', t: '富勒烯', hy: '接近 sp²，被球面压弯了一点', sh: '截角二十面体，和足球一样，直径约 710 pm', q: '球面上有几个五边形？', o: ['10 个', '12 个', '20 个'], a: 1, w: '60 个碳各连三根键，一共 90 根。球面上顶点数减去棱数再加面数等于 2，所以有 32 个面。设五边形 x 个、六边形 y 个，x＋y = 32，5x＋6y = 180，解出 12 个五边形、20 个六边形。光有六边形，只能铺平成石墨烯，或者卷成一根筒，封不了口；笼子封口靠五边形，多大的碳笼都正好 12 个。', n: ['prop-carbon-allotropes', 'prop-sp-types'], go: { five: 1 }, arcs: [[11, 10, 13], [14, 11, 6]], lens: [[14, 12], [14, 41]] },
    { id: 'dryice', g: 'cry', f: 'CO_2', t: '干冰', q: '每个 CO₂ 分子周围有几个最近的分子？', o: ['4 个', '6 个', '12 个'], a: 2, w: '分子的中心占着顶点和面心，和面心立方一样，每个周围 12 个。分子间力没有方向，挤得越紧越好；冰有氢键管着方向，就只有 4 个。', n: ['prop-molecular-atomic-crystal', 'prop-hydrogen-bond-effects'], go: { mode: 'near' }, c0: [.5, .5, 1] },

    { id: 'ag', g: 'cx', f: '[Ag(NH_3)_2]^+', t: '银氨配离子', q: '银离子的配位数是几？', o: ['2', '6', '8'], a: 0, w: '配位数只数直接连在中心上的配位原子，这里是 2 个 N，氢不算。Ag⁺ 用 sp 杂化轨道接受它们，直线形。', n: ['def-coordination-number', 'mod-vb-complex'], go: { angle: 1 }, m: [['a', '']], key: 'ag', hy: 'sp 杂化', arc: { a: 'don' } },
    { id: 'zn', g: 'cx', f: '[Zn(NH_3)_4]^{2+}', t: '四面体', q: '把两个 NH₃ 换成 Cl⁻，能换出几种不同的配合物？', o: ['1 种', '2 种', '3 种'], a: 0, w: '四面体的四个顶点两两相邻，选哪两个都一样，转一转就重合。所以四面体没有顺反异构。', n: ['mod-vb-complex', 'prop-tetrahedral-splitting'], go: { mode: 'b', angle: 1 }, m: [['a', '四个 NH₃'], ['b', '换掉两个']], key: 'zn', hy: 'sp³ 杂化', arc: { a: 'don', b: 'Cl' } },
    { id: 'ni', g: 'cx', f: '[Ni(CN)_4]^{2-}', t: '平面正方形', q: '也是四个配体，[Ni(CN)₄]²⁻ 有几个未成对电子？', o: ['0 个', '2 个', '4 个'], a: 0, w: 'CN⁻ 把 Ni²⁺ 的 8 个 3d 电子挤进 4 个轨道，空出一个 3d 参加 dsp² 杂化，形状成了平面正方形。电子全配对，磁矩是零。', n: ['def-inner-outer', 'meth-magnetic-judge'], go: { angle: 1 }, m: [['a', '']], key: 'ni', hy: 'dsp² 杂化', arc: { a: 'don' } },
    { id: 'pt', g: 'cx', f: '[PtCl_2(NH_3)_2]', t: '平面四方的顺反', q: '它有几种几何异构体？', o: ['1 种', '2 种', '3 种'], a: 1, w: '两个 Cl 可以相邻，也可以相对，转多少遍都变不成对方。能分出两种，反过来说明它不是四面体。', n: ['mod-vb-complex', 'def-complex-naming'], go: { mode: 'cis', angle: 1 }, m: [['cis', '顺式'], ['trans', '反式']], key: 'pt', hy: 'dsp² 杂化', arc: { cis: 'Cl', trans: 'Cl' }, x: '顺式叫顺铂，是抗癌药；反式没有药效。' },
    { id: 'co4', g: 'cx', f: '[CoCl_2(NH_3)_4]^+', t: '八面体的顺反', q: '六个位置放 2 个 Cl、4 个 NH₃，有几种放法？', o: ['1 种', '2 种', '3 种'], a: 1, w: '两个 Cl 相邻（夹 90°）或相对（夹 180°），只有这两种。维尔纳手里的 CoCl₃·4NH₃ 正好一紫一绿，他就是靠这个数认定了八面体。', n: ['law-werner-cobalt', 'def-coordination-compound'], go: { mode: 'cis', angle: 1 }, m: [['cis', '顺式，紫'], ['trans', '反式，绿']], key: 'co4', hy: 'd²sp³ 杂化', arc: { cis: 'Cl', trans: 'Cl' } },
    { id: 'co3', g: 'cx', f: '[CoCl_3(NH_3)_3]', t: '面式和经式', q: '三个 Cl、三个 NH₃，有几种几何异构体？', o: ['2 种', '3 种', '4 种'], a: 0, w: '三个 Cl 两两相邻、占住八面体的一个面，叫面式；有两个相对、三个排在一个大圆上，叫经式。没有第三种。', n: ['law-werner-cobalt', 'def-coordination-number'], go: { mode: 'fac', angle: 1 }, m: [['fac', '面式'], ['mer', '经式']], key: 'co3', hy: 'd²sp³ 杂化', arc: { fac: 'Cl', mer: 'Cl' }, x: '课本只讲到两个氯相邻或相对，面经是同样的数法再往前走一步。' },
    { id: 'en3', g: 'cx', f: '[Co(en)_3]^{3+}', t: '旋光异构', q: '它和镜子里的自己，能不能转到完全重合？', o: ['能', '不能'], a: 1, w: '三条 en 像螺旋桨的三片叶子，一个左旋、一个右旋。叠在一起时六个 N 对得上，en 搭的位置对不上，所以是两种东西，叫旋光异构体。', n: ['def-chelate', 'def-coordination-number'], go: { mode: 'pair' }, m: [['one', '一个'], ['pair', '照镜子'], ['over', '叠起来']], key: 'en3', hy: 'd²sp³ 杂化', x: 'en 是乙二胺，一条占两个位置，配位数是 3×2 = 6。上面的氢没有画。' },
    { id: 'en2', g: 'cx', f: '[CoCl_2(en)_2]^+', t: '几何加旋光', q: '算上旋光异构，一共有几种异构体？', o: ['2 种', '3 种', '4 种'], a: 1, w: '反式 1 种，它有对称面，和镜像重合。顺式没有对称面，和镜像不重合，算 2 种。加起来 3 种。', n: ['def-coordination-number', 'def-complex-naming'], go: { mode: 'pair' }, m: [['trans', '反式'], ['cis', '顺式'], ['pair', '照镜子'], ['over', '叠起来']], key: 'en2', hy: 'd²sp³ 杂化', arc: { cis: 'Cl', trans: 'Cl' }, x: '镜子里照的、叠起来比的都是顺式。en 上的氢没有画。' },
    { id: 'doct', g: 'cx', t: '八面体场里的 d 轨道', q: '六个配体沿坐标轴靠过来，哪几个 d 轨道的能量比平均值高？', o: ['dxy、dxz、dyz', 'dz² 和 dx²−y²', '五个升得一样多'], a: 1, w: 'dz² 和 dx²−y² 的瓣正对着配体的负电荷，排斥大，比平均值高，叫 e_g。另外三个的瓣从配体之间穿过去，比平均值低，叫 t₂g。', n: ['prop-octahedral-splitting', 'mod-crystal-field'], pick: ['dz2', 'dx2y2', 'dxy', 'dxz', 'dyz'], at: 'dx2y2', lig: 'oct' },
    { id: 'dtet', g: 'cx', t: '四面体场里的 d 轨道', q: '换成四面体，还是 dz² 和 dx²−y² 能量高吗？', o: ['是', '反过来，dxy、dxz、dyz 高', '不分裂'], a: 1, w: '四个配体在立方体的顶点上，离 dxy 这一组的瓣 35.3°，离 dz² 这一组的 54.7°，所以次序反过来。谁也没正对着配体，分裂能只有八面体场的约 4/9。', n: ['prop-tetrahedral-splitting', 'mod-crystal-field'], pick: ['dxy', 'dxz', 'dyz', 'dz2', 'dx2y2'], at: 'dxy', lig: 'tet' }
  ];
  const BY = Object.create(null); M.forEach((m, i) => { m.i = i; BY[m.id] = m; });
  const ON = { px: 'p<sub>x</sub>', py: 'p<sub>y</sub>', pz: 'p<sub>z</sub>', dxy: 'd<sub>xy</sub>', dxz: 'd<sub>xz</sub>', dyz: 'd<sub>yz</sub>', dx2y2: 'd<sub>x²−y²</sub>', dz2: 'd<sub>z²</sub>' };
  window.ModelData = { GROUPS, M, BY, ON };
})();

/* ==================== 画法 ====================
   ModelDraw.scene(id, 状态) 搭出一组零件：balls 球、sticks 棍、lobes 瓣、lines 细线、pieces 切开的球、notes 红笔标注。
   ModelDraw.draw(g, W, H, 场景, 镜头) 每次把零件投到屏幕上，按远近排好，从远往近画；近的先垫一层纸色再画，自然挡住远的。
   球是事先画好的贴图（墨线轮廓、右下排线；夜里是粉笔，线在受光的左上），转动时只搬贴图，所以手机上也跟得上。 */
(function () {
  'use strict'; if (typeof App === 'undefined') return;
  const C = ModelCore, { add, sub, mul, dot, cross, unit, len, perp } = C, { path, pen, mix, clamp, lerp } = Glass, TAU = Math.PI * 2;
  const cssOf = new WeakMap(), css = (c, a) => { if (a != null && a < 1) return Glass.css(c, a); let v = cssOf.get(c); if (!v || v[1] !== c[0] || v[2] !== c[1] || v[3] !== c[2]) cssOf.set(c, v = [Glass.css(c), c[0], c[1], c[2]]); return v[0]; };
  // 元素的惯用色，压低了饱和度；金属一律灰白，只有铜是铜色。r 是球棍图里球的半径（pm）
  const EL = { H: [27, 'fdfdfc'], Be: [40, 'd4d5d3'], B: [40, 'e6c3b2'], C: [40, '6a6e74'], N: [40, '8ea9cf'], O: [40, 'd8857c'], F: [37, 'cfdcab'], S: [46, 'e6cf77'], P: [46, 'e0a872'], Cl: [48, '9cc48f'], Br: [50, 'b57b60'], I: [56, 'a08ab2'], Xe: [54, 'a3c6ca'], Cu: [46, 'd39c78'], LA: [1, 'fdfdfc'], LB: [1, 'c4c6c6'], LC: [1, '85898d'], Q: [30, 'dadbd9'], M: [48, 'd4d5d3'] };
  const elc = {}; for (const k in EL) elc[k] = Ink.hex('#' + EL[k][1]); const colOf = e => elc[e] || elc.M, rOf = e => (EL[e] || EL.M)[0];
  const dark = () => Ink.dark;

  /* ---------- 球的贴图 ---------- */
  let cache = new Map(), cdark = null;
  const labelInk = el => el === 'C' || el === 'LC' ? dark() ? Ink.C.ink : [253, 253, 252] : Ink.C.ink;
  function sprite(el, R, dpr, tx = '', lite) {
    if (cdark !== dark()) { cache.clear(); cdark = dark(); }
    const step = Math.max(3, Math.round(Math.log(R / 3) / .07)), q = 3 * Math.exp(step * .07), fam0 = el + '|' + tx + '@' + dpr + '|', key = fam0 + step; let s = cache.get(key); if (s) return s; if (lite) for (let i = 1; i < 5; i++) if ((s = cache.get(fam0 + (step + i)) || cache.get(fam0 + (step - i)))) return s;
    const r = Math.min(q, 130), pad = 3, S = Math.ceil((r + pad) * 2 * dpr), cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true }), c = colOf(el), D = dark(), K = Ink.C, o = S / 2 / dpr; g.setTransform(dpr, 0, 0, dpr, S / 2, S / 2);
    const disc = k => { g.beginPath(); g.arc(0, 0, r * k, 0, TAU); }; const thin = clamp(r / 22, .45, 1.15);
    if (!D) {
      disc(1); g.fillStyle = css(c); g.fill();
      if (r > 5) { g.save(); disc(1); g.clip(); g.fillStyle = css(mix(c, [253, 253, 252], .62)); g.beginPath(); g.ellipse(-r * .3, -r * .34, r * .42, r * .3, -.75, 0, TAU); g.fill(); g.restore(); }
      const n = r < 6 ? 0 : r < 10 ? 2 : r < 16 ? 3 : r < 30 ? 5 : 7; g.fillStyle = css(K.ink);
      for (let k = 0; k < n; k++) { const rr = r * (.88 - k * (.42 / n)), sp = 1.12 - k * (.62 / n), a = .78; pen(g, path().E(r * .02 * k, r * .02 * k, rr, rr, a - sp, a + sp), { w: (1.5 - k * .13) * thin, tip: [r * .3, r * .3], press: [.5, 1.1, .6], seed: k + 3, wob: .12 }); }
      pen(g, path().E(0, 0, r, r, -2.5, TAU - 2.5), { w: 1.9 * clamp(r / 16, .55, 1.1), press: [.75, .8, 1.15, 1.45, 1, .75], tip: [0, 0], seed: 2, wob: Math.min(.25, r * .012) });
    } else {
      disc(1); g.fillStyle = css(K.paper); g.fill(); const tone = mix(K.paper, mix(c, [255, 255, 255], el === 'C' ? 0 : .08), el === 'H' ? .42 : el === 'LA' ? .26 : el === 'C' ? .4 : .66); g.fillStyle = css(tone); disc(1); g.fill();
      const n = r < 6 ? 0 : r < 10 ? 2 : r < 16 ? 3 : r < 30 ? 4 : 6; g.fillStyle = css(mix(tone, K.ink, .8));
      for (let k = 0; k < n; k++) { const rr = r * (.84 - k * (.46 / n)), sp = .98 - k * (.5 / n), a = -2.36; pen(g, path().E(0, 0, rr, rr, a - sp, a + sp), { chalk: true, w: 1.5 * thin, tip: [r * .3, r * .3], press: [.5, 1.1, .6], seed: k + 3, wob: .12 }); }
      g.fillStyle = css(K.ink); pen(g, path().E(0, 0, r, r, .6, TAU + .6), { chalk: true, w: 1.9 * clamp(r / 16, .6, 1.1), press: [.7, .9, 1.3, 1.2, .8], tip: [0, 0], seed: 2, wob: .1 });
    }
    if (tx[0] === '#') text(g, tx.slice(1), 0, .5, clamp(r * 1.1, 15, 22), K.red, D ? K.paper : [253, 253, 252], 700); else if (tx) text(g, tx, 0, .5, clamp(r * .82, 13, 24), labelInk(el), null, 700);
    s = { cv, o, r }; cache.set(key, s); if (cache.size > 260) cache.delete(cache.keys().next().value); return s;
  }

  /* ---------- 线：两头略细、中间微弯的一笔，每根的弯法固定，转动时不抖 ---------- */
  const H = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function line(g, x0, y0, x1, y1, w, seed = 1) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); if (l < .4) return; const nx = -dy / l, ny = dx / l, b = (H(seed) - .5) * Math.min(1.5, l * .02), a = w * .42, m = w * (.5 + .1 * H(seed + 3)), cx = (x0 + x1) / 2 + nx * b * 2, cy = (y0 + y1) / 2 + ny * b * 2;
    g.beginPath(); g.moveTo(x0 + nx * a, y0 + ny * a); g.quadraticCurveTo(cx + nx * m, cy + ny * m, x1 + nx * a, y1 + ny * a); g.lineTo(x1 - nx * a, y1 - ny * a); g.quadraticCurveTo(cx - nx * m, cy - ny * m, x0 - nx * a, y0 - ny * a); g.closePath(); g.fill();
  }

  /* ---------- 瓣：绕着轴铺一张网，朝前的格子合成一块底，圈线按明暗分粗细，轮廓另描 ---------- */
  function lobe(o, dir, L, f, x = {}) {
    dir = unit(dir); const n = x.n || 11, m = x.m || 26, u = perp(dir), v = cross(dir, u), P = [], full = x.full, amax = [];
    const dv = (a, b) => add(mul(dir, Math.cos(a)), mul(add(mul(u, Math.cos(b)), mul(v, Math.sin(b))), Math.sin(a)));
    for (let j = 0; j < m; j++) { const b = j / m * TAU; let a = x.amax || 0; if (!a) { if (full) a = Math.PI; else { let lo = 0; while (lo < 1.55 && f(dv(lo + .02, b), lo + .02) > 0) lo += .02; if (lo >= 1.55) { amax.push(Math.PI / 2); continue; } let hi = lo + .02; for (let k = 0; k < 14; k++) { const c = (lo + hi) / 2; f(dv(c, b), c) > 0 ? lo = c : hi = c; } a = lo; } } amax.push(a); }
    const amin = Math.min(...amax); for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) { const t = i / n, a = t * lerp(amin, amax[j], t * t * t), d = dv(a, j / m * TAU); P.push(add(o, mul(d, i === n && !full ? 0 : L * Math.max(0, f(d, a))))); }
    return mesh(P, n, m, 0, m, Object.assign({ dir, c: add(o, mul(dir, L * .5)), tip: add(o, mul(dir, L * f(dir, 0) * .66)) }, x));
  }
  // 环（dz² 腰上那一圈）：切成 12 段，每段自己排远近
  function belt(L, f, t0, t1, x = {}) {
    const n = 8, m = 36, P = []; for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) { const t = lerp(t0, t1, i / n), b = j / m * TAU, d = [Math.sin(t) * Math.cos(b), Math.sin(t) * Math.sin(b), Math.cos(t)]; P.push(mul(d, i === 0 || i === n ? 0 : L * Math.max(0, f(d, t)))); }
    const N = []; for (let k = 0; k < 12; k++) { const b = (k + .5) / 12 * TAU, d = [Math.cos(b), Math.sin(b), 0]; N.push(mesh(P, n, m, k * 3, k * 3 + 3, Object.assign({ dir: d, c: mul(d, L * .5), tip: k === 1 ? mul(d, L * .33) : null }, x))); } return N;
  }
  function mesh(P, n, m, j0, j1, x) {
    const N = []; for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) { const a = P[Math.max(0, i - 1) * m + j], b = P[Math.min(n, i + 1) * m + j], c = P[i * m + (j + m - 1) % m], d = P[i * m + (j + 1) % m]; let v = cross(sub(b, a), sub(d, c)); const l = len(v); if (l < 1e-6) v = i ? unit(P[i * m + j].every(q => !q) ? x.dir : P[i * m + j]) : x.dir; else v = mul(v, 1 / l); N.push(v); }
    return Object.assign({ P, N, n, m, j0, j1, w: 1 }, x);
  }
  const HATCH = [[.16, .62, .65], [-.22, .16, 1.05], [-2, -.22, 1.6]], LITE = [[-.35, .16, 1.05], [-2, -.35, 1.6]];   // 转动时不画最淡的那一档，停下再补
  let QX = new Float32Array(4096), QY = new Float32Array(4096), QS = new Float32Array(4096), QF = new Uint8Array(4096);
  function paintLobe(g, S, l, cam) {
    const { P, N, n, m, j0, j1 } = l, D = dark(), K = Ink.C, M = cam.m, lx = -.5 * M[0][0] + .62 * M[1][0] + .6 * M[2][0], ly = -.5 * M[0][1] + .62 * M[1][1] + .6 * M[2][1], lz = -.5 * M[0][2] + .62 * M[1][2] + .6 * M[2][2], w = j1 - j0, all = w === m, cols = all ? m : w + 1;
    for (let i = 0; i <= n; i++) for (let q = 0; q < cols; q++) { const k = i * m + (j0 + q) % m, p = S.at(P[k]), t = i * cols + q; QX[t] = p[0]; QY[t] = p[1]; const v = N[k]; QS[t] = (v[0] * lx + v[1] * ly + v[2] * lz) * (D ? -1 : 1); }
    const nx = q => all ? (q + 1) % m : q + 1; let any = 0;
    g.beginPath(); for (let i = 0; i < n; i++) for (let q = 0; q < w; q++) { const a = i * cols + q, b = a + cols, c = b - q + nx(q), d = a - q + nx(q), s = (QX[b] - QX[a]) * (QY[c] - QY[a]) - (QX[c] - QX[a]) * (QY[b] - QY[a]) + (QX[c] - QX[a]) * (QY[d] - QY[a]) - (QX[d] - QX[a]) * (QY[c] - QY[a]); const f = QF[i * w + q] = s < 0 ? 1 : 0; if (f) any = 1; }
    if (!any) return; for (let i = 0; i < n; i++) for (let q = 0; q < w; q++) if (QF[i * w + q]) { let e = q; while (e < w && QF[i * w + e]) e++; const a = i * cols, b = a + cols; g.moveTo(QX[a + q], QY[a + q]); for (let k = q; k < e; k++) g.lineTo(QX[a + nx(k)], QY[a + nx(k)]); for (let k = e - 1; k >= q; k--) g.lineTo(QX[b + nx(k)], QY[b + nx(k)]); g.lineTo(QX[b + q], QY[b + q]); g.closePath(); q = e; }
    const base = l.neg ? mix(K.paper, K.ink, D ? .3 : .13) : D ? mix(K.paper, K.ink, .06) : K.paper; g.fillStyle = css(base); g.fill();
    const F = (i, q) => i < 0 || i >= n ? 0 : QF[i * w + q], th = S.th; g.strokeStyle = css(K.ink); g.lineCap = 'round';
    // 圈线：受光处留白，背光处加粗
    for (const [lo, hi, lw] of S.lite ? LITE : HATCH) { let c = 0, end = -1; g.beginPath(); for (let i = l.e2 ? Math.round(n * .5) : l.st || 1; i < n; i += l.st || 1) for (let q = 0; q < w; q++) { if (!(F(i - 1, q) | F(i, q))) continue; if (l.neg && (q + j0) % 2) continue; const a = i * cols + q, b = i * cols + nx(q), s = (QS[a] + QS[b]) / 2; if (s < lo || s >= hi) continue; if (end !== a) g.moveTo(QX[a], QY[a]); g.lineTo(QX[b], QY[b]); end = b; c = 1; } if (c) { g.lineWidth = lw * th; g.stroke(); } }
    const nb = new Map(), id = (i, q) => i === 0 ? 0 : i === n ? n * cols : i * cols + q, tie = (a, b) => { if (a === b) return; (nb.get(a) || nb.set(a, []).get(a)).push(b); (nb.get(b) || nb.set(b, []).get(b)).push(a); };
    for (let i = 1; i < n; i++) for (let q = 0; q < w; q++) if (F(i, q) !== F(i - 1, q)) tie(id(i, q), id(i, nx(q)));
    for (let q = 0; q < w; q++) for (let i = 0; i < n; i++) if ((all || q < w - 1) && F(i, q) !== F(i, nx(q))) tie(id(i, nx(q)), id(i + 1, nx(q)));
    g.lineJoin = 'round'; g.beginPath(); for (const odd of [1, 0]) for (const v0 of nb.keys()) while (nb.get(v0).length && (!odd || nb.get(v0).length % 2)) {   // 棱一条接一条串起来，过中点画弧
      const c = [v0]; for (let v = v0; nb.get(v).length;) { const u = nb.get(v).pop(), k = nb.get(u); k.splice(k.indexOf(v), 1); c.push(u); v = u; }
      const k = c.length, X = i => QX[c[i]], Yq = i => QY[c[i]], loop = k > 3 && c[0] === c[k - 1]; if (loop) { g.moveTo((X(0) + X(1)) / 2, (Yq(0) + Yq(1)) / 2); for (let i = 1; i < k; i++) { const j = i === k - 1 ? 1 : i + 1; g.quadraticCurveTo(X(i), Yq(i), (X(i) + X(j)) / 2, (Yq(i) + Yq(j)) / 2); } }
      else { g.moveTo(X(0), Yq(0)); for (let i = 1; i < k - 1; i++) g.quadraticCurveTo(X(i), Yq(i), (X(i) + X(i + 1)) / 2, (Yq(i) + Yq(i + 1)) / 2); g.lineTo(X(k - 1), Yq(k - 1)); } }
    g.lineWidth = 1.9 * th; g.stroke();
    if (l.e2) { const p = S.at(l.c), r = 2.5 * th, a = S.at(add(l.c, mul(perp(l.dir), 9 / 1))), dx = a[0] - p[0], dy = a[1] - p[1]; for (const s of [1, -1]) { g.fillStyle = css(K.paper); g.beginPath(); g.arc(p[0] + dx * s, p[1] + dy * s, r + 1.6, 0, TAU); g.fill(); g.fillStyle = css(K.ink); g.beginPath(); g.arc(p[0] + dx * s, p[1] + dy * s, r, 0, TAU); g.fill(); } }
    if (l.tip && l.sign && S.big) { const p = S.at(l.tip), a = l.sg || 7; for (const [c, w] of [[base, 7], [K.ink, 2]]) { g.strokeStyle = css(c); g.lineWidth = w; g.beginPath(); g.moveTo(p[0] - a, p[1]); g.lineTo(p[0] + a, p[1]); if (!l.neg) { g.moveTo(p[0], p[1] - a); g.lineTo(p[0], p[1] + a); } g.stroke(); } }
  }
  let fam; const FAM = () => fam || (fam = getComputedStyle(document.documentElement).getPropertyValue('--kai'));
  function text(g, s, x, y, size, col, halo, w = 400, align = 'center') { g.font = `${w} ${size}px ${FAM()}`; g.textAlign = align; g.textBaseline = 'middle'; if (halo) { g.lineJoin = 'round'; g.strokeStyle = css(halo); g.lineWidth = 5; g.strokeText(s, x, y); } g.fillStyle = css(col); g.fillText(s, x, y); }

  /* ---------- 切开的球：球和几个半空间的交。凸的，轮廓就是投影点的凸包 ---------- */
  function hull2(P) { P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = []; for (let k = 0; k < 2; k++) { const s = h.length; for (const p of k ? P.slice().reverse() : P) { while (h.length >= s + 2 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); } return h; }
  function paintPiece(g, S, p, cam, x, y, r) {
    const K = Ink.C, D = dark(), pl = p.cut.map(n => S.rot(n)), pts = [], faces = [];
    const inside = (d, skip) => pl.every((n, k) => k === skip || dot(n, d) > -1e-6);
    if (!pl.length) { S.stamp(p.el, x, y, r); return; }
    pl.forEach((n, k) => { const u = perp(n), v = cross(n, u), arc = [], N = S.lite ? 24 : 48; for (let i = 0; i < N; i++) { const a = i / N * TAU, d = add(mul(u, Math.cos(a)), mul(v, Math.sin(a))); arc.push(inside(d, k) ? d : null); } let s = arc.findIndex((d, i) => d && !arc[(i + N - 1) % N]); const poly = []; if (s < 0) s = 0; else poly.push([x, y]); for (let i = 0; i < N; i++) { const d = arc[(s + i) % N]; if (!d) break; const q = [x + d[0] * r, y - d[1] * r]; poly.push(q); pts.push(q); } if (n[2] < -.02) faces.push(poly); });
    for (let i = 0, N = S.lite ? 32 : 48; i < N; i++) { const a = i / N * TAU, d = [Math.cos(a), Math.sin(a), 0]; if (inside(d, -1)) pts.push([x + d[0] * r, y - d[1] * r]); } pts.push([x, y]);
    const h = hull2(pts); const add1 = q => { q.forEach((a, i) => i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1])); g.closePath(); }, tr = q => { g.beginPath(); add1(q); };
    g.lineJoin = 'round'; tr(h); g.lineWidth = 3; g.strokeStyle = css(K.paper); g.stroke(); if (!S.lite) { g.fillStyle = css(K.paper); g.fill(); } g.fillStyle = S.fillOf(g, p.el, x, y, r); g.fill();
    const c = colOf(p.el), cf = D ? mix(K.paper, c, .34) : mix(c, [253, 253, 252], .55); g.beginPath(); faces.forEach(add1); g.fillStyle = css(cf); g.fill(); g.strokeStyle = css(K.ink); g.lineWidth = 1.1 * S.th; g.stroke(); tr(h); g.lineWidth = 1.7 * S.th; g.strokeStyle = css(K.ink); g.stroke();
  }

  // 夜里整张画磨一层颗粒：只减淡、不挖穿，字还认得清
  const holes = {}; function grain(g, W, Hh, dpr) {
    const k = Math.max(1, Math.round(dpr)); let c = holes[k]; if (!c) { const s = Glass.toothMask(k), n = s.width; c = holes[k] = document.createElement('canvas'); c.width = c.height = n; const q = c.getContext('2d'), im = s.getContext('2d').getImageData(0, 0, n, n); for (let i = 3; i < im.data.length; i += 4) im.data[i] = (255 - im.data[i]) * .62; q.putImageData(im, 0, 0); }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(0, 0, Math.ceil(W * dpr) + 2, Math.ceil(Hh * dpr) + 2); g.restore();
  }

  /* ---------- 投影和排序 ---------- */
  const mm = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const rx = a => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], ry = a => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
  const BASE = [[0, 1, 0], [0, 0, 1], [1, 0, 0]], home = (yaw = -26, pitch = 16) => mm(rx(pitch * C.RAD), mm(ry(yaw * C.RAD), BASE));
  // 正交化：转久了舍入误差会把矩阵拉歪
  const ortho = m => { const a = unit(m[0]), b = unit(sub(m[1], mul(a, dot(a, m[1])))); return [a, b, cross(a, b)]; };

  function draw(g, W, Hh, sc, cam, o = {}) {
    const K = Ink.C, D = dark(), m = cam.m, R = sc.R, wide = sc.pair ? .27 : .47, k = Math.min(W * (sc.pair ? wide : .47), (Hh - (o.thumb ? 2 : 12)) * .47) / R * (cam.z || 1), Q = R * 5.5, t = o.t || 0, ctr = sc.c || [0, 0, 0];
    const cx = W / 2, cy = Hh / 2 - t * Hh * .1, kk = k * lerp(1, .74, t), dpr = o.dpr || Math.min(3, devicePixelRatio || 1);
    const rot = v => [dot(m[0], v), dot(m[1], v), dot(m[2], v)], gr = i => i ? sc.pair * W * (cam.pz || 1) : sc.pair ? -sc.pair * W : 0;
    const view = (p, G) => { const v = rot(sub(p, ctr)); if (G) v[0] = -v[0]; return v; };
    const S = { m, big: !o.thumb, lite: o.lite, th: o.thumb ? .62 : D ? 1.12 : 1, rot, at(p, G) { const v = view(p, G), s = Q / (Q - v[2]) * kk; return [cx + v[0] * s + gr(G), cy - v[1] * s, v[2], s]; }, fillOf(g, el, x, y, r) { const s = sprite(el, r, dpr, '', o.lite), f = s.o * 2 * r / s.r / s.cv.width, c = s.pat || (s.pat = g.createPattern(s.cv, 'no-repeat')); c.setTransform(new DOMMatrix([f, 0, 0, f, x - s.o * r / s.r, y - s.o * r / s.r])); return c; }, stamp(el, x, y, r, tx) { const s = sprite(el, r, dpr, tx, o.lite), f = r / s.r; g.drawImage(s.cv, x - s.o * f, y - s.o * f, s.o * 2 * f, s.o * 2 * f); } };
    const shade = []; for (let i = 0; i <= 8; i++) shade.push(css(mix(K.ink, K.paper, (sc.fade == null ? .42 : sc.fade) * (1 - i / 8)))); const tone = z => shade[clamp(Math.round((z / R + 1) * 4), 0, 8)];
    const I = [], th = S.th, dk = sc.dir ? (d, w) => (d[0] * m[2][0] + d[1] * m[2][1] + d[2] * m[2][2]) * w : null, tiny = sc.rs * kk < 1.6;
    // 棍：从球面上起头，切成几段分别排远近
    for (const s of sc.sticks || []) {
      const A = sc.balls[s.a], B = sc.balls[s.b], G = A.g || 0, a = A.p, b = B.p, d = sub(b, a), L = len(d), u = mul(d, 1 / L), rs = (s.r || sc.rs) * (s.n === 2 ? .62 : s.n === 3 ? .5 : 1), q = s.n > 1 ? unit(s.side ? cross(u, cross(s.side, u)) : perp(u)) : null, offs = s.n === 2 ? [-1, 1] : s.n === 3 ? [-1, 0, 1] : [0];
      const n = Math.max(1, Math.min(6, Math.ceil(L / (sc.seg || 52))));
      offs.forEach((f, oi) => {
        const off = q ? mul(q, f * (s.r || sc.rs) * (s.n === 3 ? 1.75 : 1.35)) : [0, 0, 0], sf = Math.abs(f) * (s.r || sc.rs) * 1.5, ra = Math.sqrt(Math.max(1, (A.r * .985) ** 2 - rs * rs - sf * sf)), rb = Math.sqrt(Math.max(1, (B.r * .985) ** 2 - rs * rs - sf * sf)), P = add(add(a, off), mul(u, ra)), E = add(add(b, off), mul(u, -rb)); if (L < ra + rb) return;
        let p0 = S.at(P, G); for (let i = 1; i <= n; i++) { const p1 = S.at(add(P, mul(sub(E, P), i / n)), G), x = p0; I.push({ k: (x[2] + p1[2]) / 2, t: 1, x, y: p1, w: rs * (x[3] + p1[3]) / 2, i, n, s, id: s.a * 7 + s.b * 3 + oi }); p0 = p1; }
      });
    }
    (sc.balls || []).forEach((b, i) => { if (b.hide) return; const p = S.at(b.p, b.g); I.push({ k: dk ? dk(b.d || [0, 0, 0], b.w || 1.05) : p[2], t: 0, p, b, r: b.r * p[3], i }); });
    for (const l of sc.lines || []) { const n = l.n || 6; let p0 = S.at(l.a, l.g); for (let i = 1; i <= n; i++) { const q = add(l.a, mul(sub(l.b, l.a), i / n)), p1 = S.at(q, l.g); if (!l.dash || i % 2) I.push({ k: dk ? dk(l.d || unit(add(l.a, mul(sub(l.b, l.a), (i - .5) / n))), l.dw || 1) : (p0[2] + p1[2]) / 2 - (l.low || 0), t: 2, x: p0, y: p1, w: (l.w || 1.1) * th, id: i + (l.id || 0), l }); p0 = p1; } }
    for (const l of sc.lobes || []) I.push({ k: dk ? dk(l.dir, l.w) : S.at(l.c, 0)[2], t: 3, l });
    const slots = []; let sx = 0, rf = kk; if (t && sc.pieces) { sc.pieces.forEach(p => { slots[p.slot] = sc.pr * p.k; }); const tot = slots.reduce((a, r) => a + r * 2.24, 0); rf = Math.min(kk * 1.05, (W - 16) / tot); sx = -tot / 2; slots.forEach((r, i) => { const c = sx + r * 1.12; sx += r * 2.24; slots[i] = c * rf; }); }
    (sc.pieces || []).forEach(p => { const v = S.at(p.p), T = t ? [W / 2 + slots[p.slot], Hh - sc.pr * rf * 1.12] : v, r = lerp(sc.pr * p.k * v[3], sc.pr * p.k * rf, t); I.push({ k: v[2] + (t ? dot(m[2], p.mid) * p.k * sc.pr * .5 + p.slot * t : dot(m[2], p.mid) * p.k * sc.pr * .4), t: 4, p, x: lerp(v[0], T[0], t), y: lerp(v[1], T[1], t), r }); });
    I.sort((a, b) => a.k - b.k || a.t - b.t);
    if (sc.tint) for (const f of sc.tint) { g.beginPath(); f.forEach((p, i) => { const q = S.at(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); g.fillStyle = css(K.ink, D ? .05 : .035); g.fill(); }
    const hits = [];
    for (const e of I) {
      if (e.t === 1) {                                                       // 一段棍
        const { x, y, w, s } = e, dx = y[0] - x[0], dy = y[1] - x[1], l = Math.hypot(dx, dy); if (l < .3) continue; let nx = -dy / l, ny = dx / l; if (nx + ny < 0) { nx = -nx; ny = -ny; } const ex = dx / l * .5, ey = dy / l * .5, col = s.red ? css(K.red) : tone(e.k);
        if (tiny || s.wire) { g.fillStyle = css(K.paper); line(g, x[0], x[1], y[0], y[1], Math.max(1.2, w * 1.6) + 2.4, 1); g.fillStyle = col; line(g, x[0] - ex, x[1] - ey, y[0] + ex, y[1] + ey, Math.max(1.1, w * 1.5), e.id); continue; }
        g.strokeStyle = css(K.paper); g.lineWidth = w * 2 + 5; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x[0], x[1]); g.lineTo(y[0], y[1]); g.stroke();
        g.fillStyle = css(s.co && !D ? mix(K.paper, K.ink, .05) : K.paper); g.beginPath(); g.moveTo(x[0] - ex + nx * w, x[1] - ey + ny * w); g.lineTo(y[0] + ex + nx * w, y[1] + ey + ny * w); g.lineTo(y[0] + ex - nx * w, y[1] + ey - ny * w); g.lineTo(x[0] - ex - nx * w, x[1] - ey - ny * w); g.closePath(); g.fill(); g.fillStyle = col;
        const big = D ? -1 : 1; line(g, x[0] - ex + nx * w * big, x[1] - ey + ny * w * big, y[0] + ex + nx * w * big, y[1] + ey + ny * w * big, 1.75 * th, e.id + e.i); line(g, x[0] - ex - nx * w * big, x[1] - ey - ny * w * big, y[0] + ex - nx * w * big, y[1] + ey - ny * w * big, 1.15 * th, e.id + e.i + 9);
        if (w > 4 && !o.lite) line(g, x[0] - ex + nx * w * .5 * big, x[1] - ey + ny * w * .5 * big, y[0] + ex + nx * w * .5 * big, y[1] + ey + ny * w * .5 * big, .8 * th, e.id + 4);
        if (e.i === 1 && y[2] > x[2] || e.i === e.n && y[2] < x[2]) { const q = e.i === 1 && y[2] > x[2] ? x : y, sg = q === x ? 1 : -1, c = clamp(Math.abs(y[2] - x[2]) * q[3] / (l + 1e-3), 0, 3), f = Math.min(1, c / Math.hypot(1, c)); g.beginPath(); g.ellipse(q[0], q[1], w * f, w, Math.atan2(dy, dx), sg > 0 ? Math.PI / 2 : -Math.PI / 2, sg > 0 ? Math.PI * 1.5 : Math.PI / 2); g.fillStyle = css(K.paper); g.fill(); g.strokeStyle = col; g.lineWidth = 1.2 * th; g.stroke(); }
      } else if (e.t === 0) {                                                // 一个球
        const { p, b, r } = e; g.fillStyle = css(K.paper); g.beginPath(); g.arc(p[0], p[1], r + (o.thumb ? 1 : 2), 0, TAU); g.fill(); const f = b.ghost ? .5 : 1 - .3 * clamp(.5 - p[2] / R / 2, 0, 1) * (sc.fade == null ? 1 : sc.fade * 2); if (f < 1) g.globalAlpha = f; S.stamp(b.el, p[0], p[1], r, !S.big ? '' : b.num ? '#' + b.num : b.tx != null && r >= 9.5 ? b.tx : ''); g.globalAlpha = 1; hits.push([p[0], p[1], r, b]);
      } else if (e.t === 2) { const { x, y, l } = e; g.fillStyle = css(K.paper); if (!l.bare) line(g, x[0], x[1], y[0], y[1], e.w + 3, 1); g.fillStyle = l.red ? css(K.red) : tone(e.x[2]); line(g, x[0], x[1], y[0], y[1], e.w, e.id); }
      else if (e.t === 3) paintLobe(g, S, e.l, cam);
      else { if (sc.hot && sc.hot !== e.p.cls) g.globalAlpha = .28; paintPiece(g, S, e.p, cam, e.x, e.y, e.r); g.globalAlpha = 1; if (S.big && sc.hot === e.p.cls && t < .5) text(g, e.p.frac, e.x, e.y, 15, K.red, K.paper, 700); }
    }
    if (sc.dots) { const n = sc.dots.length, a = css(K.ink, D ? .85 : .8), b = css(K.ink, D ? .45 : .4), z = D ? 1.7 : 1.45; for (const f of [0, 1]) { g.fillStyle = f ? a : b; for (let i = 0; i < n; i++) { const p = S.at(sc.dots[i]); if ((!sc.slab || Math.abs(p[2]) < sc.slab) && (p[2] > 0) === !!f) g.fillRect(p[0] - z / 2, p[1] - z / 2, z, z); } } }
    if (sc.disc) { g.strokeStyle = css(K.red); g.lineWidth = 1.8; g.beginPath(); g.arc(cx, cy, sc.disc * kk, 0, TAU); g.stroke(); }
    if (D && !o.coarse) grain(g, W, Hh, dpr); if (!o.thumb) notes(g, S, sc, W, Hh); if (sc.pair && !o.thumb) { g.fillStyle = css(K.ink2); for (let y = 16; y < Hh - 16; y += 12) line(g, W / 2, y, W / 2, y + 7, 1.2, y); text(g, '镜子', W / 2, Hh - 8, 13, K.ink2, K.paper); }
    return hits;
  }

  /* ---------- 红笔标注：角、箭头、长度、名字。画在最上面 ---------- */
  function notes(g, S, sc, W, Hh) {
    const K = Ink.C, red = css(K.red), used = [], place = (x, y, w) => { x = clamp(x, w / 2 + 4, W - w / 2 - 4); y = clamp(y, 12, Hh - 12); for (let k = 0; k < 6; k++) { const h = used.find(u => Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < 19); if (!h) break; y = h[1] + (y >= h[1] ? 20 : -20); } used.push([x, y, w]); return [x, y]; };
    const flank = (u, left) => { let v = cross(S.m[2], u); if (len(v) < .05) return perp(u); v = unit(v); const x = dot(S.m[0], v), y = dot(S.m[1], v); return mul(v, (Math.abs(x) > .75 ? (x > 0) !== !!left : y > 0) ? 1 : -1); };   // 平角没有自己的平面，弧朝屏幕的一侧鼓出去，怎么转都看得见
    for (const n of sc.notes || []) {
      if (n.k === 'arc') {
        const u = unit(n.a), w0 = sub(unit(n.b), mul(u, dot(u, unit(n.b)))), tot = Math.acos(clamp(dot(u, unit(n.b)), -1, 1)), v = len(w0) < 1e-3 ? flank(u, n.left) : unit(w0), P = []; for (let i = 0; i <= 26; i++) { const t = tot * i / 26; P.push(S.at(add(n.o, mul(add(mul(u, Math.cos(t)), mul(v, Math.sin(t))), n.r)), n.g)); }
        g.fillStyle = red; g.strokeStyle = red; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 2.4; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
        if (n.arms) for (const d of [n.a, n.b]) { const p = S.at(n.o, n.g), q = S.at(add(n.o, mul(unit(d), n.r * 1.05)), n.g); line(g, p[0], p[1], q[0], q[1], 1.6, 3); }
        const q = S.at(add(n.o, mul(add(mul(u, Math.cos(tot / 2)), mul(v, Math.sin(tot / 2))), n.r)), n.g), o = S.at(n.o, n.g); let dx = q[0] - o[0], dy = q[1] - o[1]; const l = Math.hypot(dx, dy); if (l < 6) { dx = 0; dy = -1; } else { dx /= l; dy /= l; } const [x, y] = place(q[0] + dx * 24, q[1] + dy * 15, n.t.length * 9 + 6); text(g, n.t, x, y, 18, K.red, K.paper, 700);
      } else if (n.k === 'arrow') {                                          // 极性：尾巴带一横，那头是正
        const a = S.at(n.a), b = S.at(n.b), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 8) { g.fillStyle = red; g.beginPath(); g.arc(b[0], b[1], 3, 0, TAU); g.fill(); continue; } const ux = dx / l, uy = dy / l, s = n.side ? n.side * 11 * (uy - ux * .3 > 0 ? 1 : -1) : 0, ox = -uy * s, oy = ux * s, w = n.w || 2, hd = 5 + w * 2.4, X = b[0] + ox, Y = b[1] + oy;
        for (const [c, ex] of [[css(K.paper), 4], [red, 0]]) { g.fillStyle = c; line(g, a[0] + ox, a[1] + oy, X - ux * hd * .5, Y - uy * hd * .5, w + ex, 5); line(g, a[0] + ox + ux * 5 - uy * 5, a[1] + oy + uy * 5 + ux * 5, a[0] + ox + ux * 5 + uy * 5, a[1] + oy + uy * 5 - ux * 5, w * .8 + ex, 6); if (!ex) { g.beginPath(); g.moveTo(X, Y); g.lineTo(X - ux * hd - uy * hd * .5, Y - uy * hd + ux * hd * .5); g.lineTo(X - ux * hd * .7, Y - uy * hd * .7); g.lineTo(X - ux * hd + uy * hd * .5, Y - uy * hd - ux * hd * .5); g.closePath(); g.fill(); } }
        if (n.t) { const [x, y] = place(X + ux * 20, Y + uy * 16, 74); text(g, n.t, x, y, 16, K.red, K.paper, 700); }
      } else if (n.k === 'len') { const a = S.at(n.a), b = S.at(n.b), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, [x, y] = place((a[0] + b[0]) / 2 + dy / l * 38, (a[1] + b[1]) / 2 - dx / l * 20, 62); if (n.bar) for (const [c, w] of [[css(K.paper), 6], [red, 2.4]]) { g.fillStyle = c; line(g, a[0], a[1], b[0], b[1], w, 3); } text(g, n.t, x, y, 16, K.red, K.paper, 700); }
      else if (n.k === 'name') { const p = S.at(n.p, n.g), o = S.at(n.from || sc.c || [0, 0, 0], n.g); let dx = p[0] - o[0], dy = p[1] - o[1]; const l = Math.hypot(dx, dy); if (l < 5) { dx = .8; dy = -.6; } else { dx /= l; dy /= l; } const f = p[3] * (n.r || 0), tw = (g.font = `700 ${n.s || 17}px ${FAM()}`, g.measureText(n.t).width), tx = dx >= 0 ? clamp(p[0] + dx * (f + 26) + 6, 4, W - 4 - tw) : clamp(p[0] + dx * (f + 26) - 6, 4 + tw, W - 4), ty = clamp(p[1] + dy * (f + 20), 12, Hh - 12); if (n.lead !== 0) { g.fillStyle = css(K.ink); line(g, p[0] + dx * f * .55, p[1] + dy * f * .55, tx - (dx >= 0 ? 7 : -7), ty, 1, 4); g.beginPath(); g.arc(p[0] + dx * f * .55, p[1] + dy * f * .55, 2, 0, TAU); g.fill(); } text(g, n.t, tx, ty, n.s || 17, n.red ? K.red : K.ink, K.paper, 700, dx >= 0 ? 'left' : 'right'); }
      else if (n.k === 'axis') { const p = S.at(n.p); text(g, n.t, p[0], p[1], 16, K.ink, K.paper, 400); }
    }
  }
  window.ModelDraw = { draw, lobe, belt, home, mm, rx, ry, ortho, rOf, colOf, text, line, clear() { cache.clear(); fam = 0; } };
})();

/* ==================== 搭场景 ==================== 
   scene(id, s)：s.on 开着的开关 {lone, angle, dip, len, pi, nodes, one, p, cloud, book, gap}，s.mode 模式，s.pick 选中的轨道，s.at 以哪个原子为中心（分数坐标），s.hot 数原子时点着的那一类 */
(function () {
  'use strict'; if (typeof App === 'undefined') return;
  const C = ModelCore, Dr = ModelDraw, { add, sub, mul, dot, cross, unit, len, sph, RAD } = C, { BY } = ModelData, TAU = Math.PI * 2;
  const deg = x => { const r = Math.round(x * 10) / 10; return (Math.abs(r - Math.round(r)) < .05 ? Math.round(r) : r.toFixed(1)) + '°'; };
  const cosp = p => (d, a) => Math.pow(Math.max(0, Math.cos(a)), p), HALF = Math.PI / 2;
  const reach = (balls, c) => balls.reduce((m, b) => Math.max(m, C.dist(b.p, c) + b.r), 0);
  const near2 = f => f.map(x => Math.round(x * 1000) / 1000).join();

  // 问形状的几个，猜之前零件散着放；猜完再拼
  const LOOSE = { so2: 1, clf3: 1, i3: 1, brf5: 1 };
  function loose(m, sc) { const n = sc.balls.length - 1, d = Math.min(112, 420 / n), big = m.id === 'i3' ? .78 : 1; return Object.assign({}, sc, { loose: 1, sticks: [], lobes: [], notes: [], balls: sc.balls.map((b, i) => ({ ...b, r: b.r * big, p: i ? [0, (i - (n + 1) / 2) * d, -52] : [0, 0, 62] })), R: Math.max(150, n * d / 2 + 20), c: [0, 0, 0], view: [-12, 8] }); }
  function molecule(m, s) {
    if (s.pre && LOOSE[m.id]) return loose(m, molecule(m, {}));
    const g = C.MOL[m.id](), on = s.on || {}, ful = m.id === 'c60', balls = g.atoms.map(a => ({ p: a.p, el: a.el, r: ful ? 27 : Dr.rOf(a.el), tx: ful ? '' : a.el })), notes = [], lines = [], lobes = [], big = ['i3', 'xef2'].includes(m.id) ? 1.15 : 1;
    const sticks = g.bonds.map(b => ({ a: b.a, b: b.b, n: ful ? 1 : b.n, side: b.side, red: on.five && b.five }));
    let R = reach(balls, [0, 0, 0]);
    if (on.lone) { g.lone.forEach(l => { lobes.push(Dr.lobe(mul(l.d, 14), l.d, 122, cosp(1.7), { amax: HALF, n: 16, st: 2, m: 32, e2: 1 })); lobes[lobes.length - 1].c = add(g.atoms[l.at].p, mul(l.d, 92)); }); if (g.lone.length) R = Math.max(R, 142); }
    if (on.pi && g.pi) g.pi.forEach((q, k) => q.at.forEach(i => [1, -1].forEach(z => lobes.push(Dr.lobe(g.atoms[i].p, mul(q.d, z), 92, cosp(1.15), { amax: HALF, n: 8, m: 20, neg: z < 0, sign: k === 0 })))));
    if (g.ring && !on.pi) for (let i = 0; i < 48; i += 2) lines.push({ a: sph(90, i * 7.5), b: sph(90, i * 7.5 + 8), n: 1, w: 1.5 }), lines[lines.length - 1].a = mul(lines[lines.length - 1].a, g.ring), lines[lines.length - 1].b = mul(lines[lines.length - 1].b, g.ring);
    if (on.angle && m.arcs) m.arcs.forEach(([a, o, b], i) => { const P = g.atoms, u = sub(P[a].p, P[o].p), v = sub(P[b].p, P[o].p); notes.push({ k: 'arc', o: P[o].p, a: u, b: v, r: Math.min(len(u), len(v)) * (i ? .72 : .62), t: deg(C.ang(u, v)) }); });
    if (on.dip) { const d = C.dipole(g), P = g.atoms, z = len(d.sum); d.bonds.forEach(b => { const u = unit(b.v), A = P[b.a].p, B = P[b.b].p; if (len(b.v) > .3) notes.push({ k: 'arrow', a: add(A, mul(u, balls[b.a].r * .7)), b: sub(B, mul(u, balls[b.b].r * .75)), side: 1, w: 1.7 }); }); if (z > .15) { const u = unit(d.sum), q = m.id === 'h2o2' ? 20 : balls[0].r + 14; notes.push({ k: 'arrow', a: mul(u, q), b: mul(u, q + 84), w: 4, t: '合起来' }); R = Math.max(R, q + 96); } }
    if (on.len && m.lens) m.lens.forEach(([a, b]) => notes.push({ k: 'len', a: g.atoms[a].p, b: g.atoms[b].p, t: Math.round(C.dist(g.atoms[a].p, g.atoms[b].p)) + ' pm' }));
    if (on.book) { const t = 111.8 / 2 * RAD, Y = 118; for (const x of [1, -1]) { const d = [x * Math.sin(t) * 150, 0, Math.cos(t) * 150], q = [[0, -Y, 0], add([0, -Y, 0], d), add([0, Y, 0], d), [0, Y, 0]]; for (let i = 0; i < 4; i++) if (i < 3) lines.push({ a: q[i], b: q[(i + 1) % 4], n: 8, w: 1.2, id: i }); } notes.push({ k: 'arc', o: [0, 0, 0], a: [Math.sin(t), 0, Math.cos(t)], b: [-Math.sin(t), 0, Math.cos(t)], r: 96, arms: 1, t: '112°' }); R = Math.max(R, 178); }
    const c = m.id === 'h2o2' ? [0, 0, on.book ? 34 : 14] : m.id === 'h2o' || m.id === 'so2' ? [0, 0, on.lone ? 0 : -20] : m.id === 'nh3' ? [0, 0, on.lone ? 18 : -8] : [0, 0, 0];
    return { balls, sticks, lobes, lines, notes, rs: 8.5, R: R * big * 1.06, c, fade: ful ? .62 : .3, view: { c60: [-14, 10], nh3: [-20, 12], xef4: [-30, 24], c6h6: [-20, 42], h2o2: [-62, 30], c2h4: [-46, 20], c2h2: [-32, 18], bf3: [-30, 12], h2o: [-46, 8], so2: [-24, 10], pcl5: [-18, 14], sf4: [-14, 12], clf3: [22, 12], xef2: [-80, 26], i3: [-80, 26], brf5: [-26, 14], ch4: [-12, 12], chcl3: [-12, 14] }[m.id] };
  }

  /* ---------- 轨道 ---------- */
  const wOf = o => o === 'dz2' ? d => Math.abs(d[2]) > .577 ? .816 : .577 : () => 1;
  const AX = [[[1, 0, 0], 'x'], [[0, 1, 0], 'y'], [[0, 0, 1], 'z']];
  function orbLobes(o, L, x = {}) {
    const Y = C.Y[o]; if (o === 'dz2') { const t = Math.acos(Math.sqrt(1 / 3)), mx = Y([0, 0, 1]), f = d => Y(d) / mx; return [...[1, -1].map(z => Dr.lobe([0, 0, 0], [0, 0, z], L, f, { amax: t, w: .816, sign: 1, ...x })), ...Dr.belt(L, d => -Y(d) / mx, t, Math.PI - t, { neg: 1, w: .577, sign: 1, ...x })]; }
    return C.lobes(o).map(d => { const v = Y(d), q = Math.abs(v); return Dr.lobe([0, 0, 0], d, L, e => Y(e) / v, { neg: v < 0, sign: 1, m: o[0] === 'p' ? 28 : 24, ...x, amax: o[0] === 'p' ? HALF : 0 }); });
  }
  const axes = (L, ext, w) => { const lines = [], notes = []; AX.forEach(([d, t]) => { for (const z of [1, -1]) { const u = mul(d, z), a = ext(u); lines.push({ a: mul(u, a), b: mul(u, L), d: u, dw: 1.04 * w(u), n: 1, w: 1, bare: 1 }); } notes.push({ k: 'axis', p: mul(d, L + 11), t }); }); return { lines, notes }; };
  const RMAX = { '1s': 4.6, '2s': 12, '2p': 13, '3d': 24 };
  function cloud(sh, o) {                                                    // 按 |ψ|² 撒点：半径照 D(r)，方向照 Y²
    const r = Glass.rng(7), N = sh === '2s' ? 9000 : 1700, out = [], cdf = [], X = RMAX[sh]; let s = 0; for (let i = 0; i < 400; i++) { s += C.D(sh, (i + .5) / 400 * X); cdf.push(s); } const Y = C.Y[o], mx = o === 's' ? Y() ** 2 : Math.max(...C.lobes(o).map(d => Y(d) ** 2));
    while (out.length < N) { const u = r() * s; let lo = 0, hi = 399; while (lo < hi) { const m = (lo + hi) >> 1; cdf[m] < u ? lo = m + 1 : hi = m; } const R = (lo + r()) / 400 * X; let d; do { const z = r() * 2 - 1, f = r() * TAU, q = Math.sqrt(1 - z * z); d = [q * Math.cos(f), q * Math.sin(f), z]; } while (r() * mx > Y(d) ** 2); out.push(mul(d, R / X * 122)); } return out;
  }
  const ring = (z, r, w) => { const l = []; for (let i = 0; i < 48; i++) l.push({ a: mul(add(mul(z[0], Math.cos(i / 48 * TAU)), mul(z[1], Math.sin(i / 48 * TAU))), r), b: mul(add(mul(z[0], Math.cos((i + 1.1) / 48 * TAU)), mul(z[1], Math.sin((i + 1.1) / 48 * TAU))), r), n: 1, w: 1.5, dw: w || 1, red: 1 }); return l; };
  function nodes(o) {
    if (o === 'dz2') { const t = Math.acos(Math.sqrt(1 / 3)), L = []; for (const z of [1, -1]) for (let i = 0; i < 36; i++) { const p = k => mul([Math.sin(t) * Math.cos(k / 36 * TAU), Math.sin(t) * Math.sin(k / 36 * TAU), Math.cos(t) * z], 104); L.push({ a: p(i), b: p(i + 1.1), n: 1, w: 1.5, dw: .7, red: 1 }); if (i % 6 === 0) L.push({ a: [0, 0, 0], b: p(i), n: 1, w: 1, dw: .7, red: 1 }); } return L; }
    const n = { px: [[1, 0, 0]], py: [[0, 1, 0]], pz: [[0, 0, 1]], dxy: [[1, 0, 0], [0, 1, 0]], dxz: [[1, 0, 0], [0, 0, 1]], dyz: [[0, 1, 0], [0, 0, 1]], dx2y2: [[1, 1, 0], [1, -1, 0]] }[o]; return n.flatMap(d => { const u = C.perp(unit(d)); return ring([u, cross(unit(d), u)], 104); });
  }
  function orbital(m, s) {
    const on = s.on || {}, id = m.id;
    if (C.HYB[id]) return hybrid(m, s);
    const o = m.pick ? s.pick || m.at : 's', w = wOf(o); if (on.cloud) { const A = axes(116, () => 0, () => -9); A.lines.forEach(l => { l.w = .8; }); return { dir: 1, lobes: [], dots: cloud(id, o), slab: id === '2s' ? 13 : 0, disc: id === '2s' ? 2 / RMAX['2s'] * 122 : 0, lines: id === '2s' ? [] : A.lines, notes: id === '2s' ? [] : A.notes, R: 132, view: [-26, 16] }; }
    const lobes = o === 's' ? [Dr.lobe([0, 0, 0], [0, 0, 1], 78, () => 1, { full: 1, n: 32, st: 2, m: 64, sign: 1, sg: 9, w: .1 })] : orbLobes(o, 100), Y = C.Y[o], mx = o === 's' ? 0 : Math.max(...C.lobes(o).map(d => Math.abs(Y(d))));
    if (o === 's') lobes[0].c = lobes[0].tip = [0, 0, 0]; const A = axes(116, d => o === 's' ? 78 : Math.abs(Y(d)) / mx * 100, w); if (on.nodes && o !== 's') A.lines.push(...nodes(o));
    return { dir: 1, lobes, lines: A.lines, notes: A.notes, R: 132, view: o === 'dxy' || o === 'dx2y2' ? [-26, 38] : [-28, 18] };
  }
  const HP = { sp: .9, sp2: 2.6, sp3: 3.4, dsp2: 4.4, sp3d: 4.4, sp3d2: 5.4 };
  function hybrid(m, s) {
    const on = s.on || {}, D = s.pre && !['sp2', 'sp3d2'].includes(m.id) ? C.HDIR[m.id].slice(0, 1) : C.HDIR[m.id], lobes = []; let ext = () => 0;
    if (on.one) {
      const F = C.hybF(C.HYB[m.id][0]), ax = D[0], mx = F(ax), f = d => F(d) / mx, u = C.perp(ax), at = t => f(add(mul(ax, Math.cos(t)), mul(u, Math.sin(t)))), cut = []; for (let t = .01; t < Math.PI; t += .005) if (at(t) * at(t + .005) < 0) cut.push(t + .0025);
      lobes.push(Dr.lobe([0, 0, 0], ax, 100, f, { amax: cut[0], n: 16, m: 30, sign: 1 })); const last = cut[cut.length - 1], neg = cut.length % 2; lobes.push(Dr.lobe([0, 0, 0], mul(ax, -1), 100, d => Math.abs(f(d)), { amax: Math.PI - last, neg, n: 7, m: 24, w: .9 })); if (cut.length > 1) lobes.push(...Dr.belt(100, d => Math.abs(f(d)), cut[0], cut[1], { neg: 1, w: .6 })); ext = d => Math.abs(f(d)) * 100;
    } else { D.forEach(d => lobes.push(Dr.lobe([0, 0, 0], d, 100, cosp(HP[m.id]), { amax: HALF, n: 11, m: 24, sign: 1 }))); ext = d => D.some(e => C.ang(d, e) < 5) ? 100 : 0; }
    if (on.p) (m.id === 'sp' ? ['px', 'py'] : ['pz']).forEach(o => C.lobes(o).forEach(d => { lobes.push(Dr.lobe([0, 0, 0], d, 88, cosp(1.5), { amax: HALF, n: 10, m: 22, neg: C.Y[o](d) < 0, sign: 1 })); }));
    const A = axes(116, d => on.p && (m.id === 'sp2' ? Math.abs(d[2]) > .9 : Math.abs(d[2]) < .1) ? 88 : ext(d), () => 1); if (on.angle && !on.one && m.arcs) m.arcs.forEach(([a, b], i) => A.notes.push({ k: 'arc', o: [0, 0, 0], a: D[a], b: D[b], r: i ? 60 : 109, t: deg(C.ang(D[a], D[b])) }));
    return { dir: 1, lobes, lines: A.lines, notes: A.notes, R: 134, view: D.length < 2 || on.one ? { sp3: [48, 12], sp2: [-20, 18] }[m.id] || [-26, 18] : { sp2: [-30, 30], dsp2: [-30, 34], sp3: [-14, 14], sp3d: [-24, 18] }[m.id] || [-26, 18] };
  }

  /* ---------- 晶体 ---------- */
  const EDGE = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], corner = c => [0, 1, 2, 3, 4, 5, 6, 7].map(i => C.cart(c, [i & 1, i >> 1 & 1, i >> 2 & 1]));
  const frame = (c, w = 1.3) => { const q = corner(c); return EDGE.map(([a, b], i) => ({ a: q[a], b: q[b], n: 7, w, id: i * 7, low: 4 })); };
  const FR = x => { const k = [2, 4, 8, 6, 12, 3].find(n => Math.abs(x * n - 1) < .01); return k ? '1/' + k : '1'; };
  const prism = c => { const out = []; c.b.forEach(b => { for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) for (let l = 0; l < 2; l++) { const f = [b.f[0] + i, b.f[1] + j, b.f[2] + l]; if (f[2] > 1.001) continue; const p = C.cart(c, f); if (Math.hypot(p[0], p[1]) < c.a * 1.01) out.push({ el: b.el, f, p }); } }); return out; };
  const pals = (B, d) => { const s = []; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) if (Math.abs(C.dist(B[i].p, B[j].p) - d) < d * .005) s.push({ a: i, b: j }); return s; };
  const ionOf = (m, el) => m.ion ? App.plain(m.ion[el]) : m.id === 'dryice' ? 'CO₂' : el;
  const smallR = (m, c, el) => m.id === 'diamond' || m.id === 'graphite' ? 30 : m.id === 'dryice' ? 46 : c.r[el] * (m.ion ? .44 : .42);
  // 框线落在球里的那几截不画，不然会浮在球面上
  const trim = (L, B) => L.flatMap(l => {
    const d = sub(l.b, l.a), D = len(d), u = mul(d, 1 / D), cut = []; for (const b of B) { const v = sub(b.p, l.a), t = dot(v, u), h2 = b.r * b.r * .96 - (dot(v, v) - t * t); if (h2 > 0) { const h = Math.sqrt(h2); if (t + h > 0 && t - h < D) cut.push([t - h, t + h]); } }
    if (!cut.length) return [l]; cut.sort((p, q) => p[0] - q[0]); const out = []; let x = 0; for (const [p, q] of [...cut, [D, D]]) { if (p - x > 2) out.push({ ...l, a: add(l.a, mul(u, x)), b: add(l.a, mul(u, p)), n: Math.max(1, Math.round((l.n || 6) * (p - x) / D)), id: (l.id || 0) + out.length }); x = Math.max(x, q); } return out;
  });
  function crystal(m, s) {
    const c = C.cry(m.id), mode = s.mode || 'cell', mid = C.cart(c, [.5, .5, .5]), cells = C.inCell(c), metal = !m.ion && !['diamond', 'graphite', 'dryice'].includes(m.id), d0 = C.near(c, m.c0).d, notes = [];
    const label = (B, ctr) => { const E = [...new Set(B.map(b => b.el))].filter(e => m.id !== 'dryice' || e === 'C'); E.forEach((e, i) => { const v = i ? [1, -.7, -.9] : [1, .8, .9]; const b = B.filter(b => b.el === e && !b.ghost).sort((p, q) => dot(sub(q.p, ctr), v) - dot(sub(p.p, ctr), v))[0]; notes.push({ k: 'name', p: b.p, r: b.r, t: ionOf(m, e) }); }); };
    if (mode === 'count') {
      const f = m.id === 'dryice' ? 1.75 : metal ? .82 : m.ion ? .62 : .82, pr = Math.max(...Object.values(c.r)) * f, N = [0, 1, 2].map(i => { const n = unit(cross(c.V[(i + 1) % 3], c.V[(i + 2) % 3])); return dot(n, c.V[i]) < 0 ? mul(n, -1) : n; }), slots = new Map();
      const pieces = cells.slice().sort((a, b) => a.k - b.k).map(a => { const key = a.el + near2(a.f.map(x => Math.abs(x - 1) < 1e-6 ? 0 : x)); if (!slots.has(key)) slots.set(key, slots.size); const cut = a.on.map((v, i) => v < 0 ? null : mul(N[i], v ? -1 : 1)).filter(Boolean), t = sub(mid, a.p); return { p: a.p, el: a.el, cut, mid: cut.length ? unit(cut.reduce(add, [0, 0, 0])) : [0, 0, 0], k: c.r[a.el] * f / pr, slot: slots.get(key), cls: a.el + a.kind, frac: FR(a.share) }; });
      return { pieces, pr, row: slots.size, lines: frame(c), notes, hot: s.hot, c: mid, R: C.dist(mid, C.cart(c, [1, 1, 1])) * (m.id === 'graphite' ? 1.02 : 1.06), fade: .35, view: m.id === 'hcp' || m.id === 'graphite' ? [-20, 20] : [-24, 18] };
    }
    if (mode === 'near') {
      const at = s.at || m.c0, el = cells.find(a => near2(a.f) === near2(at)).el, p = C.cart(c, at), N = C.near(c, at), q = 1.12, balls = [{ p, el, r: smallR(m, c, el) * q * 1.12, f: at, me: 1 }], P = N.list.slice().sort((a, b) => a.p[2] - b.p[2] || Math.atan2(a.p[1] - p[1], a.p[0] - p[0]) - Math.atan2(b.p[1] - p[1], b.p[0] - p[0]));
      P.forEach((a, i) => balls.push({ p: a.p, el: a.el, r: smallR(m, c, a.el) * q, num: i + 1, f: a.f })); const have = new Set(balls.map(b => near2(b.f))); cells.forEach(a => { if (!have.has(near2(a.f))) balls.push({ p: a.p, el: a.el, r: smallR(m, c, a.el) * .62, f: a.f, ghost: 1 }); });
      const lines = frame(c, .9), h = P.length > 3 ? C.hull(P.map(a => a.p)) : null, dv = P.length > 8 ? 6 : 5; if (h) h.edges.forEach(([a, b], i) => { const u = unit(sub(P[b].p, P[a].p)), e = smallR(m, c, P[a].el) * q; lines.push({ a: add(P[a].p, mul(u, e)), b: sub(P[b].p, mul(u, e)), n: dv, w: 1.9, id: 90 + i * 9 }); });
      const ctr = mul(add(p, mid), .5), R = balls.reduce((r, b) => Math.max(r, C.dist(b.p, ctr) + (b.ghost ? 0 : b.r * .5)), 0); notes.push({ k: 'name', p, r: balls[0].r, t: ionOf(m, el), from: add(p, [0, -50, P.length > 8 ? -45 : 42]) });
      return { balls, sticks: P.map((a, i) => ({ a: 0, b: i + 1 })), lines: trim(lines, balls), notes, tint: h ? h.faces.map(f => f.i.map(i => P[i].p)) : [], rs: metal || m.id === 'dryice' ? 4 : 8, seg: 70, c: ctr, R, fade: .4, view: m.id === 'hcp' ? [-20, 24] : [-22, 17] };
    }
    if (mode === 'pack') {
      const layered = m.id === 'fcc' || m.id === 'hcp', A = m.id === 'hcp' ? prism(c) : cells, ctr = m.id === 'hcp' ? [0, 0, c.c / 2] : mid, balls = A.map(a => { const L = layered ? m.id === 'hcp' ? Math.round(a.f[2] * 2) % 2 : Math.round(a.f[0] + a.f[1] + a.f[2]) % 3 : -1; return { p: a.p, el: layered ? ['LA', 'LB', 'LC'][L] : a.el, tx: layered ? 'ABC'[L] : null, r: c.r[a.el] * .985, f: a.f }; }); if (!layered) label(balls, ctr);
      return { balls, notes, c: ctr, R: reach(balls, ctr) * .98, fade: .12, view: m.id === 'fcc' ? [-34, 30] : m.id === 'hcp' ? [-16, 26] : [-26, 18] };
    }
    let balls, sticks = [], lines = frame(c), ctr = mid, R, view = [-24, 16];
    if (m.id === 'dryice') { balls = []; cells.forEach(a => { const i = balls.length, d = mul(C.DRY(a.f), c.co); balls.push({ p: a.p, el: 'C', r: 34 }, { p: add(a.p, d), el: 'O', r: 38 }, { p: sub(a.p, d), el: 'O', r: 38 }); sticks.push({ a: i, b: i + 1, n: 2 }, { a: i, b: i + 2, n: 2 }); }); lines = frame(c, 1.1); }
    else if (m.id === 'hcp') { balls = prism(c).map(a => ({ p: a.p, el: a.el, r: smallR(m, c, a.el), f: a.f })); ctr = [0, 0, c.c / 2]; const v = [0, 1, 2, 3, 4, 5].map(k => mul(sph(90, k * 60), c.a)), up = [0, 0, c.c]; v.forEach((p, i) => { const q = v[(i + 1) % 6]; lines.push({ a: p, b: q, n: 11, w: .8, dash: 1 }, { a: add(p, up), b: add(q, up), n: 11, w: .8, dash: 1 }, { a: p, b: add(p, up), n: 17, w: .8, dash: 1 }); }); view = [-18, 22]; }
    else if (m.id === 'graphite') { balls = []; const o = C.cart(c, [1 / 3, 2 / 3, 0]); [0, .5, 1].forEach(z => c.b.filter(b => Math.abs(b.f[2] - z % 1) < .01).forEach(b => { for (let i = -3; i < 5; i++) for (let j = -3; j < 5; j++) { const p = C.cart(c, [b.f[0] + i, b.f[1] + j, z]); if (Math.hypot(p[0] - o[0], p[1] - o[1]) < 330) balls.push({ p, el: b.el, r: 30 }); } })); sticks = pals(balls, 142); ctr = [o[0], o[1], c.c / 2]; lines = frame(c, 1.2); view = [-20, 14]; if ((s.on || {}).gap) { const a = C.cart(c, [1, 1, 0]), b = C.cart(c, [1, 1, .5]); notes.push({ k: 'len', a, b, t: '335 pm', bar: 1 }); const p = balls.find(q => q.p[2] < 1 && C.dist(q.p, o) < 2), q = balls.filter(x => x !== p && C.dist(x.p, o) < 143).sort((a, b) => b.p[0] - a.p[0])[0]; notes.push({ k: 'len', a: p.p, b: q.p, t: '142 pm', bar: 1 }); } }
    else { balls = cells.map(a => ({ p: a.p, el: a.el, r: smallR(m, c, a.el), f: a.f })); if (!metal) sticks = pals(balls, d0); if (m.id === 'nacl') lines = []; }
    label(balls, ctr); return { balls, sticks, lines: trim(lines, balls), notes, rs: m.id === 'diamond' || m.id === 'graphite' ? 8 : m.id === 'dryice' ? 8 : 6, seg: m.id === 'dryice' ? 130 : 75, c: ctr, R: R || balls.reduce((r, b) => Math.max(r, C.dist(b.p, ctr) + b.r * .8), 0), fade: .5, view };
  }

  /* ---------- 配合物 ---------- */
  const CR = { H: 21, N: 38, C: 34, Cl: 54, Co: 54, Pt: 56, Zn: 52, Ni: 52, Ag: 56 };
  function complex(m, s) {
    if (m.lig) return field(m, s);
    const K = C.CX[m.key], mode = s.mode || (m.id === 'en2' ? 'cis' : m.m[0][0]), pair = mode === 'pair', over = mode === 'over', base = pair || over ? (K.cis || K.one)() : K[mode](), notes = [], on = s.on || {};
    let balls = base.atoms.map(a => ({ p: a.p, el: a.el, r: CR[a.el] || 50, tx: a.el === 'H' ? null : a.el })), sticks = base.bonds.map(b => ({ a: b.a, b: b.b, n: b.n, co: b.co, r: b.co ? 9 : 7.5 }));
    const R = reach(balls, [0, 0, 0]);
    if (pair) { const k = balls.length; balls = [...balls.map(b => ({ ...b, tx: b.el === 'Cl' || b.el === 'Co' ? b.tx : null })), ...balls.map(b => ({ ...b, g: 1, tx: null }))]; sticks = [...sticks, ...sticks.map(q => ({ ...q, a: q.a + k, b: q.b + k }))]; }
    if (over) { const w = C.mirror(m.key, base), k = balls.length; w.atoms.forEach(a => balls.push({ p: a.p, el: a.el, r: 12, hide: 1 })); base.bonds.forEach(b => { if (!b.co) sticks.push({ a: b.a + k, b: b.b + k, red: 1, wire: 1, r: 6 }); }); const q = w.atoms.find((a, i) => a.el === 'C'); notes.push({ k: 'name', p: q.p, r: 0, t: '镜像里的 en', red: 1 }); }
    const arc = m.arc && m.arc[mode]; if (on.angle && arc) { const I = arc === 'don' ? base.don.slice(0, m.key === 'ni' ? 3 : 2).filter((x, i) => m.key !== 'ni' || i !== 1) : base.don.filter(i => base.atoms[i].el === 'Cl'); for (let i = 0; i < I.length; i++) for (let j = i + 1; j < I.length; j++) { const a = base.atoms[I[i]].p, b = base.atoms[I[j]].p, t = C.ang(a, b); notes.push({ k: 'arc', o: [0, 0, 0], a, b, r: 104 + (t > 170 ? 22 : 0), t: deg(t), left: 1 }); } }
    return { balls, sticks, notes, pair: pair ? .25 : 0, rs: 9, R: R * (pair ? 1.02 : 1.04), fade: .3, view: m.id === 'en3' || m.id === 'en2' ? [-30, 22] : m.id === 'zn' ? [-14, 12] : m.id === 'ag' ? [-26, 14] : [-28, 18] };
  }
  function field(m, s) {
    const o = s.pick || m.at, on = s.on || {}, tet = m.lig === 'tet', L = tet ? C.TET : C.OCT, w = wOf(o), lobes = orbLobes(o, 86, { sign: 0 }), Y = C.Y[o], mx = Math.max(...C.lobes(o).map(d => Math.abs(Y(d)))), A = axes(tet ? 100 : 104, d => Math.abs(Y(d)) / mx * 86, w), rl = 126;
    const balls = L.map(d => ({ p: mul(d, rl), d, w: 1.1 * (o === 'dz2' ? w(d) : 1), el: 'Q', r: 21, tx: '−' })), notes = tet ? A.notes : [];
    if (tet) { const q = [-1, 1], a = rl / Math.sqrt(3), P = []; for (const x of q) for (const y of q) for (const z of q) P.push([x * a, y * a, z * a]); for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (P[i].filter((v, k) => v !== P[j][k]).length === 1) A.lines.push({ a: P[i], b: P[j], n: 6, w: .9, dw: 1.05, dash: 0 }); }
    else AX.forEach(([d, t]) => notes.push({ k: 'axis', p: add(mul(d, 104), t === 'z' ? [0, 9, 0] : [0, 0, 11]), t }));
    if (on.gap) { let best = [], g = 999; for (const a of o === 'dz2' ? [[0, 0, 1], [0, 0, -1]] : C.lobes(o)) for (const b of L) { const t = C.ang(a, b), z = t * 10 - dot(add(a, b), [1, .4, .5]); if (z < g) { g = z; best = [a, b, t]; } } if (best[2] < 1) notes.push({ k: 'name', p: mul(best[1], rl), r: 21, t: '正对着配体', red: 1 }); else notes.push({ k: 'arc', o: [0, 0, 0], a: best[0], b: best[1], r: 98, arms: 1, t: deg(best[2]) }); }
    return { dir: 1, lobes, balls, sticks: [], lines: A.lines, notes, R: 150, view: [-26, 18] };
  }
  ModelDraw.scene = (id, s = {}) => { const m = BY[id]; return m.g === 'mol' ? molecule(m, s) : m.g === 'orb' ? orbital(m, s) : m.g === 'cry' ? crystal(m, s) : complex(m, s); };
  Object.assign(ModelDraw, { near2, ionOf, FR, deg });
})();

/* ==================== 屏幕 ====================
   #model 是入口，#model-<id> 是一个模型。存在 hx-model 里：a 每个模型猜的是第几个（-1 是没猜直接看的），v 每个模型上次的开关、模式和转到的角度，last 最后看的，tip 转过了没有 */
(function () {
  'use strict'; if (typeof App === 'undefined') return;
  const { $, $$, esc, LS } = App, C = ModelCore, Dr = ModelDraw, { GROUPS, M, BY, ON } = ModelData, clamp = Glass.clamp;
  const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, st = {};
  const load = () => { const r = obj(LS.get('hx-model', null)); st.a = {}; st.v = {}; st.last = typeof r.last === 'string' ? r.last : ''; st.tip = r.tip ? 1 : 0; for (const m of M) { const a = obj(r.a)[m.id], v = obj(r.v)[m.id]; if (Number.isInteger(a) && a >= -1 && a < m.o.length) st.a[m.id] = a; if (Object.keys(obj(v)).length) st.v[m.id] = v; } }; load();
  let sv = 0; const flush = () => { clearTimeout(sv); if (sv) { sv = 0; LS.set('hx-model', st); } }, save = () => { clearTimeout(sv); sv = setTimeout(flush, 250); }; addEventListener('pagehide', flush);
  addEventListener('restore', () => { clearTimeout(sv); sv = 0; load(); if (!page) return; const m = page.hidden ? null : cur; cur = null; if (view) view.S.stop(); if (!root.offsetParent) return; if (m) open(m); else { if (hero) hero.stop(); buildList(''); } });   // 恢复了备份：别拿内存里的旧记录盖回去
  const name = m => m.f ? `${m.g === 'cx' || m.g === 'mol' || m.ion ? App.f(m.f) : esc(m.t)}` : esc(m.t), plainName = m => m.f && (m.g !== 'cry' || m.ion) ? `${m.t} ${App.plain(m.f)}` : m.t;

  /* ---------- 一块能转的画布 ---------- */
  let low = 0;                                                               // 这台手机连着几帧赶不上，以后转动时就画粗一点
  function Stage(cv, o = {}) {
    const S = { sc: null, w: 0, h: 0, cam: { m: Dr.home(), z: 1 }, t: 0, hits: [] }; let raf = 0, vx = 0, vy = 0, last = 0, anim = null, slow = 0; const P = new Map(); let moved = 0, t0 = 0, tap = 0, pinch = 0, zoom0 = 1;
    const paint = moving => {
      if (!S.sc || !S.w) return; const want = Math.min(moving ? low ? 1.4 : 2 : 3, devicePixelRatio || 1); const W = Math.round(S.w * want), H = Math.round(S.h * want); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; cv.style.width = S.w + 'px'; cv.style.height = S.h + 'px'; }
      const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(want, 0, 0, want, 0, 0); S.hits = Dr.draw(g, S.w, S.h, S.sc, S.cam, { dpr: want, t: S.t, lite: moving, coarse: moving && low });
    };
    const turn = (dx, dy) => { S.cam.m = Dr.ortho(Dr.mm(Dr.rx(dy * .0105), Dr.mm(Dr.ry(dx * .0105), S.cam.m))); };
    const frame = now => {
      raf = 0; const dt = last ? Math.min(50, now - last) : 16; if (last) { slow = now - last > 24 ? slow + 1 : Math.max(0, slow - 1); if (slow > 5) low = 1; } last = now; let go = false;
      if (anim) { const k = clamp((now - anim.t0) / anim.ms); anim.f(k * k * (3 - 2 * k)); if (k < 1) go = true; else { const d = anim.done; anim = null; if (d) d(); } }
      if (!P.size && (Math.abs(vx) > .02 || Math.abs(vy) > .02)) { turn(vx * dt, vy * dt); const f = Math.pow(.994, dt); vx *= f; vy *= f; if (Math.hypot(vx, vy) < .02) vx = vy = 0; else go = true; }
      const t = performance.now(); paint(go || P.size > 0); S.cost = performance.now() - t; S.n = (S.n || 0) + 1; if (go) raf = requestAnimationFrame(frame); else { last = 0; if (!P.size && o.rest) o.rest(); }
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    S.set = (sc, keep) => { S.sc = sc; if (!keep) { S.home(0); } kick(); };
    S.size = (w, h) => { S.w = w; S.h = h; };
    S.paint = paint; S.now = () => { cancelAnimationFrame(raf); raf = 0; paint(false); };
    S.anim = (ms, f, done, lock) => { if (Ink.still) { f(1); if (done) done(); kick(); return; } anim = { t0: performance.now(), ms, f, done, lock }; kick(); };
    S.home = ms => { const v = S.sc.view || [-26, 16], B = Dr.home(v[0], v[1]); vx = vy = 0; if (!ms) { S.cam = { m: B, z: 1 }; return; } const A = S.cam.m, z = S.cam.z; S.anim(ms, k => { S.cam.m = k >= 1 ? B : Dr.ortho(A.map((r, i) => r.map((x, j) => x + (B[i][j] - x) * k))); S.cam.z = z + (1 - z) * k; }); if (o.turned) o.turned(false); };
    S.stop = () => { cancelAnimationFrame(raf); raf = 0; vx = vy = 0; last = 0; P.clear(); if (anim) { anim.f(1); const d = anim.done; anim = null; if (d) d(); } };
    S.busy = () => !!raf; S.kick = kick; S.turn = (dx, dy) => { turn(dx, dy); if (o.turned) o.turned(true); kick(); };
    const spread = () => { const [a, b] = [...P.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    cv.addEventListener('pointerdown', e => { if (e.button) return; if (P.size > 1) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch (x) { } vx = vy = 0; anim = anim && anim.lock ? anim : null; if (P.size === 1) { moved = 0; t0 = performance.now(); } else { pinch = spread(); zoom0 = S.cam.z; moved = 99; } });
    cv.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (P.size === 2) { S.cam.z = clamp(zoom0 * spread() / (pinch || 1), .6, 3); turn(dx / 2, dy / 2); if (o.turned) o.turned(true); return kick(); } if (moved < 5) return;
      turn(dx, o.flat ? 0 : dy); const n = performance.now(), q = Math.max(6, n - (p.t || n - 16)); p.t = n; vx = .7 * vx + .3 * dx / q; vy = o.flat ? 0 : .7 * vy + .3 * dy / q; if (o.turned) o.turned(true); kick();
    });
    const up = e => { const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); if (P.size) { moved = 99; vx = vy = 0; return; } const n = performance.now(); if (Ink.still || n - (p.t || 0) > 90) vx = vy = 0; if (e.type === 'pointercancel') { vx = vy = 0; return kick(); } if (moved < 8 && n - t0 < 400) { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (n - tap < 320 && !o.flat) { tap = 0; S.home(320); return; } tap = n; if (o.tap) { const h = S.hits.slice().reverse().find(q => Math.hypot(q[0] - x, q[1] - y) < Math.max(q[2] + 4, 16)); o.tap(h ? h[3] : null); } } kick(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    if (!o.flat) {
      cv.addEventListener('wheel', e => { e.preventDefault(); S.cam.z = clamp(S.cam.z * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), .6, 3); if (o.turned) o.turned(true); kick(); }, { passive: false });
      cv.addEventListener('keydown', e => { const k = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] }[e.key]; if (k) { e.preventDefault(); S.turn(k[0], k[1]); } else if (e.key === '+' || e.key === '=') { S.cam.z = clamp(S.cam.z * 1.15, .6, 3); kick(); } else if (e.key === '-') { S.cam.z = clamp(S.cam.z / 1.15, .6, 3); kick(); } else if (e.key === '0' || e.key === 'Home') { e.preventDefault(); S.home(300); } });
    }
    return S;
  }

  /* ---------- 入口 ---------- */
  let root, list, page, hero, view, cur = null, sw = null, io = null, queue = [], qraf = 0, heroId = '';
  const thumb = (id, cls = '') => { const m = BY[id], a = st.a[id]; return `<a class="th ${cls}" href="#model-${id}" aria-label="${esc(plainName(m))}${a == null ? '' : a === m.a ? '，猜对过' : '，看过'}"><canvas data-th="${id}" aria-hidden="true"></canvas><span>${m.g === 'orb' && !m.f ? esc(m.t.replace(/ ?(轨道|杂化)/, '')) : m.g === 'cry' && !m.ion ? esc(m.t) : m.lig ? esc(m.t.slice(0, 4).replace('场', '')) : m.g === 'cx' ? `${App.f(m.f)}` : name(m)}</span>${a == null || a < 0 ? '' : `<i class="mk ${a === m.a ? 'y' : 'n'}"><canvas data-mk="${a === m.a ? 'check' : 'cross'}"></canvas></i>`}</a>`; };
  const cells = (ids, c = '') => ids.map(i => thumb(i, c)).join('');
  const marks = () => $$('canvas[data-mk]', list).forEach(c => { c.dataset.icon = c.dataset.mk; Ink.icon(c, c.dataset.mk === 'check' ? Ink.C.green : Ink.C.red); c.removeAttribute('data-icon'); });   // 图标默认跟链接的字色走，对错要用红绿
  function buildList(note) {
    const seen = M.filter(m => st.a[m.id] != null).length, right = M.filter(m => st.a[m.id] === m.a).length, first = !st.last || !BY[st.last]; let hid = first ? 'h2o' : st.last; if (!first && st.a[hid] != null) { const i = BY[hid].i, n = [...M.slice(i + 1), ...M.slice(0, i)].find(m => st.a[m.id] == null); if (n) hid = n.id; } heroId = hid; const h = BY[hid], done = st.a[hid] != null;
    list.innerHTML = `${note ? `<p class="none">${esc(note)}</p>` : ''}<section class="hero"><canvas aria-hidden="true"></canvas><div class="say"><p class="dim">${first ? '先从水开始' : hid === st.last ? done ? '全都看过了，再看看它' : '上次看到这里' : '接下来这个'}</p><h2>${m2(h)}</h2><p class="hq">${fine(h.q)}</p><a class="stamp" href="#model-${hid}">${done ? '打开' : '猜一个'}</a>${seen ? `<p class="dim cnt">${M.length} 个里看过 ${seen} 个，猜对 ${right} 个</p>` : ''}</div></section>
      <div class="strip" role="group" aria-label="跳到哪一类">${GROUPS.map(([k, t]) => `<button type="button" data-jump="${k}">${t}</button>`).join('')}</div>
      <section data-g="orb"><h2>原子轨道</h2><p class="lead">一个原子自己的轨道。形状由角度部分定，实线圈是正号，虚线圈是负号。</p><div class="r4">${cells(['1s', '2s', '2p', '3d'])}</div><p class="lead">混在一起以后，几个轨道一样，互相躲开。</p><div class="r3">${cells(['sp', 'sp2', 'sp3', 'dsp2', 'sp3d', 'sp3d2'])}</div></section>
      <section data-g="mol"><h2>分子的形状</h2><p class="lead">往下，中心原子周围的电子对越来越多；往右，其中没用来成键的孤对越来越多。</p>
        <div class="vs" role="group" aria-label="按价层电子对数和孤对数排"><b></b><b>0 孤对</b><b>1</b><b>2</b><b>3</b>
          <i>2 对</i>${thumb('co2')}${thumb('becl2')}<em class="tx w2">这两个都没有孤对</em><i>3 对</i>${thumb('bf3')}${thumb('so2')}<em></em><em></em>
          <i class="t2">4 对</i>${thumb('ch4')}${thumb('nh3')}${thumb('h2o')}<em></em>${thumb('nh4')}${thumb('so4')}${thumb('chcl3')}<em class="tx">这三个也没有孤对</em>
          <i class="t2">5 对</i>${thumb('pcl5')}${thumb('sf4')}${thumb('clf3')}${thumb('xef2')}<em class="tx w3">孤对都躲在腰上</em>${thumb('i3')}<i>6 对</i>${thumb('sf6')}${thumb('brf5')}${thumb('xef4')}<em></em></div>
        <p class="lead">不止一个中心的，一个一个原子看。</p><div class="r4 wide">${cells(['c2h4', 'c2h2', 'c6h6', 'h2o2'])}</div></section>
      <section data-g="cry"><h2>晶体</h2><p class="lead">正离子越大，周围挤得下的负离子越多：4、6、8。</p><div class="r3">${cells(['zns', 'nacl', 'cscl'])}</div><p class="lead">金属是一样大的球在堆，从松到紧。</p><div class="r4 pk">${cells(['sc', 'bcc', 'fcc', 'hcp'])}</div><p class="lead">同样是碳，三种连法：搭成架子，铺成层，卷成球。</p><div class="r3">${cells(['diamond', 'graphite', 'c60'])}</div><p class="lead">分子也能排成晶体，离子还有 1:2 的。</p><div class="r2">${cells(['dryice', 'caf2'])}</div></section>
      <section data-g="cx"><h2>配合物</h2><p class="lead">配位数 2 是一条线，4 有两种摆法。</p><div class="r3">${cells(['ag', 'zn', 'ni'])}</div><p class="lead">式子一样，东西不一样：先猜有几种。</p><div class="r2">${cells(['pt', 'co4'])}</div><div class="r3">${cells(['co3', 'en3', 'en2'])}</div><p class="lead">配体靠近，五个 d 轨道的能量就分开了。</p><div class="r2">${cells(['doct', 'dtet'])}</div></section>`;
    hero = Stage($('.hero canvas', list), { flat: 1, tap: () => App.go('model-' + heroId) });
    sizeHero(); observe(); marks();
  }
  const m2 = m => m.g === 'mol' || m.ion || m.g === 'cx' && m.f ? `${esc(m.t)} <span class="fx nw">${App.f(m.f)}</span>` : m.g === 'cry' ? `${esc(m.t)}，${esc(m.el || '')}${m.id === 'dryice' ? App.f(m.f) : m.el ? '' : '碳'}` : esc(m.t);
  const TH = { graphite: {}, co3: { mode: 'fac' }, pt: { mode: 'cis' }, co4: { mode: 'cis' }, en2: { mode: 'cis' }, sc: { mode: 'pack' }, bcc: { mode: 'pack' }, fcc: { mode: 'pack' }, hcp: { mode: 'pack' }, h2o: { on: { lone: 1 } }, nh3: { on: { lone: 1 } }, so2: { on: { lone: 1 } }, sf4: { on: { lone: 1 } }, clf3: { on: { lone: 1 } }, xef2: { on: { lone: 1 } }, i3: { on: { lone: 1 } }, brf5: { on: { lone: 1 } }, xef4: { on: { lone: 1 } }, c2h4: { on: { pi: 1 } }, c2h2: {} };
  function sizeHero() { const cv = $('.hero canvas', list); if (!cv) return; const w = cv.parentElement.clientWidth, h = innerWidth >= 700 ? 300 : clamp(Math.round(innerHeight * .3), 190, 260), cw = innerWidth >= 700 ? Math.min(420, w * .5) : Math.round(w * .56); hero.size(cw, h); hero.set(Dr.scene(heroId, { pre: st.a[heroId] == null }), hero.sc); hero.now(); }
  function drawThumb(cv) { const id = cv.dataset.th, w = cv.clientWidth, h = cv.clientHeight; if (!w) return; const g = Glass.fit(cv, w, h), sc = Dr.scene(id, TH[id] || {}), v = sc.view || [-26, 16]; Dr.draw(g, w, h, sc, { m: Dr.home(v[0], v[1]), z: 1 }, { thumb: 1 }); cv.dataset.ok = Ink.dark ? 'd' : 'l'; }
  function pump() { qraf = 0; const t = performance.now(); while (queue.length && performance.now() - t < 7) { const cv = queue.shift(); if (cv.isConnected) try { drawThumb(cv); } catch (e) { console.error(e); } } if (queue.length) qraf = requestAnimationFrame(pump); }
  function observe() { if (io) io.disconnect(); queue = []; io = new IntersectionObserver(es => { es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); queue.push(e.target); } }); if (queue.length && !qraf) qraf = requestAnimationFrame(pump); }, { rootMargin: '300px 0px' }); $$('canvas[data-th]', list).forEach(c => io.observe(c)); }

  /* ---------- 一个模型 ---------- */
  const TOOLS = m => m.g === 'mol' ? [m.arcs && ['angle', '键角'], (C.MOL[m.id]().lone.length) && ['lone', '孤对'], ['dip', '极性'], m.lens && ['len', '键长'], C.MOL[m.id]().pi && ['pi', m.id === 'c6h6' ? '大 π 键' : 'π 键'], C.MOL[m.id]().five && ['five', '五边形'], m.id === 'h2o2' && ['book', '翻开的书']] : C.HYB[m.id] ? [m.arcs && ['angle', '夹角'], ['sp', 'sp2'].includes(m.id) && ['p', '剩下的 p'], !['dsp2', 'sp3d'].includes(m.id) && ['one', '只看一个']] : m.g === 'orb' ? [['cloud', '电子云'], m.pick && ['nodes', '节面']] : m.lig ? [['gap', '和配体的夹角']] : m.id === 'graphite' ? [['gap', '距离']] : m.arc ? [['angle', '键角']] : [];
  const MODES = m => m.g === 'cry' ? [['cell', '晶胞'], ...(m.id === 'graphite' || m.id === 'dryice' || m.id === 'diamond' ? [] : [['pack', '堆紧']]), ['near', '配位'], ['count', '数原子']] : m.m && m.m.length > 1 ? m.m : null;
  const EXCL = { five: ['angle', 'len', 'dip'], angle: ['dip', 'len', 'one', 'five'], dip: ['angle', 'len', 'lone', 'five'], len: ['angle', 'dip', 'five'], lone: ['dip'], one: ['angle', 'p'], p: ['one'], cloud: ['nodes'], nodes: ['cloud'], book: ['angle', 'dip'], pi: ['angle'] };
  function start(m) {
    const v = st.v[m.id] || {}, ans = st.a[m.id]; sw = { on: Object.assign({}, obj(v.on)), mode: v.mode, pick: m.pick && m.pick.includes(v.pick) ? v.pick : m.at, at: Array.isArray(v.at) && v.at.length === 3 ? v.at : null, hot: null, joined: false };
    if (ans == null) { sw.on = {}; sw.mode = MODES(m) ? MODES(m)[0][0] : undefined; sw.at = null; } else if (!MODES(m) || !MODES(m).some(x => x[0] === sw.mode)) sw.mode = MODES(m) ? MODES(m)[0][0] : undefined;
    if (sw.at && m.g === 'cry' && !C.inCell(C.cry(m.id)).some(a => Dr.near2(a.f) === Dr.near2(sw.at))) sw.at = null;
  }
  const keepV = () => { if (!cur || st.a[cur.id] == null) return; st.v[cur.id] = { on: sw.on, mode: sw.mode, pick: sw.pick, at: sw.at, cam: view && view.turned ? [view.S.cam.m.map(r => r.map(x => +x.toFixed(4))), +view.S.cam.z.toFixed(2)] : null }; save(); };
  const okCam = c => Array.isArray(c) && Array.isArray(c[0]) && c[0].length === 3 && c[0].every(r => Array.isArray(r) && r.length === 3 && r.every(Number.isFinite)) && Number.isFinite(c[1]);

  function open(m) {
    cur = m; start(m); st.last = m.id; save(); const i = m.i, prev = M[i - 1], next = M[i + 1];
    page.innerHTML = ''; page.append(App.bar({ back: 1, html: m2(m), right: [App.ib('menu', '全部模型', 'data-all')] }));
    const b = document.createElement('div'); b.className = 'mv'; b.innerHTML = `<div class="stage"><canvas tabindex="0" role="img"></canvas><p class="tip" ${st.tip ? 'hidden' : ''}>拖着转，双指缩放，双击回正</p><button class="txt back" type="button" data-home hidden>回正</button></div><div class="side"><div class="ctl"></div><div class="q"></div><nav class="np">${prev ? `<a class="pv" href="#model-${prev.id}" aria-label="上一个：${esc(plainName(prev))}"><canvas data-icon="back"></canvas><span>上一个</span></a>` : '<span></span>'}${next ? `<a class="box-b" href="#model-${next.id}">下一个：<span class="fx">${name(next)}</span></a>` : '<a class="box-b" href="#model">回到全部</a>'}</nav></div>`; page.append(b);
    const cv = $('.stage canvas', page); if (view) view.S.stop(); view = { turned: false, S: null };
    view.S = Stage(cv, { tap: pickBall, turned: on => { view.turned = on; const h = $('[data-home]', page); if (h) h.hidden = !on; if (on && !st.tip) { st.tip = 1; const t = $('.tip', page); if (t) t.hidden = true; save(); } }, rest: keepV });
    size(); ctl(); ask(); const v = st.v[m.id], c = v && v.cam; view.S.sc = scene(); if (st.a[m.id] != null && okCam(c)) { view.S.cam = { m: Dr.ortho(c[0]), z: clamp(c[1], .6, 3) }; view.turned = true; $('[data-home]', page).hidden = false; } else view.S.home(0); view.S.now(); Ink.icons(page);
  }
  const scene = () => { const sc = Dr.scene(cur.id, { ...sw, pre: st.a[cur.id] == null }), cv = $('.stage canvas', page); cv.setAttribute('aria-label', `${plainName(cur)} 的立体图，方向键转动，加减号缩放，0 回正`); return sc; };
  function size() { const h = $('.stage', page), wide = innerWidth >= 1000, w = h.clientWidth; view.S.size(w, innerHeight < 500 && innerWidth >= 600 && !wide ? clamp(innerHeight - 124, 200, 360) : wide ? clamp(innerHeight - 190, 420, 620) : clamp(Math.round(innerHeight * .46), 200, 430)); }
  const refresh = () => { const a = String(view.S.sc.view); view.S.set(scene(), true); if (!view.turned && a !== String(view.S.sc.view)) view.S.home(260); keepV(); };

  function ctl() {
    const m = cur, el = $('.ctl', page), done = st.a[m.id] != null, md = MODES(m), tl = TOOLS(m).filter(Boolean); let h = '';
    if (m.pick) h += `<div class="seg" role="radiogroup" aria-label="看哪一个轨道">${m.pick.map(p => `<button type="button" role="radio" data-pick="${p}" aria-checked="${p === sw.pick}">${ON[p]}</button>`).join('')}</div>`;
    if (done && md) h += `<div class="seg" role="radiogroup" aria-label="怎么看">${md.map(([k, t]) => `<button type="button" role="radio" data-mode="${k}" aria-checked="${k === sw.mode}">${t}</button>`).join('')}</div>`;
    const use = tl.filter(([k]) => !(m.id === 'graphite' && sw.mode !== 'cell') && !(k === 'angle' && m.arc && !m.arc[sw.mode || 'a']));
    if (done && use.length) h += `<div class="sw" role="group" aria-label="标在图上">${use.map(([k, t]) => `<button type="button" data-sw="${k}" aria-pressed="${!!sw.on[k]}">${t}</button>`).join('')}</div>`;
    if (done) h += `<div class="live" aria-live="polite">${live()}</div>`; el.innerHTML = h; if (done && m.lig) levels(); 
  }
  const shares = (c, e, k) => { const n = {}; C.inCell(c).forEach(a => { if (a.el === e && a.kind === k) { const f = Dr.FR(a.share); n[f] = (n[f] || 0) + 1; } }); return Object.keys(n).map(f => `${n[f]} × ${f}`).join(' ＋ '); };   // 菱形柱的角有宽有窄，份额不一样，分开写
  /* 图下面那一行：随模式变 */
  function live() {
    const m = cur, on = sw.on;
    if (m.g === 'cry') {
      const c = C.cry(m.id), io = e => Dr.ionOf(m, e);
      if (sw.mode === 'near') { const at = sw.at || m.c0, el = C.inCell(c).find(a => Dr.near2(a.f) === Dr.near2(at)).el, N = C.near(c, at), sh = { 3: '，围成平面三角形', 4: '，围成正四面体', 6: '，围成正八面体', 8: '，围成立方体' }[N.list.length] || ''; return `<p>中心是 ${io(el)}，离它最近的 ${io(N.list[0].el)} 有 <b>${N.list.length}</b> 个，都是 ${Math.round(N.d)} pm${sh}。点别的${m.id === 'dryice' ? '分子' : '球'}，换它当中心。</p>`; }
      if (sw.mode === 'count') { const T = C.tally(c), rows = []; for (const e in T) for (const k of ['顶点', '棱上', '面上', '体内']) { const b = T[e].by[k]; if (b) rows.push([e, k, b]); } return `<div class="ty">${rows.map(([e, k, b]) => `<button type="button" data-hot="${e}${k}" aria-pressed="${sw.hot === e + k}"><span>${io(e)} ${k}</span><span>${k === '体内' ? `${b.n} 个，整个算` : shares(c, e, k)}</span><b>${+b.sum.toFixed(3)}</b></button>`).join('')}<p>一个晶胞里有 ${Object.keys(T).map(e => `${Math.round(T[e].sum)} 个 ${io(e)}`).join('、')}。<button class="txt" type="button" data-join>${sw.joined ? '放回晶胞' : '拼成整球'}</button></p></div>`; }
      if (sw.mode === 'pack') return `<p>${m.id === 'fcc' ? '顺着体对角线看，密排层按 A、B、C 三层一轮回叠。' : m.id === 'hcp' ? '密排层按 A、B 两层一轮回叠，第三层正对着第一层。' : m.ion ? '按离子半径画成互相挨着的硬球。' : '按原子半径画成互相挨着的硬球。'}${m.ion ? '' : `空间利用率 ${(C.fill(c) * 100).toFixed(2)}%。`}</p>`;
      return m.id === 'graphite' ? '<p>三层碳原子，竖着的细框是一个晶胞。</p>' : m.id === 'hcp' ? '<p>实线的菱形柱是一个晶胞，三个拼成虚线的六棱柱。</p>' : m.id === 'dryice' ? '<p>每个 CO₂ 的碳占着顶点或面心，四种位置的分子各朝一条体对角线。</p>' : '';
    }
    if (m.g === 'mol') { if (on.dip) { const z = C.len(C.dipole(C.MOL[m.id]()).sum) > .15; return `<p>箭头从正端指向负端。${z ? '加起来不是零，有极性' : m.id === 'i3' ? '三个都是碘，键没有极性' : m.id === 'c60' ? '全是碳，键没有极性' : '加起来正好是零，没有极性'}${z && m.mu ? `，实测偶极矩 ${m.mu}` : ''}。${z && C.MOL[m.id]().lone.length ? '孤对的贡献没有画。' : ''}</p>`; } if (on.five) return '<p>红的是 12 个五边形，彼此不挨着，中间隔着六边形。</p>'; if (on.pi) return '<p>瓣上的 ＋、− 是波函数的符号，同号的一侧才重叠成键。</p>'; if (on.lone) return '<p>带两个点的瓣是孤对电子，只算电子对，不算进分子的形状。</p>'; return ''; }
    if (m.g === 'orb') { if (C.HYB[m.id]) return on.one ? '<p>一个杂化轨道的角度分布：大瓣为正，拿去成键；小瓣为负。</p>' : `<p>${on.p ? '剩下的 p 轨道也画上了。' : ''}一起画的时候瓣画瘦了，免得互相挡住，小瓣也省了。</p>`; if (on.cloud) return m.id === '2s' ? '<p>这是从正中切出的一片。核跟前一小团，外面一大圈，中间空着的红圈是节面，r = 2a₀。</p>' : '<p>点越密，电子在那里出现的概率越大。电子云是波函数的平方，没有正负。</p>'; if (on.nodes) return '<p>红线围着的面上，波函数等于零。</p>'; return `<p>角度分布图，只说朝哪边，不说离核多远。${m.pick ? '' : 's 轨道朝哪边都一样，全是正号。'}</p>`; }
    if (m.lig) { const g = C.gap(sw.pick, m.lig === 'oct' ? C.OCT : C.TET); return `<canvas class="lv" role="img" aria-label="d 轨道的能级分裂图"></canvas><p>${ON[sw.pick]} ${g < 1 ? '的瓣正对着配体' : `离最近的配体 ${Dr.deg(g)}`}，能量${(m.lig === 'oct') === (g < 1) && m.lig === 'oct' || m.lig === 'tet' && g < 40 ? '升高' : '降低'}。</p>`; }
    if (sw.mode === 'over') return '<p>球棍是它，红线是镜像里的 en。六个配位原子都对上了，en 却搭在不同的地方。</p>'; if (sw.mode === 'pair') return '<p>左边转，右边跟着镜子里的样子转。</p>'; return '';
  }
  function levels() {                                                        // 能级图：球形场一条线，八面体（四面体）场分成两组
    const cv = $('.lv', page); if (!cv) return; const w = Math.min(520, cv.parentElement.clientWidth), h = 172, g = Ink.fit(cv, w, h), K = Ink.C, oct = cur.lig === 'oct', T = (s, x, y, a = 'left', c = K.ink, z = 15, b = 400) => Dr.text(g, s, x, y, z, c, null, b, a), y0 = 92, u = 104, hi = oct ? ['dz2', 'dx2y2'] : ['dxy', 'dxz', 'dyz'], lo = oct ? ['dxy', 'dxz', 'dyz'] : ['dz2', 'dx2y2'], yh = y0 - (oct ? .6 : .4) * u, yl = y0 + (oct ? .4 : .6) * u, x1 = w * .36, x2 = w - (w < 380 ? 92 : 120), sp = { dz2: 'z²', dx2y2: 'x²−y²', dxy: 'xy', dxz: 'xz', dyz: 'yz' };
    Ink.line(g, w, h, q => { q.fillStyle = Ink.css(K.ink); const { path } = Glass; for (let i = 0; i < 5; i++) Ink.pen(q, path().M(8 + i * (x1 - 30) / 5, y0).L(8 + i * (x1 - 30) / 5 + (x1 - 30) / 5 - 5, y0), { w: 2, seed: i }); for (const [l, y] of [[hi, yh], [lo, yl]]) { const s = (x2 - x1 - 8) / 3; l.forEach((o, i) => Ink.pen(q, path().M(x1 + 8 + i * s, y).L(x1 + 8 + i * s + s - 6, y), { w: o === sw.pick ? 5 : 2.2, seed: i + 9 })); Ink.pen(q, path().M(x1 - 20, y0).L(x1 + 4, y), { w: .9, cut: [[.2, .32], [.5, .62], [.8, .9]], seed: 3 }); } });
    const s = (x2 - x1 - 8) / 3; for (const [l, y, up] of [[hi, yh, 1], [lo, yl, 0]]) l.forEach((o, i) => T(sp[o], x1 + 8 + i * s + (s - 6) / 2, y + (up ? -13 : 14), 'center', o === sw.pick ? K.red : K.ink, 14, o === sw.pick ? 700 : 400));
    T('球形场', 8 + (x1 - 30) / 2, y0 + 16, 'center', K.ink2, 14);
    const sub = (a, b, tail, x, y) => { T(a, x, y, 'left', K.ink, 17, 700); let q = x + g.measureText(a).width; T(b, q, y + 5, 'left', K.ink, 13, 700); q += g.measureText(b).width; T(tail, q + 6, y, 'left', K.ink, 15); q += 6 + g.measureText(tail).width; T(oct ? 'o' : 't', q, y + 5, 'left', K.ink, 13); };
    if (oct) { sub('e', 'g', '＋0.6Δ', x2 + 6, yh); sub('t', '2g', '−0.4Δ', x2 + 6, yl); } else { sub('t', '2', '＋0.4Δ', x2 + 6, yh); sub('e', '', '−0.6Δ', x2 + 6, yl); }
  }

  function ask() {
    const m = cur, el = $('.q', page), a = st.a[m.id];
    if (a == null) { el.innerHTML = `<h2>${fine(m.q)}</h2><div class="opts${m.o.some(x => x.length > 8) ? ' one' : m.o.length === 4 ? ' four' : ''}">${m.o.map((t, i) => `<button class="box-b" type="button" data-o="${i}"><span>${fine(t)}</span></button>`).join('')}</div><button class="txt" type="button" data-skip>不猜，直接看</button>`; return; }
    const ok = a === m.a, said = a >= 0 && a < m.o.length; el.innerHTML = `<div class="ver" aria-live="polite"><p class="vd">${said ? `<span class="${ok ? 'green' : 'red'}"><canvas data-icon="${ok ? 'check' : 'cross'}"></canvas></span>` : ''}<b>${ok ? `${fine(m.o[m.a])}，猜对了` : said ? `是${sep(m.o[m.a])}，你猜的是${sep(m.o[a])}` : fine(m.o[m.a])}</b></p><p class="dim">${fine(m.q)}</p><p>${fine(m.w)}</p>${m.x ? `<p class="dim">${esc(m.x)}</p>` : ''}<div class="chips">${App.chips(m.n)}</div></div>${facts(m)}${m.cmp ? '<section class="rad"><h3>离核多远</h3><canvas role="img" aria-label="径向分布曲线"></canvas><p class="dim"></p></section>' : ''}<button class="txt again" type="button" data-again>擦掉，重新猜</button>`; radial(); Ink.icons(el);
  }
  const fine = s => esc(s).replace(/d\(?x²−y²\)?/g, ON.dx2y2).replace(/dz²/g, ON.dz2).replace(/d(xy|xz|yz)/g, 'd<sub>$1</sub>').replace(/e_g/g, 'e<sub>g</sub>').replace(/t₂g/g, 't<sub>2g</sub>');   // 轨道的下标
  const sep = s => /^[\da-zA-Z−]/.test(s) ? ' ' + fine(s) : `“${fine(s)}”`;
  function facts(m) {
    const R = [], row = (k, v) => R.push(`<dt>${k}</dt><dd>${v}</dd>`);
    if (m.g === 'mol') {
      const g = C.MOL[m.id](), P = g.atoms; if (m.c) { const [A, L, z = 0] = m.c, v = C.vsepr(A, L, z), VE = v.e - L.filter(x => x !== 'O').length + z, k = L.filter(x => x !== 'O').length; row('电子对', `(${VE}＋${k}${z ? z > 0 ? '−' + z : '＋' + -z : ''})/2 = ${v.pairs} 对${v.lone ? `，其中 ${v.lone} 对孤对` : '，没有孤对'}`); row('形状', m.sh); row('杂化', ['', '', 'sp', 'sp²', 'sp³', 'sp³d', 'sp³d²'][v.pairs] + (v.lone ? '，不等性' : '')); } else { if (m.sh) row('形状', m.sh); row('杂化', m.hy); }
      const S = new Map(); g.bonds.forEach(b => { const e = [P[b.a].el, P[b.b].el].join(['–', '–', '=', '≡'][b.n || 1]), d = Math.round(C.dist(P[b.a].p, P[b.b].p)); S.set(e + d, `${e} ${d} pm`); }); row('键长', [...S.values()].join('，'));
    } else if (C.HYB[m.id]) { if (m.s) row('s 成分', `每个轨道 ${m.s}`); row('例子', m.eg); }
    else if (m.g === 'orb') { const n = +m.id[0], l = 'spd'.indexOf(m.id[1]); row('球形节面', `n−l−1 = ${n - l - 1} 个`); row('过核节面', `l = ${l} 个`); row('这样的轨道', `2l＋1 = ${2 * l + 1} 个`); }
    else if (m.g === 'cry') {
      const c = C.cry(m.id), rho = C.density(c), hexa = !!c.c, pm = x => String(+x.toFixed(1)), cm = x => Math.abs(x - Math.round(x)) < .1 ? (x / 100).toFixed(2) : (x / 100).toFixed(3), un = m.ion || m.id === 'dryice' ? App.f(m.f) : { Po: 'Po', Fe: 'Fe', Cu: 'Cu', Mg: 'Mg', C: 'C' }[m.f];
      row('晶胞', hexa ? `a = ${pm(c.a)} pm，c = ${pm(c.c)} pm` : `a = ${pm(c.a)} pm`); row('里面有', `${c.z} 个 ${un}`); if (!m.ion && !['diamond', 'graphite', 'dryice'].includes(m.id)) row('空间利用率', (C.fill(c) * 100).toFixed(2) + '%'); if (m.rr) row('半径比', `${m.rr[3] || `${c.r[m.rr[0]]}/${c.r[m.rr[1]]} = ${(c.r[m.rr[0]] / c.r[m.rr[1]]).toFixed(2)}`}，${m.rr[2]}`);
      row('密度', `<span class="calc"><span class="fr"><span>${c.z} × ${c.M}</span><span>6.022×10<sup>23</sup> × ${hexa ? `${(C.vol(c) / 1e6).toFixed(1)}×10<sup>−24</sup>` : `(${cm(c.a)}×10<sup>−8</sup>)<sup>3</sup>`}</span></span> <span class="nw">= ${rho.toFixed(2)} g·cm<sup>−3</sup></span></span>`);
    } else if (m.lig) { row('重心不变', m.lig === 'oct' ? '2×0.6 − 3×0.4 = 0' : '3×0.4 − 2×0.6 = 0'); row('分裂能', m.lig === 'oct' ? '记作 Δ<sub>o</sub>' : 'Δ<sub>t</sub> ≈ 4/9 Δ<sub>o</sub>，几乎都是高自旋'); }
    else { const b = C.CX[m.key], k = Object.keys(b)[0], g = b[k](); row('配位数', g.don.length); row('杂化', m.hy); }
    return `<dl class="fact">${R.join('')}</dl>`;
  }
  /* 径向分布：主角粗线，同层的拿来比的用虚线，名字直接写在峰边上 */
  function radial() {
    const m = cur, cv = $('.rad canvas', page); if (!cv) return; const w = Math.min(560, cv.parentElement.clientWidth), h = 212, X = m.id === '1s' ? 5 : m.id[0] === '2' ? 14 : 26, all = [m.id, ...m.cmp], mx = Math.max(...all.flatMap(o => C.peaks(o).map(r => C.D(o, r)))) * 1.18, g = Ink.fit(cv, w, h), A = Ink.axes(g, { x: 14, y: 26, w: w - 40, h: h - 72, xr: [0, X], yr: [0, mx], xs: m.id === '1s' ? 1 : m.id[0] === '2' ? 2 : 3, xl: 'r / a₀', yl: '径向分布函数 D(r)' }), K = Ink.C;
    all.slice().reverse().forEach(o => { const me = o === m.id, pts = []; for (let i = 0; i <= 160; i++) { const r = i / 160 * X; pts.push([A.x(r), A.y(C.D(o, r))]); } Ink.curve(g, pts, { w: me ? 2.8 : 1.5, dash: !me, seed: o.charCodeAt(1) }); });
    const pk = C.peaks(m.id), used = []; pk.forEach(r => { const x = A.x(r), y = A.y(C.D(m.id, r)); g.fillStyle = Ink.css(K.red); Dr.line(g, x, y + 4, x, A.y(0), 1.4, 4); g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); Dr.text(g, r === 1 ? 'a₀' : r.toFixed(r % 1 ? 2 : 0) + ' a₀', x + 8, y - 9, 15, K.red, K.paper, 700, 'left'); used.push(x); });
    m.cmp.forEach((o, i) => { const r = C.peaks(o).pop(), x = A.x(r) + (o === '3p' ? 4 : 14), y = A.y(C.D(o, r)) - (o === '3p' ? 12 : o === '2s' ? 14 : 8); Dr.text(g, o, x + (o === '3s' ? 14 : 0), y, 15, K.ink, K.paper, 400, 'left'); });
    $('.rad p', page).innerHTML = m.id === '1s' ? '曲线越高，在那个距离上找到电子的机会越大。电子在 a₀ 的球面以内只有 32%。' : m.id === '2s' ? '2s 在核跟前还有一个小峰，2p（虚线）没有。这叫钻穿，在有好几个电子的原子里，2s 的能量因此比 2p 低。' : m.id === '2p' ? '只有一个峰，在 4a₀，和玻尔算的第二层半径一样。虚线是 2s。' : '3d 只有一个峰，在 9a₀。虚线是 3p 和 3s，它们在里面还有小峰，钻得更深。';
  }

  function answer(i) {
    const m = cur; if (st.a[m.id] != null) return; st.a[m.id] = i; const go = m.go || {}; for (const k in go) if (k !== 'mode') sw.on[k] = 1; if (go.mode) sw.mode = go.mode; if (m.lig) sw.on.gap = 1; save();
    const was = view.S.sc, cam0 = view.S.cam.m; ctl(); ask(); view.S.set(scene(), true); if (!view.turned) view.S.home(m.g === 'mol' ? 0 : 260); keepV();
    if (was.loose) { const to = view.S.sc, S = view.S, cam1 = S.cam.m; S.anim(620, k => { S.cam.m = k >= 1 ? cam1 : Dr.ortho(cam0.map((q, i) => q.map((x, j) => x + (cam1[i][j] - x) * k))); S.sc = k >= 1 ? cur === m ? scene() : to : { ...to, sticks: [], lobes: [], notes: [], lines: [], R: was.R + (to.R - was.R) * k, c: C.mul(to.c, k), balls: to.balls.map((b, i) => ({ ...b, r: was.balls[i].r + (b.r - was.balls[i].r) * k, p: C.add(C.mul(was.balls[i].p, 1 - k), C.mul(b.p, k)) })) }; }, null, 1); }
  }
  function pickBall(b) {
    if (!b || !cur || cur.g !== 'cry' || st.a[cur.id] == null || sw.mode !== 'near' || !b.f || b.me) return; const c = C.cry(cur.id), f = b.f.map(x => { let y = x - Math.floor(x + 1e-6); return y; }), all = C.inCell(c), hit = all.find(a => Dr.near2(a.f) === Dr.near2(b.f)) || all.find(a => Dr.near2(a.f) === Dr.near2(f)); if (!hit) return; sw.at = hit.f; refresh(); live2();
  }
  const live2 = () => { const el = $('.live', page); if (el) { el.innerHTML = live(); if (cur.lig) levels(); } };
  function click(e) {
    const q = s => e.target.closest(s); let b;
    if ((b = q('[data-jump]'))) { const s = $(`section[data-g="${b.dataset.jump}"]`, list); scrollTo({ top: s.getBoundingClientRect().top + scrollY - 8, behavior: Ink.still ? 'auto' : 'smooth' }); return; }
    if (q('[data-all]')) return App.go('model'); if (!cur || page.hidden) return;
    if ((b = q('[data-o]'))) return answer(+b.dataset.o); if (q('[data-skip]')) return answer(-1); if (q('[data-home]')) return view.S.home(300);
    if (q('[data-again]')) { delete st.a[cur.id]; delete st.v[cur.id]; save(); start(cur); view.S.t = 0; view.turned = false; ctl(); ask(); view.S.set(scene()); $('[data-home]', page).hidden = true; const y = $('.stage', page).getBoundingClientRect().top; if (y < 0) scrollBy(0, y - 60); return; }
    if ((b = q('[data-pick]'))) { if (sw.pick === b.dataset.pick) return; sw.pick = b.dataset.pick; $$('[data-pick]', page).forEach(x => x.setAttribute('aria-checked', x === b)); refresh(); if (st.a[cur.id] != null) live2(); return; }
    if ((b = q('[data-mode]'))) { if (sw.mode === b.dataset.mode) return; sw.mode = b.dataset.mode; sw.hot = null; sw.joined = false; view.S.stop(); view.S.t = 0; view.S.cam.z = 1; ctl(); const k = $(`[data-mode="${sw.mode}"]`, page); if (k) k.focus({ preventScroll: true }); if (!view.turned) { view.S.set(scene()); keepV(); } else refresh(); return; }
    if ((b = q('[data-sw]'))) { const k = b.dataset.sw, on = !sw.on[k]; sw.on[k] = on ? 1 : 0; if (on) (EXCL[k] || []).forEach(x => { sw.on[x] = 0; }); $$('[data-sw]', page).forEach(x => x.setAttribute('aria-pressed', !!sw.on[x.dataset.sw])); refresh(); live2(); return; }
    if ((b = q('[data-hot]'))) { sw.hot = sw.hot === b.dataset.hot ? null : b.dataset.hot; $$('[data-hot]', page).forEach(x => x.setAttribute('aria-pressed', x.dataset.hot === sw.hot)); if (sw.joined) join(false); view.S.sc.hot = sw.hot; view.S.kick(); return; }
    if (q('[data-join]')) join(!sw.joined);
  }
  function join(on) { if (on) { const t = $('.tip', page); if (t) t.hidden = true; } sw.joined = on; sw.hot = on ? null : sw.hot; $$('[data-hot]', page).forEach(x => x.setAttribute('aria-pressed', x.dataset.hot === sw.hot)); view.S.sc.hot = sw.hot; const b = $('[data-join]', page); if (b) b.textContent = on ? '放回晶胞' : '拼成整球'; const a = view.S.t, z = on ? 1 : 0; view.S.cam.z = 1; view.S.anim(900 * Math.abs(z - a) + 1, k => { view.S.t = a + (z - a) * k; }, null, 1); }

  /* ---------- 接到壳子上 ---------- */
  App.screen('model', {
    mount(el) { root = el; list = document.createElement('div'); list.className = 'ml'; page = document.createElement('div'); page.className = 'mp'; page.hidden = true; const h = document.createElement('div'); h.className = 'lh'; h.append(App.bar({ back: 1, title: '立体模型' })); root.append(h, list, page); root.addEventListener('click', click); },
    enter(arg, { again }) {
      const m = Object.prototype.hasOwnProperty.call(BY, arg) ? BY[arg] : null; if (hero) hero.stop(); if (view) view.S.stop();
      if (m) { list.hidden = $('.lh', root).hidden = true; page.hidden = false; queue = []; if (io) io.disconnect(); if (!(cur === m && again && page.firstChild)) open(m); return; }
      page.hidden = true; list.hidden = $('.lh', root).hidden = false; cur = null; buildList(arg ? '没有这个模型，下面是全部。' : '');
    },
    leave() { if (view) view.S.stop(); if (hero) hero.stop(); queue = []; cancelAnimationFrame(qraf); qraf = 0; if (io) io.disconnect(); keepV(); flush(); },
    ink() { Dr.clear(); if (!page.hidden && cur) { size(); view.S.set(scene(), true); view.S.now(); if (st.a[cur.id] != null) { if (cur.lig) levels(); radial(); } } else if (!list.hidden && hero) { sizeHero(); observe(); marks(); } }
  });
  window.ModelScreen = { get stage() { return page && !page.hidden && view ? view.S : hero; }, get queue() { return queue.length; } };
})();
