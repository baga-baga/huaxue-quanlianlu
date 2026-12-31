// node tools/chem/missions-test.js [关 id …] [-v]   每一关按自己附的做法真跑一遍：开局不能已经过关，做完必须过关，用到的试剂必须在限定的几瓶里，站和试剂都要还在。
const path = require('path'), R = path.resolve(__dirname, '../..'), C = require(R + '/web/assets/chem.js')(require(R + '/web/assets/chem-data.js')), M = require(R + '/web/assets/lab-m.js');
global.window = {}; require(R + '/docs/data/graph.js'); const G = window.GRAPH, a = process.argv.slice(2), v = a.includes('-v'), only = a.filter(x => x[0] !== '-'); let bad = 0, n = 0; const seen = new Set();
for (const m of M.missions) {
  if (only.length && !only.includes(m.id)) continue; n++; const err = []; if (seen.has(m.id)) err.push('id 重复'); seen.add(m.id); if (!/^[a-z0-9-]+$/.test(m.id)) err.push('id 只能用小写字母、数字、连字符');
  m.kit.concat((m.start || []).map(s => s[1])).forEach(id => { if (!C.reag(id)) err.push('没有试剂 ' + id); }); m.n.forEach(id => { if (!G.nodes[id]) err.push('没有站 ' + id); }); for (const s of m.sol) if (s[0] === '+' && !m.kit.includes(s[1])) err.push('做法用了架外的 ' + s[1]);
  let S = M.fresh(C), hist = []; const go = op => { const r = M.run(C, S, op); if (r.no) { err.push(M.opName(C, op) + '：' + r.no); return; } S = r.S; hist.push(M.brief(C, S, r.R, op)); if (v) console.log('   ', M.opName(C, op), '|', r.R.text, '|', r.R.pH && r.R.pH.toFixed(2), r.R.look.cn, r.R.look.solids.map(s => s.id).join(' '), '|', r.R.eqs.map(q => M.eqStr(C, q)).join(' ; ')); };
  if (!err.length) { (m.start || []).forEach(go); if (hist.length && M.judge(C, m, S, hist).ok) err.push('一开局就过关了'); const say = []; let early = -1; m.sol.forEach((op, i) => { go(op); const j = M.judge(C, m, S, hist); if (j.ok && early < 0) early = i; say.push(j.ok ? '过关' : j.say); }); if (!M.judge(C, m, S, hist).ok) err.push('做完没有过关：' + say[say.length - 1]); else if (v) console.log('   ', say.join(' → ')); }
  if (err.length) bad++; console.log(err.length ? '不过' : '过', m.id, m.t, err.join('；'));
}
console.log(`${n} 关，${n - bad} 关走得通`); process.exit(bad ? 1 : 0);
