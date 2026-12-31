/* node tools/chem/exps-test.js [file.json …] [show]   checks src/exps/*.json and prints what the bench says.
   One experiment: {"id":"cu-nh3", "t":"硫酸铜里滴氨水", "sec":"s104-ds-block", "n":["prop-copper-compounds"],
     "s":[["CuSO4",4],["NH3",0.3],["NH3",6,{"temp":80}]],            // reagent, mL (g for solids, drops as 0.05), options temp slow air
     "g":{"at":2,"q":"氨水继续加到过量会看到什么？","o":["沉淀越来越多","沉淀溶解，变成深蓝色","沉淀变黑"],"a":1},   // asked before step 2 (0-based); optional
     "say":"过量的氨把铜离子配走，剩下的铜离子不够让氢氧化铜留着。"}     // one sentence shown when finished; optional
   Rules checked: ids unique and in [a-z0-9-], section and stations exist, reagents on the shelf, at least one visible change, guess index valid. */
const fs = require('fs'), path = require('path'), vm = require('vm'), R = path.join(__dirname, '../..'); const { C, eq } = require('./pair.js');
const a = process.argv.slice(2), show = a.includes('show'), dir = R + '/src/exps/'; const files = a.filter(x => x.endsWith('.json')); const list = (files.length ? files : fs.readdirSync(dir).filter(f => f.endsWith('.json') && f[0] !== '_').map(f => dir + f));
const box = { window: {} }; vm.runInNewContext(fs.readFileSync(R + '/docs/data/graph.js', 'utf8'), box); const G = box.window.GRAPH, secs = new Set(G.sections.map(s => s.id)), ids = new Set(); let bad = 0, n = 0; const say = (x, m) => { bad++; console.log('BAD', x.id, m); };
for (const f of list) for (const x of JSON.parse(fs.readFileSync(f, 'utf8'))) {
  n++; if (!/^[a-z0-9-]{2,40}$/.test(x.id || '')) say(x, 'id'); if (ids.has(x.id)) say(x, 'id used twice'); ids.add(x.id); if (!x.t || x.t.length > 22) say(x, 'title missing or longer than 22'); if (!secs.has(x.sec)) say(x, 'unknown section ' + x.sec); if (!(x.n || []).length) say(x, 'no station'); (x.n || []).forEach(i => { if (!G.nodes[i]) say(x, 'unknown station ' + i); });
  if (x.g && !(x.g.o && x.g.o.length >= 2 && x.g.o.length <= 4 && x.g.a >= 0 && x.g.a < x.g.o.length && x.g.at >= 0 && x.g.at < x.s.length)) say(x, 'guess'); const v = C.vessel(), out = []; let seen = 0;
  for (const [i, m, o] of x.s) { if (!C.reag(i)) { say(x, 'no reagent ' + i); break; } let r; try { r = C.pour(v, i, m, o || {}); } catch (e) { say(x, 'engine: ' + e.message); break; } if (r.seen && r.seen.length || (r.eqs || []).length) seen++; out.push(`  + ${C.reag(i).nm} ${m}${o ? ' ' + JSON.stringify(o) : ''}: ${r.text}   ${(r.eqs || []).map(eq).join(' ; ')}`); }
  if (!seen) say(x, 'nothing to see'); if (show) console.log(`${x.id} ${x.t}\n${out.join('\n')}${x.g ? `\n  guess@${x.g.at}: ${x.g.q} → ${x.g.o[x.g.a]}` : ''}${x.say ? '\n  ' + x.say : ''}`);
}
console.log(`${n} experiments in ${list.length} files, ${bad} problems`); process.exit(bad ? 1 : 0);
