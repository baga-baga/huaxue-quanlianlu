#!/usr/bin/env node
/* qcheck.js — checks src/q/<sec>.json (questions) and src/why/<sec>.json (one-line reasons).
   node tools/qcheck.js s73-potential [more ids]   → prints ERR / WARN lines; exit 1 if any ERR.  No ids: every section that has files. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SRC = path.join(ROOT, 'src');
const katex = require(process.env.KATEX_PATH || __dirname + '/../node_modules/katex');
const MACROS = JSON.parse(fs.readFileSync(path.join(SRC, 'macros.json'), 'utf8'));
if (!MACROS['\\ph']) MACROS['\\ph'] = '\\varphi';
const order = JSON.parse(fs.readFileSync(path.join(SRC, 'sections.json'), 'utf8'));
const nodes = {}, secNodes = {}; let seq = 0;
order.forEach(sec => {
  secNodes[sec] = [];
  fs.readFileSync(path.join(SRC, sec + '.sec'), 'utf8').split('\n').forEach(l => {
    if (!l.startsWith('@node ')) return;
    const p = l.slice(6).split('|').map(s => s.trim()), d = p.find(x => x.startsWith('deps:'));
    nodes[p[0]] = { id: p[0], k: p[1], tier: p[2], t: p[3], sec, d: d ? d.slice(5).trim().split(/\s+/).filter(Boolean) : [], i: seq++ };
    secNodes[sec].push(p[0]);
  });
});
const cjk = tex => tex.replace(/\\text\{[^{}]*\}|([\u3400-\u9fff\u3000-\u303f\uff00-\uffef]+)/g, (m, run) => run ? `\\text{${run}}` : m);
const vis = s => String(s).replace(/\$\$?[^$]*\$\$?/g, m => 'x'.repeat(Math.min(8, Math.ceil(m.replace(/\\[a-zA-Z]+|[{}$^_\\]/g, '').length / 1.5)))).replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_, id, t) => t || (nodes[id] || {}).t || id).length;
const BAN = /说白了|值得注意|总而言之|综上所述|不难发现|众所周知|换句话说|不是[^，。；]{1,18}[，,]?而是|关键在于|本质上|让我们/;
let bad = 0, warnN = 0;
function tex(s, where, E) {
  const str = String(s); let n = 0;
  if ((str.replace(/\\\$/g, '').match(/\$/g) || []).length % 2) E(where + ': odd number of $');
  str.replace(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g, (m, a, b) => { n++; try { katex.renderToString(cjk(a || b), { displayMode: !!a, throwOnError: true, macros: Object.assign({}, MACROS), strict: 'ignore' }); } catch (e) { E(`${where}: TeX ${e.message.slice(0, 120)} in ${(a || b).slice(0, 70)}`); } return ''; });
  const out = str.replace(/\$\$[\s\S]+?\$\$|\$[^$]+?\$/g, '');
  if (/\\[a-zA-Z]+/.test(out)) E(where + ': TeX command outside $…$: ' + out.match(/\\[a-zA-Z]+/)[0]);
  if (/<(?!\/?(?:b|i|sub|sup|br)\b)/.test(out)) E(where + ': raw < in text');
  (str.match(/\[\[([a-z0-9-]+)/g) || []).forEach(x => { if (!nodes[x.slice(2)] && !order.includes(x.slice(2))) E(where + ': unknown link ' + x); });
  if (BAN.test(out)) E(where + ': 八股句式 ' + out.match(BAN)[0]);
  return n;
}
function check(sec) {
  const E = m => { bad++; console.log('ERR  ' + sec + ' ' + m); }, W = m => { warnN++; console.log('WARN ' + sec + ' ' + m); };
  const qf = path.join(SRC, 'q', sec + '.json'), wf = path.join(SRC, 'why', sec + '.json');
  if (fs.existsSync(qf)) {
    let Q; try { Q = JSON.parse(fs.readFileSync(qf, 'utf8')); } catch (e) { E('questions: bad JSON ' + e.message); Q = []; }
    const ids = new Set(), pos = [0, 0, 0, 0], cov = {}; let nc = 0, nj = 0, jt = 0, longest = 0; const stems = new Set();
    Q.forEach((q, i) => {
      const w = q.id || '#' + i;
      if (!/^s\d{2,3}-q\d{2}$/.test(q.id || '')) E(w + ': id must look like s73-q01');
      if (q.id && q.id.split('-')[0] !== sec.split('-')[0]) E(w + ': id prefix differs from section');
      if (ids.has(q.id)) E(w + ': duplicate id'); ids.add(q.id);
      if (!['choice', 'judge'].includes(q.type)) E(w + ': type');
      if (![1, 2, 3].includes(q.lv)) E(w + ': lv must be 1, 2 or 3');
      if (!Array.isArray(q.n) || !q.n.length) E(w + ': n (stations) missing'); else { q.n.forEach(x => { if (!nodes[x]) E(w + ': unknown station ' + x); }); if (nodes[q.n[0]] && nodes[q.n[0]].sec !== sec) E(w + ': first station is not in this section'); q.n.forEach(x => cov[x] = (cov[x] || 0) + 1); }
      const key = String(q.q).replace(/\s+/g, ''); if (stems.has(key)) E(w + ': duplicate stem'); stems.add(key);
      if (!q.q) E(w + ': no q'); else { tex(q.q, w + ' q', E); if (vis(q.q) > 190) W(`${w}: stem is long (${vis(q.q)})`); }
      if (!q.why) E(w + ': no why'); else { tex(q.why, w + ' why', E); if (vis(q.why) > 240) W(`${w}: why is long (${vis(q.why)})`); if (vis(q.why) < 12) W(w + ': why is very short'); }
      if (q.type === 'choice') {
        nc++;
        if (!Array.isArray(q.o) || q.o.length !== 4) return E(w + ': needs 4 options');
        if (new Set(q.o.map(x => String(x).replace(/\s+/g, ''))).size !== 4) E(w + ': repeated options');
        q.o.forEach((x, k) => tex(x, w + ' o' + k, E));
        if (![0, 1, 2, 3].includes(q.a)) return E(w + ': a must be 0..3');
        pos[q.a]++;
        const L = q.o.map(vis); if (L[q.a] === Math.max(...L) && L.filter(x => x === L[q.a]).length === 1) longest++;
        if (!Array.isArray(q.trap) || q.trap.length !== 4) return E(w + ': trap must have 4 entries');
        q.trap.forEach((t, k) => { if (k === q.a) { if (t != null) E(w + ': trap of the right option must be null'); } else if (!t) E(`${w}: trap ${k} missing`); else { tex(t, `${w} trap${k}`, E); if (vis(t) > 95) W(`${w}: trap ${k} is long (${vis(t)})`); } });
      } else {
        nj++; if (typeof q.a !== 'boolean') E(w + ': a must be true/false'); if (q.a) jt++;
        if (typeof q.trap !== 'string' || !q.trap) E(w + ': trap must be a string for judge'); else { tex(q.trap, w + ' trap', E); if (vis(q.trap) > 95) W(`${w}: trap is long (${vis(q.trap)})`); }
      }
    });
    if (nc >= 8) { pos.forEach((x, k) => { if (x / nc > .42 || x / nc < .1) W(`answer position ${'ABCD'[k]} used ${x}/${nc}`); }); if (longest / nc > .45) W(`right answer is the longest option in ${longest}/${nc}`); }
    if (nj >= 6 && (jt / nj > .7 || jt / nj < .3)) W(`judge: ${jt}/${nj} are true`);
    secNodes[sec].forEach(id => { const c = cov[id] || 0, need = { core: 2, main: 1 }[nodes[id].tier] || 0; if (c < need) E(`station ${id} (${nodes[id].tier}) has ${c} question(s), needs ${need}`); });
    console.log(`     ${sec}: ${Q.length} questions (${nc} choice, ${nj} judge; lv ${[1, 2, 3].map(l => Q.filter(q => q.lv === l).length).join('/')})`);
  } else E('no src/q/' + sec + '.json');
  if (fs.existsSync(wf)) {
    let Y; try { Y = JSON.parse(fs.readFileSync(wf, 'utf8')); } catch (e) { E('why: bad JSON ' + e.message); Y = {}; }
    secNodes[sec].forEach(id => {
      const y = Y[id], n = nodes[id]; if (!y) return E('why: station missing ' + id);
      if (!y.ask) E(id + ': ask missing'); else { tex(y.ask, id + ' ask', E); if (vis(y.ask) > 40) W(`${id}: ask is long (${vis(y.ask)})`); if (!/[？?]$/.test(y.ask)) E(id + ': ask must end with ？'); }
      if (!y.w) E(id + ': w missing'); else { tex(y.w, id + ' w', E); if (vis(y.w) > 110) W(`${id}: w is long (${vis(y.w)})`); }
      const by = y.by || {}; n.d.forEach(d => { if (!by[d]) E(`${id}: by lacks ${d}`); });
      Object.keys(by).forEach(d => { if (!n.d.includes(d)) E(`${id}: by has ${d}, which is not a dep`); tex(by[d], `${id} by ${d}`, E); if (vis(by[d]) > 34) W(`${id}: by ${d} is long (${vis(by[d])})`); });
      if (y.yr != null && !(Number.isInteger(y.yr) && y.yr > 1600 && y.yr < 2025)) E(id + ': yr must be a year');
      if ((y.yr != null) !== (!!y.who)) E(id + ': yr and who go together');
    });
    Object.keys(Y).forEach(id => { if (!secNodes[sec].includes(id)) E('why: extra key ' + id); });
  } else E('no src/why/' + sec + '.json');
}
const want = process.argv.slice(2);
(want.length ? want : order.filter(s => fs.existsSync(path.join(SRC, 'q', s + '.json')) || fs.existsSync(path.join(SRC, 'why', s + '.json')))).forEach(s => { if (!order.includes(s)) { console.log('ERR  unknown section ' + s); bad++; } else check(s); });
console.log(`${bad} error(s), ${warnN} warning(s)`); process.exit(bad ? 1 : 0);
