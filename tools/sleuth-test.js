/* 盲样侦探的检查。
   node tools/sleuth-test.js [关,关…|all] [每关几份，默认 200] [每关抽几份连报告一起对，默认 12]
   每一关按种子配出若干份样品，让照书上方案做的机器人只看现象去认：
   1. 机器人用到的试剂全在这一关的架子上；2. 每种离子都认对；3. 中途没有做不下去的步骤；
   4. 抽几份把“对报告”也跑一遍，标准做法的现象应当把别的可能全部排除；
   5. 同一个种子配两次是同一份。另有几条学生常犯的错，核对报告里指的是不是那一步。
   有一条不过就以 1 退出。 */
'use strict';
const path = require('path'), os = require('os'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const A = path.join(__dirname, '../web/assets/');
const load = () => [require(A + 'chem.js')(require(A + 'chem-data.js')), require(A + 'sleuth.js')];
const drive = g => { let r; while (!(r = g.next()).done); return r.value; };
const plainOps = (L, P, B) => { const m = {}; L.items(P).forEach(x => { m[x] = P.lv === 'bottles' ? B.has[x] : B.has[x] ? 'y' : 'n'; }); return m; };

if (!isMainThread) {
  const [C, L] = load(), { lv, from, to, deep } = workerData, out = { lv, n: 0, bad: [], salts: 0, steps: 0, max: 0, sure: 0, deep: 0, combos: [], ms: 0 };
  for (let i = from; i < to; i++) {
    const seed = lv === 'daily' ? L.daily(new Date(Date.UTC(2026, 11, 22) + i * 864e5).toISOString().slice(0, 10)) : { lv, seed: 'test-' + i }, t = Date.now(); let P;
    try { P = L.make(C, seed.lv, seed.seed); } catch (e) { out.bad.push(`${seed.seed} 配不出：${e.message}`); continue; } const kit = L.lvOf(P.lv).kit; out.n++; out.salts += P.salt;
    const B = L.book(C, P); out.steps += B.ops.length; out.max = Math.max(out.max, B.ops.length); const name = P.lv === 'bottles' ? P.jars.map(j => j.id).join() : P.truth.join('+') || '空'; out.combos.push(P.lv === 'bottles' ? P.names.join() : name);
    if (B.err) out.bad.push(`${seed.seed} ${name} 做不下去：${B.err}`);
    const extra = B.ops.filter(o => o[0] === '+' && !kit.includes(o[2]) || o[0] === 'pap' && !(L.lvOf(P.lv).pap || []).includes(o[2])); if (extra.length) out.bad.push(`${seed.seed} 用了架子上没有的 ${extra.map(o => o[2])}`);
    const wrong = L.items(P).filter(x => (P.lv === 'bottles' ? B.has[x] : !!B.has[x]) !== L.truthOf(P, x)); if (wrong.length) out.bad.push(`${seed.seed} ${name} 认错 ${wrong}`);
    if (i % 25 === 0 && JSON.stringify(L.make(C, seed.lv, seed.seed)) !== JSON.stringify(P)) out.bad.push(seed.seed + ' 两次配的不一样');
    if (i < deep) { const J = drive(L.judge(C, P, B.ops, plainOps(L, P, B))); out.deep++; if (J.n !== J.of || J.sure !== J.of) out.bad.push(`${seed.seed} ${name} 标准做法证据不够：${J.rows.filter(r => !r.dec || !r.ok).map(r => r.x)}，剩 ${J.left} 种可能`); else out.sure++; }
    out.ms += Date.now() - t;
  }
  parentPort.postMessage(out);
} else {
  const [C, L] = load(), want = !process.argv[2] || process.argv[2] === 'all' ? L.LV.map(l => l.id).concat('daily') : process.argv[2].split(','), N = +process.argv[3] || 200, deep = process.argv[4] == null ? 12 : +process.argv[4], cores = Math.max(1, Math.min(4, os.cpus().length));
  const jobs = []; want.forEach(lv => { const size = Math.ceil(N / 8); for (let a = 0; a < N; a += size) jobs.push({ lv, from: a, to: Math.min(N, a + size), deep }); });
  const sum = {}; let bad = 0;
  const next = () => new Promise(done => { const j = jobs.shift(); if (!j) return done(); const w = new Worker(__filename, { workerData: j }); w.on('message', o => { const s = sum[o.lv] = sum[o.lv] || { n: 0, bad: [], salts: 0, steps: 0, max: 0, sure: 0, deep: 0, combos: [], ms: 0 }; for (const k in s) if (Array.isArray(s[k])) s[k].push(...o[k]); else s[k] = k === 'max' ? Math.max(s[k], o[k]) : s[k] + o[k]; }); w.on('error', e => { bad++; console.log('出错', j.lv, e.stack || e); }); w.on('exit', () => next().then(done)); });
  Promise.all(Array.from({ length: cores }, next)).then(() => {
    want.forEach(lv => { const s = sum[lv]; if (!s) { bad++; return console.log(lv, '没有结果'); } bad += s.bad.length; if (s.n < N) bad++; console.log(`${lv.padEnd(8)} ${s.n} 份（${new Set(s.combos).size} 种组合），认对 ${s.n - new Set(s.bad.map(b => b.split(' ')[0])).size}，重配 ${s.salts} 次，平均 ${(s.steps / s.n).toFixed(1)} 步、最多 ${s.max} 步，连报告对过 ${s.deep} 份、证据齐 ${s.sure}，平均 ${(s.ms / s.n) | 0} ms`); s.bad.slice(0, 8).forEach(b => console.log('   坏：' + b)); });
    // 学生常犯的错：[关, 有哪些离子, 步骤, 查哪种离子, 学生怎么标, 报告里应当出现的话]
    const fake = (lv, truth) => { const l = L.lvOf(lv), cand = l.pool.slice(), conc = {}; cand.forEach(x => { conc[x] = l.k[1] === 1 ? .1 : .05; }); return { lv, seed: 'x', kit: l.kit, pap: l.pap || [], cand, conc, truth, k: l.k, jars: [{ k: '样品', of: L.mixOf(truth, conc) }] }; };
    const cases = [
      ['full', ['Cu', 'Zn', 'NH4'], [['new', 0], ['+', 1, 'HCl', 'd'], ['+', 1, 'AgNO3', 'd']], 'Cl', 'y', /先加过稀盐酸，它自己就带 Cl/],
      ['full', ['Cu', 'Zn', 'NH4'], [['new', 0], ['+', 1, 'H2SO4', 'd'], ['+', 1, 'BaCl2', 'd']], 'SO4', 'y', /先加过稀硫酸，它自己就带 SO/],
      ['fe', ['Fe3', 'Co2'], [['new', 0], ['+', 1, 'KSCN', 'd']], 'Co2', 'n', /血红色把 Co²⁺ 的蓝色盖住/],
      ['anions', ['SO3', 'Cl'], [['new', 0], ['+', 1, 'BaCl2', 'd']], 'SO4', 'y', /没有先酸化/],
      ['anions', ['SO3', 'Cl'], [['new', 0], ['+', 1, 'H2SO4', 'm'], ['hot', 1], ['pap', 1, 'lime']], 'CO3', 'y', /变浑的是 SO₂/],
      ['ca', ['Na', 'K'], [['new', 0], ['fire', 1]], 'K', 'n', /钠的黄光盖住/], ['ca', ['Ba', 'Na'], [['new', 0], ['+', 1, 'NH42Ox', 'm']], 'Ca', 'y', /BaC₂O₄/],
      ['cu', ['Cu', 'Cd'], [['new', 0], ['+', 1, 'H2S', 'm']], 'Cd', 'n', /CuS 把黄色的 CdS 盖住/], ['anions', ['I', 'Br'], [['new', 0], ['+', 1, 'CCl4', 'd'], ['+', 1, 'H2SO4', 'd'], ['+', 1, 'Cl2', 'm']], 'Br', 'n', /继续加氯水/],
      ['cations', ['Pb', 'Fe3'], [['new', 0], ['+', 1, 'H2SO4', 'd']], 'Ba', 'y', /PbSO₄/], ['cation', ['Al'], [['new', 0], ['+', 1, 'NaOH', 'm'], ['+', 1, 'NaOH', 'm']], 'Al', 'n', /先加两滴/], ['fe', ['Mn2'], [['new', 0]], 'Mn2', 'n', /没有做过能认它的试验/]
    ]; let ok = 0;
    cases.forEach(([lv, tr, ops, x, m, re]) => { const J = drive(L.judge(C, fake(lv, tr), ops, { [x]: m })), r = J.rows.find(r => r.x === x); if (!r.ok && re.test(r.trap)) ok++; else { bad++; console.log(`   坏：${lv} ${tr} 查 ${x}，报告说“${r.trap}”`); } });
    console.log(`常犯的错 ${cases.length} 条，指对 ${ok} 条`); console.log(bad ? `有 ${bad} 处不过` : '全过'); process.exit(bad ? 1 : 0);
  });
}
