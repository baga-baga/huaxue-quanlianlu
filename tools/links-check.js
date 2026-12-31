/* node tools/links-check.js   站里写死的去处是不是都存在：解题模板、滴定台、盲样的关、书上的实验、互动图、立体模型、元素、节和站。
   从 web/assets/*.js 里把 '#xx-…' 和对照表抽出来，拿各屏自己的清单去对。有一条对不上就以 1 退出。 */
const fs = require('fs'), path = require('path'), vm = require('vm'), R = path.join(__dirname, '..'), A = R + '/web/assets/', rd = f => fs.readFileSync(A + f, 'utf8');
const b = { window: {} }; vm.runInNewContext(fs.readFileSync(R + '/docs/data/graph.js', 'utf8'), b); const G = b.window.GRAPH, nodes = new Set(Object.keys(G.nodes)), secs = new Set(G.sections.map(s => s.id)), wid = new Set(G.w.map(w => w[0]));
const Solve = require(A + 'solve.js'); global.Solve = Solve; require(A + 'solve-a.js'); require(A + 'solve-b.js'); const tpl = new Set(Solve.list().map(t => t.id));
const exps = new Set(fs.readdirSync(R + '/src/exps').filter(f => /^[^_].*\.json$/.test(f)).flatMap(f => JSON.parse(fs.readFileSync(R + '/src/exps/' + f, 'utf8')).map(x => x.id)));
const reag = new Set(require(A + 'chem-data.js').reagent.map ? require(A + 'chem-data.js').reagent.map(r => r.id) : []);
let bad = 0, n = 0; const no = (f, w, x) => { bad++; console.log(`${f}  ${w}  ${x}`); };
const kinds = { solve: tpl, 'lab-x': exps, 'rig-w': wid };
for (const f of fs.readdirSync(A).filter(f => /\.js$/.test(f))) { const s = rd(f);
  for (const m of s.matchAll(/['"`#](solve|lab-x|rig-w)-([a-z0-9]+(?:-[a-z0-9]+)*)(?=['"`\s|,;])/g)) { n++; if (!kinds[m[1]].has(m[2])) no(f, m[1], m[2]); }
  for (const m of s.matchAll(/(?<![\w-])((?:def|law|bor|emp|mod|thm|cor|prop|form|meth)(?:-[a-z0-9]+)+)(?![\w-]*\{)/g)) { n++; if (!nodes.has(m[1])) no(f, '站', m[1]); }
  for (const m of s.matchAll(/(?<![\w-])(s\d{2,3}-[a-z][a-z-]*[a-z])(?![\w-])/g)) { n++; if (!secs.has(m[1]) && !/-h\d|-q\d/.test(m[1])) no(f, '节', m[1]); } }
// 书里的小签（book.js 的 GO）和刷题的“怎么写步骤”（drill.js 的 STEP）
const ids = (f, re) => new Set([...rd(f).matchAll(re)].map(m => m[1])), own = { solve: tpl, titr: ids('titr.js', /(?:^|[\s,{])id: ?'([a-z0-9-]+)'|(?:^|[\s,{])'?([a-z][a-z0-9-]+)'?: ?\{ ?(?:t|nm|name)/gm), rig: new Set(['cell', 'syringe', 'clock', 'spectro', 'funnel']) };
const T9 = rd('titr.js'), S9 = rd('sleuth.js'), M9 = rd('model.js'), known = { titr: x => T9.includes(`'${x}'`) || new RegExp(`[\\s,{]${x}: ?[{\\[]`).test(T9), sleuth: x => S9.includes(`'${x}'`) || new RegExp(`[\\s,{]${x}: ?[{\\[]`).test(S9), model: x => M9.includes(`'${x}'`) || new RegExp(`[\\s,{]${x}: ?[{\\[]`).test(M9), solve: x => tpl.has(x), rig: x => own.rig.has(x) };
const go = /GO = \{([\s\S]*?)\n  \}, WAY/.exec(rd('book.js')); let g = 0; if (go) for (const m of go[1].matchAll(/'([a-z0-9-]+)': '([^']+)'/g)) { if (!nodes.has(m[1])) no('book.js', '站', m[1]); for (const x of m[2].split('||')) { const h = x.split('|')[0], k = h.split('-')[0], r = h.slice(k.length + 1); g++; n++; if (!known[k] || !known[k](r)) no('book.js', '小签', h); } }
const st = /STEP = Object\.create\(null\); '([^']+)'/.exec(rd('drill.js')); if (st) for (const x of st[1].split('|')) { const [t, ...ns] = x.split(' '); n++; if (!tpl.has(t)) no('drill.js', '模板', t); ns.forEach(y => { n++; if (!nodes.has(y)) no('drill.js', '站', y); }); }
if (!g) no('book.js', '小签表', '没有读到');
console.log(`${n} 处，${bad} 处对不上；模板 ${tpl.size}，实验 ${exps.size}，互动图 ${wid.size}，试剂 ${reag.size}`); process.exit(bad ? 1 : 0);
