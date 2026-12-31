/* 滴定台的数值自测：node tools/titr-test.js
   每一行都拿书里印着的数字来对（src/s57 s58 s64 s77 s85）。tol 是允许差多少，一般是书上最后一位。 */
const T = require('../web/assets/titr.js'); let ok = 0, bad = 0;
const is = (name, got, want, tol = .0051) => { const g = Math.abs(got - want) <= tol; g ? ok++ : bad++; if (!g || process.argv[2] === '-v') console.log(g ? '  对' : '不对', name, '算得', +got.toFixed(4), '书上', want); };
const yes = (name, v) => { v ? ok++ : bad++; if (!v || process.argv[2] === '-v') console.log(v ? '  对' : '不对', name); };
const P = T.params, y = T.value, R = T.report, row = (id, p, vs, ws, tol) => vs.forEach((v, i) => is(`${id} V=${v}`, y(id, p, v), ws[i], tol));

// 5.7 强碱滴强酸
let p = P('naoh-hcl'); row('naoh-hcl', p, [0, 10, 18, 19.8, 19.98, 20, 20.02, 20.2, 22], [1.00, 1.48, 2.28, 3.30, 4.30, 7.00, 9.70, 10.70, 11.68]);
for (const [c, a, b] of [[1, 3.30, 10.70], [.1, 4.30, 9.70], [.01, 5.30, 8.70], [.001, 6.28, 7.72]]) { const r = R('naoh-hcl', P('naoh-hcl', { c, s: c })).sp[0]; is(`HCl ${c} 突跃下端`, r.lo, a); is(`HCl ${c} 突跃上端`, r.hi, b); }
{ const r = R('hcl-naoh', P('hcl-naoh')).sp[0]; is('HCl 滴 NaOH 突跃', r.lo, 9.70); is('HCl 滴 NaOH 突跃', r.hi, 4.30); }
is('甲基橙停在 4.4，0.1 mol/L', R('naoh-hcl', P('naoh-hcl', { ind: 'MO' })).err[0] * 100, -.08, .006); is('甲基橙停在 4.4，0.01 mol/L', R('naoh-hcl', P('naoh-hcl', { ind: 'MO', c: .01, s: .01 })).err[0] * 100, -.8, .06);
// 5.7 弱酸、弱碱
p = P('naoh-hac'); row('naoh-hac', p, [0, 10, 18, 19.8, 19.98, 20, 20.02, 20.2, 22], [2.88, 4.75, 5.71, 6.75, 7.75, 8.73, 9.70, 10.70, 11.68], .011);
const at = (id, p, want) => { let a = 0, b = 50; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; (y(id, p, m) >= want) === (y(id, p, 50) > y(id, p, 0)) ? b = m : a = m; } return (b / T.eq(id, p)[0] - 1) * 100; };
is('HCl 停在 pH 4', at('naoh-hcl', P('naoh-hcl'), 4), -.2, .006); is('HCl 停在 pH 9', at('naoh-hcl', P('naoh-hcl'), 9), .02, .003); is('HAc 停在 pH 9', at('naoh-hac', p, 9), .02, .006); is('HAc 停在 pH 6.2', at('naoh-hac', p, 6.2), -3.5, .06); is('HAc 停在 pH 7', at('naoh-hac', p, 7), -.56, .006);
{ const q = P('hcl-nh3'), r = R('hcl-nh3', q).sp[0]; is('氨水起点', y('hcl-nh3', q, 0), 11.12); is('氨 计量点', r.y, 5.27, .011); is('氨 突跃', r.lo, 6.25, .011); is('氨 突跃', r.hi, 4.30, .011); }
// cKa = 1e-8 时突跃约 0.3
{ const r = R('naoh-hac', P('naoh-hac', { pK: 7 })).sp[0]; is('cKa=1e-8 突跃宽', r.hi - r.lo, .3, .06); }
// 5.7 例 12，5.8
{ const r = R('naoh-h3po4', P('naoh-h3po4')); is('磷酸第一计量点', r.sp[0].y, 4.69, .03); is('磷酸第二计量点', r.sp[1].y, 9.74, .02); const q = P('naoh-h3po4'); is('磷酸第三计量点', y('naoh-h3po4', q, 60), 12.3, .06); is('磷酸 2.999→3.001', y('naoh-h3po4', q, 60.02) - y('naoh-h3po4', q, 59.98), .001, .0006); is('磷酸 酚酞早停', R('naoh-h3po4', P('naoh-h3po4', { ind: 'PP' })).err[0] * 100, -.8, .1); }
is('草酸 计量点', R('naoh-h2c2o4', P('naoh-h2c2o4', { s: .1 })).sp[0].y, 8.4, .06);
{ const r = R('hcl-na2co3', P('hcl-na2co3', { mm: [.1, 0, 0] })); is('碳酸钠第一计量点', r.sp[0].y, 8.31, .03); is('碳酸钠第二计量点', r.sp[1].y, 3.88, .06); { const q = P('hcl-na2co3', { mm: [.1, 0, 0] }); let a = 15, b = 25; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; y('hcl-na2co3', q, m) <= 8.108 ? b = m : a = m; } is('碳酸钠第一终点偏 0.2 pH 的误差', (b / 20 - 1) * 100, 1, .15); } is('V2=V1', T.eq('hcl-na2co3', P('hcl-na2co3', { mm: [.05, 0, 0] })).reduce((a, b) => b - 2 * a), 0, 1e-9); }
// 6.4 沉淀
p = P('agno3-cl', { cr: 0 }); row('agno3-cl', p, [10, 18, 19.8, 19.98, 20, 20.02, 20.2, 22], [8.27, 7.47, 6.45, 5.48, 4.88, 4.27, 3.30, 2.32], .0101);
for (const [c, w] of [[1, 3.15], [.01, .16]]) { const r = R('agno3-cl', P('agno3-cl', { c, s: c, cr: 0 })).sp[0]; is(`AgCl ${c} 突跃宽`, r.lo - r.hi, w, .011); }
{ const q = P('agno3-cl', { pH: 9 }); let a = 19, b = 21; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; T.state('agno3-cl', q, m).brick > 1e-9 ? b = m : a = m; } is('莫尔法 Ag2CrO4 刚出现 pAg', y('agno3-cl', q, b), 4.82, .011); is('计量点 pAg', y('agno3-cl', q, 20), 4.88); is('莫尔法误差', (b / 20 - 1) * 100, .006, .002); yes('看得见要多滴，误差在万分之几', R('agno3-cl', q).err[0] > 0 && R('agno3-cl', q).err[0] < 1e-3); }
yes('莫尔法 pH 4 终点推迟', R('agno3-cl', P('agno3-cl', { pH: 4 })).err[0] > 3e-3); yes('莫尔法 pH 12 先出氧化银', T.state('agno3-cl', P('agno3-cl', { pH: 12 }), 20.1).brown > 0);
yes('佛尔哈德直接滴定误差小于 0.1%', Math.abs(R('scn-ag', P('scn-ag')).err[0]) < 1e-3); yes('不包氯化银，硫氰酸铵多耗', R('scn-cl', P('scn-cl')).err[0] > 3e-3); yes('加硝基苯后误差小', Math.abs(R('scn-cl', P('scn-cl', { oil: 1 })).err[0]) < 1.5e-3);
// 8.5 配位
[23.64, 18.01, 13.51, 10.60, 8.44, 6.45, 4.65, 3.32, 2.27, 1.28, .45, .07, .01, 0].forEach((w, i) => is(`lgαY pH ${i}`, T.lgAlphaY(i), w, .0101));
p = P('edta-ca', { pH: 10, ind: 'EBT' }); row('edta-ca', p, [0, 10, 18, 19.8, 19.98, 20, 20.02, 20.2, 22, 40], [1.70, 2.18, 2.98, 4.00, 5.00, 6.12, 7.24, 8.24, 9.24, 10.24], .0101);
is('铬黑 T 滴钙误差', R('edta-ca', p).err[0] * 100, -1.6, .06); { const q = P('edta-mg'), r = R('edta-mg', q); is('镁计量点', r.sp[0].y, 5.125, .006); is('铬黑 T 变色点 pMg', T.pMep('edta-mg', q), 5.39, .006); is('铬黑 T 滴镁误差', r.err[0] * 100, .097, .006); }
is('硬度终点误差', R('edta-hard', P('edta-hard', { V0: 100, mm: [1.015e-3, 4.05e-4], c: .01 })).err[0] * 100, -.3, .06); yes('锌 pH 5.5 二甲酚橙误差小于 0.1%', Math.abs(R('edta-zn', P('edta-zn')).err[0]) < 1e-3); yes('锌 pH 10 铬黑 T 误差小于 0.1%', Math.abs(R('edta-zn', P('edta-zn', { pH: 10, ind: 'EBT' })).err[0]) < 1e-3);
// 7.7 氧化还原
p = P('ce-fe'); row('ce-fe', p, [2, 10, 18, 19.8, 19.98, 20, 20.02, 20.2, 22, 40], [.62, .68, .74, .80, .86, 1.06, 1.26, 1.32, 1.38, 1.44], .0051);
is('铈滴铁用二苯胺磺酸钠', R('ce-fe', P('ce-fe', { ind: 'DPS' })).err[0] * 100, -.2, .02); { const r = R('kmno4-fe', P('kmno4-fe')).sp[0]; is('高锰酸钾滴铁', r.lo, .86); is('高锰酸钾滴铁', r.hi, 1.41); is('高锰酸钾滴铁计量点', r.y, 1.32); is('自身指示剂误差可略', R('kmno4-fe', P('kmno4-fe')).err[0] * 100, 0, .03); }
{ const a = R('k2cr2o7-fe', P('k2cr2o7-fe')), b = R('k2cr2o7-fe', P('k2cr2o7-fe', { acid: 1 })); is('重铬酸钾 下端', a.sp[0].lo, .88); is('重铬酸钾 加磷酸下端', b.sp[0].lo, .69); is('重铬酸钾 上端', a.sp[0].hi, .985, .002); is('重铬酸钾 计量点', a.sp[0].y, .97); is('重铬酸钾 加磷酸计量点', b.sp[0].y, .94); is('不加磷酸误差', a.err[0] * 100, -.43, .01); is('加磷酸误差', b.err[0] * 100, 0, .01); }
{ const r = R('na2s2o3-i2', P('na2s2o3-i2')); yes('碘量法计量点 E 在两个电对之间', r.sp[0].y > .08 && r.sp[0].y < .54); is('淀粉终点误差', r.err[0] * 100, 0, .05); is('碘量法 半程 E 约等于碘电对', y('na2s2o3-i2', P('na2s2o3-i2'), 5), .5355, .06); }
yes('草酸 计量点在 20 mL', Math.abs(T.eq('kmno4-c2o4', P('kmno4-c2o4'))[0] - 20) < 1e-9);
// 每一种：全程单调、有限；颜色算得出来；终点颜色前后真的不同
const C = require('../web/assets/chem.js')(require('../web/assets/chem-data.js')); let t0 = Date.now();
for (const id in T.KIND) { const k = T.KIND[id], q = P(id), top = Math.min(50, T.eq(id, q).pop() * 1.5); let was = y(id, q, .01), dir = 0, mono = true, fin = true; for (let v = .1; v <= top; v += .1) { const u = y(id, q, v), d = u - was; if (!isFinite(u)) fin = false; if (Math.abs(d) > 1e-9) { if (dir && Math.sign(d) !== dir) mono = false; dir = Math.sign(d); } was = u; } yes(id + ' 单调', mono); yes(id + ' 有限', fin);
  const r = R(id, q), e = r.ep[0], d = { free: 1, starch: 1, mno4: 0 }, a = T.color(C, T.look(id, q, Math.max(0, e - .4), d).b), b = T.color(C, T.look(id, q, e + .1, id === 'kmno4-c2o4' ? { mno4: 4e-5 } : d).b), g = x => x.rgb.map(v => 255 + (v - 255) * x.a), ga = g(a), gb = g(b); yes(`${id} 终点前后颜色差 ${ga.map(Math.round)} → ${gb.map(Math.round)}`, id === 'agno3-cl' || Math.hypot(...ga.map((v, i) => v - gb[i])) > 25);
  if (process.argv[2] === '-v') console.log('     ', k.t, '计量点', r.sp.map(s => `${s.V.toFixed(2)} mL ${s.lo.toFixed(2)}→${s.y.toFixed(2)}→${s.hi.toFixed(2)}`).join('；'), '终点', r.ep.map(v => v.toFixed(2)).join('、'), '误差', r.err.map(v => (v * 100).toFixed(3) + '%').join('、')); }
console.log(`${ok} 对，${bad} 不对，全程曲线用时 ${Date.now() - t0} ms`); process.exit(bad ? 1 : 0);
