#!/usr/bin/env node
/* build.js — compiles src/*.sec (light markup) into docs/content/<id>.js and docs/data/*.js, validates the chain, and copies web/ (page shell,
   scripts, styles, fonts: written by hand, one file per screen) into docs/. OUT_DIR=/tmp/x builds a private copy.
   data/graph.js: sections, stations, dependency edges, question index (loaded first). data/st.js: statements. data/why.js: one-line reasons
   (src/why). data/q/<section>.js: questions (src/q). data/search.js, data/audit.js. All but the first are loaded when needed.

   Source format (one file per section, read in the order listed in src/sections.json):
     @section <id> | line <n> | num <2.1> | title <…> | short <…> [| notready] [| toc]
       toc = written from the table of contents only (no book text at hand): a notice is put at the top of the section
     @intro … @/intro                 section opening box
     @summary … @/summary             section closing box
     @chain id1 id2|label …           a row of linked stations with arrows
     ## heading {#anchor}             h2 (anchor optional), ### → h3
     @node <id> | <kind> | <tier> | <title> | deps: a b | adeps: c d | added
       @note one-line summary (search and previews)
       @motive / @stmt / @basis / @idea / @proof / @intuition / @remark / @role / @cited   parts of a card
     @end
     @box <class> <label> … @/box     callout (bridge 串联, tease 小毒舌, warn 易错, history 来历)
     @added … @/added                 a step the textbook skips, marked 书外补充
     @example <label> … @solve … @/example
   Inline: $…$ and $$…$$ (TeX, written raw: <, > and & are escaped here), [[id]] / [[id|text]] links, **bold**.
   A block (separated by blank lines) that does not start with < or $$ becomes a paragraph; in @proof a block starting with ":: " becomes a step.
   Widgets: <div class="widget" data-w="name" data-title="…" data-caption="…"></div>, code in src/<id>.widgets.js (body of function (W) {…}). */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const OUT = process.env.OUT_DIR || path.join(ROOT, 'docs');   // OUT_DIR=/tmp/x builds a private copy (assets are copied in)
const CHECK_ONLY = !!process.env.CHECK_ONLY;                   // validate, write nothing
const ALLOW_MISSING = !!process.env.ALLOW_MISSING;             // deps/links to stations of chapters not written yet become warnings
let katex = null;
for (const p of [process.env.KATEX_PATH, __dirname + '/../node_modules/katex']) { if (p && !katex) { try { katex = require(p); } catch (e) { } } }

const KINDS = { def: 1, law: 1, bor: 1, emp: 1, mod: 1, thm: 1, cor: 1, prop: 1, form: 1, meth: 1 };
const START = { def: 1, law: 1, bor: 1, emp: 1, mod: 1 };          // need no derivation
const DERIVED = { thm: 1, cor: 1, prop: 1, form: 1, meth: 1 };      // must be derived from earlier stations
const TIERS = { core: 1, main: 1, local: 1, extra: 1 };
const PARTS = ['motive', 'stmt', 'basis', 'idea', 'proof', 'intuition', 'remark', 'role', 'cited'];
const errors = [], warns = [];
const err = (f, m) => errors.push(`${f}: ${m}`);
const escH = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escA = s => escH(s).replace(/"/g, '&quot;');
const MACROS = JSON.parse(fs.readFileSync(path.join(SRC, 'macros.json'), 'utf8'));

/* ---------- pass 1: read every file, collect sections and node headers ---------- */
const planned = JSON.parse(fs.readFileSync(path.join(SRC, 'sections.json'), 'utf8'));
// SECTIONS=a,b limits the build to those sections but keeps the reading order of sections.json; sections whose file is not written yet are skipped
const only = process.env.SECTIONS ? new Set(process.env.SECTIONS.split(',')) : null;
if (only) only.forEach(x => { if (!planned.includes(x)) { console.error('SECTIONS: ' + x + ' is not in sections.json'); process.exit(1); } });
const pending = [];
const order = planned.filter(name => { if (only && !only.has(name)) return false; if (!fs.existsSync(path.join(SRC, name + '.sec'))) { pending.push(name); return false; } return true; });
const sections = [], nodes = {}, nodeOrder = [], files = {};
order.forEach(name => {
  const file = name + '.sec';
  const text = fs.readFileSync(path.join(SRC, file), 'utf8').replace(/\r/g, '');
  const lines = text.split('\n');
  const head = lines.find(l => l.startsWith('@section '));
  if (!head) return err(file, 'no @section line');
  const f = head.slice(9).split('|').map(s => s.trim());
  const sec = { id: f[0], line: 0, num: '', title: '', short: '', ready: true, toc: false, nodes: [] };
  f.slice(1).forEach(x => {
    const m = /^(line|num|title|short)\s+(.*)$/.exec(x);
    if (m) sec[m[1]] = m[1] === 'line' ? +m[2] : m[2]; else if (x === 'notready') sec.ready = false; else if (x === 'toc') sec.toc = true; else err(file, 'bad @section field: ' + x);
  });
  if (sec.id !== name) err(file, `section id ${sec.id} differs from file name`);
  sections.push(sec); files[sec.id] = { file, lines, sec };
  lines.forEach((l, i) => {
    if (!l.startsWith('@node ')) return;
    const p = l.slice(6).split('|').map(s => s.trim());
    const n = { id: p[0], k: p[1], tier: p[2], t: p[3], s: sec.id, d: [], ad: [], add: false, at: `${file}:${i + 1}` };
    p.slice(4).forEach(x => {
      if (x.startsWith('deps:')) n.d = x.slice(5).trim().split(/\s+/).filter(Boolean);
      else if (x.startsWith('adeps:')) n.ad = x.slice(6).trim().split(/\s+/).filter(Boolean);
      else if (x === 'added') n.add = true;
      else err(n.at, 'bad @node field: ' + x);
    });
    if (!/^[a-z]+(-[a-z0-9]+)+$/.test(n.id)) err(n.at, 'bad node id ' + n.id);
    if (!KINDS[n.k]) err(n.at, 'bad kind ' + n.k);
    if (!TIERS[n.tier]) err(n.at, 'bad tier ' + n.tier);
    if (!n.t) err(n.at, 'no title');
    if (n.id.split('-')[0] !== n.k) err(n.at, `id prefix differs from kind ${n.k}`);
    if (nodes[n.id]) err(n.at, 'duplicate node id ' + n.id);
    nodes[n.id] = n; nodeOrder.push(n.id); sec.nodes.push(n.id);
    n.no = `${sec.num}.${sec.nodes.length}`;
  });
});
const idx = {}; nodeOrder.forEach((id, k) => idx[id] = k);
const secIds = new Set(sections.map(s => s.id));

/* ---------- inline transforms ---------- */
let formulas = 0;
// CJK inside math goes into \text{…} so KaTeX sets it with the text font
const cjkWrap = tex => tex.replace(/\\text\{[^{}]*\}|([\u3400-\u9fff\u3000-\u303f\uff00-\uffef]+)/g, (m, run) => run ? `\\text{${run}}` : m);
const mathSeen = [];
function inline(s, where) {
  // split into math and text; escape math, transform text
  let out = '', i = 0;
  while (i < s.length) {
    if (s[i] === '$') {
      const dbl = s[i + 1] === '$'; const open = dbl ? 2 : 1;
      let j = i + open;
      while (j < s.length) { if (s[j] === '\\') { j += 2; continue; } if (s[j] === '$' && (!dbl || s[j + 1] === '$')) break; j++; }
      if (j >= s.length) { err(where, 'unclosed $ near: ' + s.slice(i, i + 50)); out += escH(s.slice(i)); break; }
      const tex = cjkWrap(s.slice(i + open, j));
      formulas++; mathSeen.push({ tex, dbl, where });
      out += (dbl ? '$$' : '$') + escH(tex) + (dbl ? '$$' : '$');
      i = j + open;
    } else {
      let j = s.indexOf('$', i); if (j < 0) j = s.length;
      out += text(s.slice(i, j), where); i = j;
    }
  }
  // bold last, so that a pair of ** may hold formulas; what is inside $…$ is stepped over
  out = out.replace(/\*\*((?:\$\$[\s\S]*?\$\$|\$[^$]*\$|[^*$])+?)\*\*/g, '<b>$1</b>');
  if (/\*\*/.test(out.replace(/\$[^$]*\$/g, ''))) warns.push(where + ': unpaired **');
  return out;
}
const linkSeen = [];
function text(s, where) {
  s = s.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m, id, lab) => {
    linkSeen.push({ id, where });
    const t = lab || (nodes[id] ? nodes[id].t : (sections.find(x => x.id === id) || {}).title) || id;
    return `<a href="#${id}">${t}</a>`;
  });
  (s.match(/href="#([^"]+)"/g) || []).forEach(h => linkSeen.push({ id: h.slice(7, -1), where, raw: true }));
  s = s.replace(/(\d) (?=(?:°C|℃|pm|nm|cm|mm|kPa|kJ|eV|mV|mol|mg|mL|kg|min|V|K|g|L|h|s|个|倍|页|种|道|站)(?![A-Za-z]))/g, '$1\u00a0');   // 数和后面的单位不拆到两行；搜索索引会把它变回普通空格
  s = s.replace(/\(\d{1,2}-\d{1,3}[a-z]?\)/g, '<span class="m-glue">$&</span>');                                                        // 式号 (2-35) 不在连字符处断开
  return s;
}

/* ---------- pass 2: compile each section ---------- */
const anchors = {}; let widgets = 0; const contents = {};
function blocksToHtml(buf, where, mode) {
  // buf: array of lines → blocks by blank line
  const blocks = []; let cur = [];
  buf.forEach(l => { if (l.trim() === '') { if (cur.length) { blocks.push(cur); cur = []; } } else cur.push(l); });
  if (cur.length) blocks.push(cur);
  return blocks.map((b, bi) => {
    let s = b.join('\n').trim();
    if (s.startsWith('<') || s.startsWith('$$')) return inline(s, where);
    let cls = '';
    if (mode === 'proof' && s.startsWith(':: ')) { cls = ' class="step"'; s = s.slice(3); }
    let h = inline(s, where);
    if (mode === 'proof' && bi === blocks.length - 1 && h.endsWith('∎')) h = h.slice(0, -1).trimEnd() + '<span class="qed">∎</span>';
    return `<p${cls}>${h}</p>`;
  }).join('\n');
}
sections.forEach(sec => {
  const { file, lines } = files[sec.id];
  let html = sec.toc ? '<div class="callout warn toc-note"><span class="lab">没对过原文</span><p>课本这一章的正文没有公开，这里照出版社公布的目录、页码和二维码清单写，例题和数据没有逐条对过课本。数据用手册值，末位可能和课本附录不同。</p></div>\n' : ''; let buf = []; let hN = 0;
  let node = null, part = null, partsHtml = null; // current node state
  const stack = []; // open containers outside/inside nodes: {type, close}
  const where = i => `${file}:${i + 1}`;
  const flushTo = (i) => { const h = blocksToHtml(buf, where(i), part === 'proof' ? 'proof' : ''); buf = []; return h; };
  const emit = (h) => { if (!h) return; if (stack.length) stack[stack.length - 1].html += h + '\n'; else if (node) { if (!part) { if (h.trim()) err(node.at, 'content outside a part in node'); } else partsHtml[part] += h + '\n'; } else html += h + '\n'; };
  const closePart = i => { emit(flushTo(i)); };
  lines.forEach((l, i) => {
    if (l.startsWith('@section ')) return;
    if (l.startsWith('@@')) return; // source comment
    const m = /^@(\/?[a-z]+)(?:\s+(.*))?$/.exec(l);
    const mh = /^(##|###)\s+(.*?)(?:\s*\{#([a-z0-9-]+)\})?\s*$/.exec(l);
    if (mh && !node) {
      emit(flushTo(i));
      const tag = mh[1] === '##' ? 'h2' : 'h3'; const id = mh[3] || `${sec.id}-h${++hN}`;
      if (anchors[id]) err(where(i), 'duplicate anchor ' + id); anchors[id] = sec.id;
      emit(`<${tag} id="${id}">${inline(mh[2], where(i))}</${tag}>`); return;
    }
    if (!m) { buf.push(l); return; }
    const cmd = m[1], arg = (m[2] || '').trim();
    if (cmd === 'node') {
      emit(flushTo(i)); if (node) err(where(i), 'node inside node'); if (stack.length) err(where(i), 'node inside a box');
      node = nodes[l.slice(6).split('|')[0].trim()]; part = null; partsHtml = {}; node.note = ''; return;
    }
    if (cmd === 'note') { if (!node) return err(where(i), '@note outside node'); node.note = arg; return; }
    if (PARTS.includes(cmd)) {
      if (!node) return err(where(i), `@${cmd} outside node`);
      if (stack.length) err(where(i), `@${cmd} while a box is open`);
      emit(flushTo(i)); part = cmd; if (partsHtml[part] != null) err(where(i), 'part repeated: ' + cmd); partsHtml[part] = ''; return;
    }
    if (cmd === 'end') {
      if (!node) return err(where(i), '@end outside node');
      if (stack.length) err(where(i), '@end while a box is open: ' + stack.map(x => x.type).join(','));
      emit(flushTo(i));
      const n = node;
      ['motive', 'stmt'].forEach(p => { if (!partsHtml[p] || !partsHtml[p].trim()) err(n.at, `node ${n.id} lacks @${p}`); });
      if (DERIVED[n.k]) { if (!partsHtml.proof) err(n.at, `derived node ${n.id} lacks @proof`); if (!n.d.length) err(n.at, `derived node ${n.id} has no deps`); }
      if (START[n.k] && n.k !== 'def' && !partsHtml.basis) err(n.at, `starting node ${n.id} lacks @basis`);
      if (START[n.k] && partsHtml.proof) err(n.at, `starting node ${n.id} has @proof (use @basis)`);
      if (!n.note) err(n.at, `node ${n.id} lacks @note`);
      n.st = (partsHtml.stmt || '').trim();
      let h = `<article class="node" id="${n.id}" data-kind="${n.k}" data-title="${escA(n.t)}" data-deps="${n.d.join(' ')}">\n`;
      PARTS.forEach(p => { if (partsHtml[p] != null) h += `<div class="${p}">${partsHtml[p].trim()}</div>\n`; });
      h += '</article>';
      node = null; part = null; partsHtml = null; html += h + '\n'; return;
    }
    if (cmd === 'intro' || cmd === 'summary') { emit(flushTo(i)); stack.push({ type: cmd, html: '', open: `<div class="sec-${cmd}">`, close: '</div>' }); return; }
    if (cmd === 'box') { emit(flushTo(i)); const sp = arg.indexOf(' '); const cls = sp < 0 ? arg : arg.slice(0, sp), lab = sp < 0 ? '' : arg.slice(sp + 1); stack.push({ type: 'box', html: '', open: `<div class="callout ${cls}">${lab ? `<span class="lab">${escH(lab)}</span>` : ''}`, close: '</div>' }); return; }
    if (cmd === 'added') { emit(flushTo(i)); stack.push({ type: 'added', html: '', open: '<div class="added"><span class="lab">书外补充</span>', close: '</div>' }); return; }
    if (cmd === 'example') { emit(flushTo(i)); stack.push({ type: 'example', html: '', label: arg, q: null }); return; }
    if (cmd === 'solve') { const top = stack[stack.length - 1]; if (!top || top.type !== 'example') return err(where(i), '@solve outside example'); top.html += flushTo(i); top.q = top.html; top.html = ''; top.open2 = arg === 'open'; return; }
    if (cmd[0] === '/') {
      const t = cmd.slice(1); const top = stack[stack.length - 1];
      if (!top || top.type !== t) return err(where(i), `@/${t} does not match ${top ? top.type : 'nothing'}`);
      top.html += flushTo(i); stack.pop();
      let h;
      if (t === 'example') { if (top.q == null) err(where(i), 'example without @solve'); h = `<div class="example"><div class="ex-q">${(top.q || '').replace('<p>', `<p><b>${escH(top.label)}</b>　`)}</div><div class="ex-a${top.open2 ? '' : ' hide'}">${top.html}</div></div>`; }
      else h = top.open + '\n' + top.html + top.close;
      emit(h); return;
    }
    if (cmd === 'chain') {
      emit(flushTo(i));
      const items = arg.split(/\s+/).filter(Boolean).map(x => { const [id, lab] = x.split('|'); linkSeen.push({ id, where: where(i) }); return `<a href="#${id}">${(lab || (nodes[id] ? nodes[id].t : id)).replace(/_/g, ' ')}</a>`; });
      emit(`<div class="chain">${items.join('<span class="arr">→</span>')}</div>`); return;
    }
    err(where(i), 'unknown directive @' + cmd);
  });
  if (node) err(file, 'unclosed node ' + node.id);
  if (stack.length) err(file, 'unclosed ' + stack.map(x => x.type).join(','));
  html += blocksToHtml(buf, file, '');
  // widgets
  const used = (html.match(/data-w="([^"]+)"/g) || []).map(x => x.slice(8, -1));
  let wsrc = ''; const wf = path.join(SRC, sec.id + '.widgets.js');
  if (fs.existsSync(wf)) wsrc = fs.readFileSync(wf, 'utf8');
  const defined = (wsrc.match(/\bW\('([^']+)'/g) || []).map(x => x.slice(3, -1));
  used.forEach(w => { if (!defined.includes(w)) err(file, 'widget used but not defined: ' + w); });
  defined.forEach(w => { if (!used.includes(w)) err(file, 'widget defined but not used: ' + w); });
  widgets += used.length;
  if (wsrc) { try { new Function('W', 'Plot', wsrc); } catch (e) { err(wf, 'syntax: ' + e.message); } }
  contents[sec.id] = { html, wsrc };
});

/* ---------- validation of the chain ---------- */
nodeOrder.forEach(id => {
  const n = nodes[id];
  n.d.concat(n.ad).forEach(a => {
    if (!nodes[a]) return ALLOW_MISSING ? warns.push(`${id}: dep ${a} is not in this build`) : err(n.at, `${id}: unknown dep ${a}`);
    if (idx[a] >= idx[id]) err(n.at, `${id}: dep ${a} comes later in reading order`);
  });
  if (new Set(n.d).size !== n.d.length) err(n.at, `${id}: duplicate deps`);
  n.ad = n.ad.filter(a => !n.d.includes(a));
});
// every station must trace back to starting stations only
const roots = {}; const rootOf = id => { if (roots[id]) return roots[id]; const n = nodes[id]; const r = new Set(); const ds = n.d.filter(a => nodes[a]); if (!ds.length) r.add(id); ds.forEach(a => rootOf(a).forEach(x => r.add(x))); return (roots[id] = r); };
nodeOrder.forEach(id => rootOf(id).forEach(r => { if (!START[nodes[r].k]) err(nodes[id].at, `${id} traces back to ${r}, which is not a starting station`); }));
// links
const headingIds = new Set(Object.keys(anchors));
linkSeen.forEach(l => { if (!nodes[l.id] && !secIds.has(l.id) && !headingIds.has(l.id) && !/^(home|map|quiz|asks?|search|sheet|book|lab|titr|sleuth|rig|solve|el|model|audit)(-|$)|^why-/.test(l.id)) { if (ALLOW_MISSING) warns.push(`${l.where}: link target #${l.id} is not in this build`); else err(l.where, 'link to unknown target #' + l.id); } });
// a card should mention each of its deps somewhere (warn only)
sections.forEach(sec => { const h = contents[sec.id].html; sec.nodes.forEach(id => { const a = h.indexOf(`<article class="node" id="${id}"`), b = h.indexOf('</article>', a); const body = h.slice(a, b); nodes[id].d.forEach(dp => { if (!body.includes(`href="#${dp}"`)) warns.push(`${id}: dep ${dp} is never linked inside the card`); }); (body.match(/href="#([a-z]+-[a-z0-9-]+)"/g) || []).forEach(x => { const t = x.slice(7, -1); if (nodes[t] && idx[t] > idx[id] && !/class="role"/.test(body.slice(0, body.indexOf(x))) ) { /* forward mention before the role part: fine in prose, no check */ } }); }); });
// unused stations (nothing depends on them) are fine for end points; list for information
const usedBy = {}; nodeOrder.forEach(id => nodes[id].d.forEach(a => (usedBy[a] = usedBy[a] || []).push(id)));
// math check
if (katex) mathSeen.forEach(m => { try { katex.renderToString(m.tex, { displayMode: m.dbl, throwOnError: true, macros: Object.assign({}, MACROS), strict: 'ignore' }); } catch (e) { err(m.where, 'TeX: ' + e.message.replace(/\n/g, ' ').slice(0, 160) + ' in ' + m.tex.slice(0, 80)); } });
else warns.push('katex not found: TeX not checked');

// src/book.json: pages of the printed book, its subsection headings and QR codes, and which stations answer to which heading
const BF = path.join(SRC, 'book.json'), BOOK = fs.existsSync(BF) ? JSON.parse(fs.readFileSync(BF, 'utf8')) : { pages: {}, ch: {}, end: {}, qr: [], sub: {} };
{
  const nums = new Map(sections.map(s => [s.num, s])), whole = !process.env.SECTIONS;
  if (whole) for (const k in BOOK.pages) if (!nums.has(k)) err('src/book.json', 'no section numbered ' + k);
  for (const k in BOOK.sub) { if (!nums.has(k)) { if (whole) err('src/book.json', 'subsections for an unknown section ' + k); continue; } BOOK.sub[k].forEach(([t, ids]) => ids.forEach(i => { if (!nodes[i] && whole) err('src/book.json', `${k} ${t}: unknown station ${i}`); })); }
  BOOK.qr.forEach(([p, k]) => { if (whole && !nums.has(k)) err('src/book.json', `QR code on p.${p}: no section numbered ${k}`); });
}
if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} error(s)`); process.exit(1); }
if (CHECK_ONLY) { console.log(`check only: sections ${sections.length}, stations ${nodeOrder.length}, formulas ${formulas}, no errors` + (pending.length ? `; not written yet: ${pending.join(' ')}` : '')); if (warns.length) console.log('\nwarnings:\n' + warns.join('\n')); process.exit(0); }

/* ---------- write ---------- */
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
fs.mkdirSync(path.join(OUT, 'content'), { recursive: true }); fs.mkdirSync(path.join(OUT, 'data'), { recursive: true });
const WEB = path.join(ROOT, 'web'), webHash = [];
(function copy(d) {
  fs.readdirSync(path.join(WEB, d), { withFileTypes: true }).forEach(e => {
    const r = path.join(d, e.name); if (e.isDirectory()) { fs.mkdirSync(path.join(OUT, r), { recursive: true }); return copy(r); }
    const buf = fs.readFileSync(path.join(WEB, r)); webHash.push(r + hash(buf.toString('latin1'))); if (r !== 'index.html') fs.writeFileSync(path.join(OUT, r), buf);
  });
})('.');
const jsonJs = (name, head, v, tail = ';\n') => { const t = head + JSON.stringify(v).replace(/</g, '\\u003c') + tail; fs.mkdirSync(path.dirname(path.join(OUT, name)), { recursive: true }); fs.writeFileSync(path.join(OUT, name), t); webHash.push(name + hash(t)); return t; };
let all = '';
sections.forEach(sec => {
  const c = contents[sec.id];
  const js = `__secLoaded(${JSON.stringify(sec.id)}, ${JSON.stringify(c.html)}${c.wsrc ? `, function (W) {\n${c.wsrc}\n}` : ''});\n`;
  fs.writeFileSync(path.join(OUT, 'content', sec.id + '.js'), js); all += js;
});
const G = {
  v: hash(all), widgets, formulas,
  sections: sections.map(s => ({ id: s.id, line: s.line, num: s.num, title: s.title, short: s.short || s.title, ready: s.ready, nodes: s.nodes, ...(s.toc ? { toc: 1 } : {}), ...(BOOK.pages[s.num] ? { p: BOOK.pages[s.num] } : {}) })),
  nodes: {}, order: nodeOrder, anchors, planned: planned.length
};
const ST = {}, WHY = {}; G.q = {}; let nq = 0;
nodeOrder.forEach(id => { const n = nodes[id]; const o = { k: n.k, t: n.t, s: n.s, tier: n.tier, d: n.d, no: n.no, note: n.note }; if (n.ad.length) o.ad = n.ad; if (n.add) o.add = 1; G.nodes[id] = o; ST[id] = n.st; });
sections.forEach(sec => {
  const qf = path.join(SRC, 'q', sec.id + '.json'), wf = path.join(SRC, 'why', sec.id + '.json');
  if (fs.existsSync(qf)) { const a = JSON.parse(fs.readFileSync(qf, 'utf8')); nq += a.length; G.q[sec.id] = a.map(q => [+q.id.split('-q')[1], q.lv, q.type === 'choice' ? 'c' : 'j', q.n.join(' ')]); jsonJs('data/q/' + sec.id + '.js', `__q(${JSON.stringify(sec.id)}, `, a, ');\n'); } else warns.push('no questions: src/q/' + sec.id + '.json');
  if (fs.existsSync(wf)) Object.assign(WHY, JSON.parse(fs.readFileSync(wf, 'utf8')));
});
nodeOrder.forEach(id => { if (!WHY[id]) warns.push('no why line: ' + id); });
// widgets: [id, section, title] in book order; experiments: src/exps/*.json (format in tools/chem/exps-test.js)
G.w = []; const unq = t => t.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); sections.forEach(sec => { for (const m of contents[sec.id].html.matchAll(/<div class="widget"([^>]*)>/g)) { const at = k => { const x = new RegExp(k + '="([^"]*)"').exec(m[1]); return x ? unq(x[1]) : ''; }; G.w.push([at('data-w'), sec.id, at('data-title')]); } });
const xd = path.join(SRC, 'exps'), xl = fs.existsSync(xd) ? fs.readdirSync(xd).filter(f => f.endsWith('.json')).sort() : [], xs = xl.filter(f => f[0] !== '_'), EXPS = (xs.length ? xs : xl).flatMap(f => JSON.parse(fs.readFileSync(path.join(xd, f), 'utf8'))); { const seen = new Set(); EXPS.forEach(x => { if (seen.has(x.id)) err('src/exps', 'experiment id used twice: ' + x.id); seen.add(x.id); }); } EXPS.forEach(x => { if (!secIds.has(x.sec)) warns.push(`exps ${x.id}: unknown section ${x.sec}`); (x.n || []).forEach(i => { if (!nodes[i]) warns.push(`exps ${x.id}: unknown station ${i}`); }); });
G.x = {}; EXPS.forEach(x => (x.n || []).forEach(i => { (G.x[i] = G.x[i] || []).push(x.id); })); jsonJs('data/exps.js', 'window.EXPS = ', EXPS);
jsonJs('data/book.js', 'window.BOOK = ', { ch: BOOK.ch, end: BOOK.end, qr: BOOK.qr, sub: BOOK.sub }); jsonJs('data/graph.js', 'window.GRAPH = ', G); jsonJs('data/st.js', 'window.STMT = ', ST); jsonJs('data/why.js', 'window.WHY = ', WHY);
// full-text search index (data/search.js, loaded by the page on first use): one entry per station card and one per
// stretch of running text under a heading, as [anchor, section, title, plain text]. Formulas become rough plain text
// (\ch{Fe^{3+}} → Fe3+, \frac{a}{b} → a/b), so a reader can type Fe3+, H2SO4 or Ksp.
const SEARCH_MAC = Object.entries(MACROS).sort((a, b) => b[0].length - a[0].length)
  .map(([m, v]) => [new RegExp(m.replace(/\\/g, '\\\\') + (v.includes('#1') ? '\\{((?:[^{}]|\\{(?:[^{}]|\\{[^{}]*\\})*\\})*)\\}' : '(?![A-Za-z])'), 'g'), v]);
const TEX_WORD = { alpha: 'α', beta: 'β', gamma: 'γ', Gamma: 'Γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', Theta: 'Θ', kappa: 'κ', lambda: 'λ', Lambda: 'Λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', Pi: 'Π', rho: 'ρ', sigma: 'σ', Sigma: 'Σ', tau: 'τ', phi: 'φ', varphi: 'φ', Phi: 'Φ', chi: 'χ', psi: 'ψ', Psi: 'Ψ', omega: 'ω', Omega: 'Ω',
  times: '×', cdot: '·', le: '≤', leq: '≤', ge: '≥', geq: '≥', approx: '≈', ne: '≠', neq: '≠', pm: '±', mp: '∓', rightleftharpoons: '⇌', rightarrow: '→', longrightarrow: '→', to: '→', leftarrow: '←', ominus: '⊖', infty: '∞', circ: '°', sum: 'Σ', prod: 'Π', int: '∫', lg: 'lg', ln: 'ln', log: 'log', exp: 'exp', prime: '′', ldots: '…', cdots: '…', dots: '…', partial: '∂', propto: '∝', uparrow: '↑', downarrow: '↓', gg: '≫', ll: '≪', sim: '～', degree: '°', quad: ' ', qquad: ' ', hbar: 'ħ' };
function texPlain(t) {
  for (let k = 0; k < 3; k++) SEARCH_MAC.forEach(([re, v]) => { t = t.replace(re, (_, a) => '\u0001' + (a == null ? v : v.replace('#1', a)) + '\u0001'); });   // \u0001 keeps \ln\Ks from fusing into one word
  const WRAP = /\\(?:text|mathrm|mathbf|mathit|mathsf|operatorname|boldsymbol|bm|overline|bar|vec|hat|tilde)\s*\{([^{}]*)\}/g;
  t = t.replace(/\\([%#$&_{}])/g, (_, c) => (c === '{' || c === '}' ? '' : c)).replace(/\\([A-Za-z]+)/g, (m, w) => TEX_WORD[w] || m);
  for (let k = 0; k < 6; k++) t = t.replace(WRAP, '$1').replace(/([\^_])\{([^{}]*)\}/g, '$2').replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2').replace(/\\sqrt\{([^{}]*)\}/g, '√$1');
  return t.replace(/\\(?:text|mathrm|mathbf|mathit|mathsf|operatorname|boldsymbol|bm|overline|bar|vec|hat|tilde|left|right|big|Big|bigg|Bigg|displaystyle|textstyle)(?![A-Za-z])\s*/g, '')
    .replace(/\\([A-Za-z]+)/g, (_, w) => TEX_WORD[w] || '').replace(/\\[,;:! ]|~/g, ' ').replace(/\\\\/g, ' ')
    .replace(/[{}^_$&\u0001]/g, '').replace(/\s+/g, ' ').trim();
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
function htmlPlain(h) {
  h = h.replace(/<div class="widget"[^>]*data-title="([^"]*)"[^>]*><\/div>/g, ' 互动图：$1 。 ')
    .replace(/<div class="callout warn toc-note">[\s\S]*?<\/div>/g, ' ').replace(/<div class="chain">[\s\S]*?<\/div>/g, ' ')
    .replace(/<\/?(?:a|b|i|em|strong|span|sub|sup|code|mark|u|small)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENT[e]);
  return h.replace(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g, (_, a, b) => ' ' + texPlain(a || b) + ' ').replace(/\s+/g, ' ').trim();
}
const SEARCH = [];
sections.forEach(sec => {
  const h = contents[sec.id].html;
  let anchor = sec.id, title = sec.num + ' ' + sec.title, buf = '';
  const flush = () => { const x = htmlPlain(buf); if (x.length > 8) SEARCH.push([anchor, sec.id, title, x]); buf = ''; };
  const re = /<article class="node" id="([^"]+)"[\s\S]*?<\/article>|<h([23]) id="([^"]+)"[^>]*>([\s\S]*?)<\/h\2>/g;
  let m, at = 0;
  while ((m = re.exec(h))) {
    buf += h.slice(at, m.index); at = re.lastIndex;
    if (m[1]) { flush(); SEARCH.push([m[1], sec.id, nodes[m[1]] ? nodes[m[1]].t : m[1], htmlPlain(m[0])]); }
    else { flush(); anchor = m[3]; title = sec.num + ' ' + htmlPlain(m[4]); }
  }
  buf += h.slice(at); flush();
});
jsonJs('data/search.js', 'window.SEARCHIDX = ', SEARCH);
// review records (data/audit.js, loaded by index.html): notes/audit/<section id>.md, one per section in the format
// given in tools/AUDIT.md, plus _intro.md (text for the top of the page) and _cross.md (the check across chapters).
// They feed the page #audit and the line under each section title. The Markdown is turned into HTML here: paragraphs,
// lists (two levels, with continuation lines), `code`, **bold**, ``` blocks and $…$ (typeset now if KaTeX is at hand).
// Text is escaped first. "## 别处的问题" is internal and left out. No notes/audit, or no record for a section: no error.
const AUDIT_DIR = path.join(ROOT, 'notes', 'audit');
const AUD_NAMES = [[/Fable/g, '复核员'], [/Opus/g, '旧审稿'], [/Claude/g, '复核员']];   // no model or product names on the page
const audName = s => AUD_NAMES.reduce((t, [re, to]) => t.replace(re, to), s);
const AUD_KIND = { '错误': 'err', '不严谨': 'lax', '补强': 'add', '图': 'fig' };
let audTex = 0;
function audMath(tex, dbl, where) {
  const t = cjkWrap(tex);
  if (!katex) { audTex = 1; return (dbl ? '$$' : '$') + escH(t) + (dbl ? '$$' : '$'); }   // left for the page to typeset
  try { return katex.renderToString(t, { displayMode: dbl, throwOnError: true, macros: Object.assign({}, MACROS), strict: 'ignore' }); }
  catch (e) { warns.push(`${where}: $…$ kept as plain text (${e.message.replace(/\n/g, ' ').slice(0, 80)})`); return null; }
}
function audInline(s, where) {
  s = audName(s).replace(/\u0000/g, '');
  const keep = [], hold = h => '\u0000' + (keep.push(h) - 1) + '\u0000';
  let out = '', i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '`') { const j = s.indexOf('`', i + 1); if (j > i + 1) { out += hold('<code>' + escH(s.slice(i + 1, j)) + '</code>'); i = j + 1; continue; } }
    if (c === '$') {
      const dbl = s[i + 1] === '$', open = dbl ? 2 : 1; let j = i + open;
      while (j < s.length && !(s[j] === '$' && (!dbl || s[j + 1] === '$'))) j += s[j] === '\\' ? 2 : 1;
      const tex = s.slice(i + open, j), h = j < s.length && tex.trim() && tex === tex.trim() ? audMath(tex, dbl, where) : null;
      if (h) { out += hold(h); i = j + open; } else { out += hold('<span class="nomath">$</span>'); i++; }   // a lone $ must not start a formula on the page
      continue;
    }
    out += c; i++;
  }
  return escH(out).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\u0000(\d+)\u0000/g, (_, k) => keep[+k]);
}
// continuation lines: joined without a space between Chinese text, with one between Latin words
const audJoin = ls => ls.map(l => l.trim()).reduce((a, b) => a + (/[\x21-\x7e]$/.test(a) && /^[\x21-\x7e]/.test(b) ? ' ' : '') + b);
function audParse(lines) {   // → blocks: {t:'p',s} {t:'h',n,s} {t:'pre',s} {t:'ul',ol,items:[{s,sub:[s,…]}]}
  const out = []; let para = [], list = null, item = null;
  const endP = () => { if (para.length) { out.push({ t: 'p', s: audJoin(para) }); para = []; } };
  const endL = () => { list = null; item = null; };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^```/.test(l)) { endP(); endL(); const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); out.push({ t: 'pre', s: buf.join('\n') }); continue; }
    if (!l.trim()) { endP(); item = null; continue; }
    let m = /^(#{2,4})\s+(.*?)\s*$/.exec(l);
    if (m) { endP(); endL(); out.push({ t: 'h', n: m[1].length, s: m[2] }); continue; }
    m = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(l);
    if (m) {
      endP();
      if (m[1].length >= 2 && list && list.items.length) { const p = list.items[list.items.length - 1]; p.sub.push([m[3]]); item = p.sub[p.sub.length - 1]; }
      else { const ol = m[2].length > 1; if (!list || list.ol !== ol) { list = { t: 'ul', ol, items: [] }; out.push(list); } const it = { s: [m[3]], sub: [] }; list.items.push(it); item = it.s; }
      continue;
    }
    if (item) { item.push(l); continue; }   // continuation of the list item just above
    endL(); para.push(l);
  }
  endP();
  out.forEach(b => { if (b.t === 'ul') b.items.forEach(it => { it.s = audJoin(it.s); it.sub = it.sub.map(audJoin); }); });
  return out;
}
// "- [错误] …": the kind becomes a small label; entries that only say 无 / 没有 are shown but not counted
function audItem(s, count, where) {
  const m = /^\[([\u4e00-\u9fff]{1,4})\]\s*/.exec(s);
  if (!m) return audInline(s, where);
  const rest = s.slice(m[0].length), none = /^(无|没有)/.test(rest), k = AUD_KIND[m[1]];
  if (k && !none && count) count[k]++;
  return `<span class="aud-tag${k === 'err' && !none ? ' err' : ''}">${m[1]}</span>` + audInline(rest, where);
}
function audHtml(blocks, where, count, hTag) {   // count: tally labelled entries (the "改了什么" part); hTag: tag for "## "
  return blocks.map(b => {
    if (b.t === 'p') return `<p>${audInline(b.s, where)}</p>`;
    if (b.t === 'h') { const tag = 'h' + Math.min(6, hTag + b.n - 2); return `<${tag}>${audInline(b.s, where)}</${tag}>`; }
    if (b.t === 'pre') return `<pre class="aud-pre nomath">${escH(audName(b.s))}</pre>`;
    const li = s => (count ? audItem(s, count, where) : audInline(s, where));
    const tag = b.ol ? 'ol' : 'ul';
    return `<${tag}>` + b.items.map(it => `<li>${li(it.s)}${it.sub.length ? '<ul>' + it.sub.map(x => `<li>${li(x)}</li>`).join('') + '</ul>' : ''}</li>`).join('') + `</${tag}>`;
  }).join('');
}
const audHead = l => l.replace(/^复核：\s*(?:Fable|Opus|Claude)\s*[，,]\s*/, '复核：');   // "复核：Fable，2026-12-18。…" → date first
function audRecord(text, where) {
  const lines = text.replace(/\r/g, '').split('\n'), parts = { '': [] }, names = [''], notes = []; let cur = '';
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], m = /^##\s+(.*?)\s*$/.exec(l);
    if (/^#\s/.test(l)) continue;   // the title: the page shows the site's own number and title
    if (m) { cur = m[1]; if (!parts[cur]) { parts[cur] = []; names.push(cur); } continue; }
    if (/^（整合时补记/.test(l)) { const buf = []; while (i < lines.length && lines[i].trim()) buf.push(lines[i++]); notes.push(audJoin(buf)); continue; }   // a note added when the records were put together: shown wherever it stands
    parts[cur].push(l);
  }
  const count = { err: 0, lax: 0, add: 0, fig: 0 };
  const hi = parts[''].findIndex(l => l.startsWith('复核：')), head = hi < 0 ? '' : audHead(parts[''].splice(hi, 1)[0]);
  const date = (/\d{4}-\d{1,2}-\d{1,2}/.exec(head) || [''])[0];
  let h = (head ? `<p class="aud-meta">${audInline(head, where)}</p>` : '') + audHtml(audParse(parts['']), where, null, 4);
  names.slice(1).forEach(n => {
    if (n.startsWith('别处的问题') || !parts[n].join('').trim()) return;
    h += `<h4>${audInline(n, where)}</h4>` + audHtml(audParse(parts[n]), where, n === '改了什么' || /再次验算$/.test(n) ? count : null, 5);
  });
  notes.forEach(s => { h += `<p class="aud-note"><span class="aud-tag">整合时补记</span>${audItem(s.replace(/^（整合时补记[^）]*）\s*/, ''), count, where)}</p>`; });
  return { d: date, c: [count.err, count.lax, count.add, count.fig], h };
}
const AUD = { n: 0, tot: { err: 0, lax: 0, add: 0, fig: 0 }, intro: '', secs: {}, cross: '' };
if (fs.existsSync(AUDIT_DIR)) {
  // the pages quote with “ ”: 「 」 of the records become that, or ‘ ’ inside a quotation that is already open
  const quotes = s => s.split('\n').map(l => { const st = []; return l.replace(/[「」“”]/g, c => { if (c === '「' || c === '“') { const o = st.length % 2 ? '‘’' : '“”'; st.push(o); return o[0]; } return st.length ? st.pop()[1] : '”'; }); }).join('\n');
  const read = f => quotes(fs.readFileSync(path.join(AUDIT_DIR, f), 'utf8'));
  sections.forEach(sec => {
    const f = sec.id + '.md'; if (!fs.existsSync(path.join(AUDIT_DIR, f))) return;
    const r = AUD.secs[sec.id] = audRecord(read(f), 'notes/audit/' + f);
    AUD.n++; ['err', 'lax', 'add', 'fig'].forEach((k, i) => AUD.tot[k] += r.c[i]);
  });
  if (!only) fs.readdirSync(AUDIT_DIR).forEach(f => { if (/\.md$/.test(f) && f[0] !== '_' && !secIds.has(f.slice(0, -3))) warns.push(`notes/audit/${f}: no section with this id, record not shown`); });
  if (fs.existsSync(path.join(AUDIT_DIR, '_intro.md'))) AUD.intro = read('_intro.md').replace(/\r/g, '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => `<p>${audInline(audJoin(p.split('\n')), 'notes/audit/_intro.md')}</p>`).join('');
  if (fs.existsSync(path.join(AUDIT_DIR, '_cross.md'))) {
    const keep = []; let skip = false;
    read('_cross.md').replace(/\r/g, '').split('\n').forEach(l => {
      if (/^#\s/.test(l)) return;   // the page has its own heading for this block
      if (/^##\s/.test(l)) skip = /^##\s+别处的问题/.test(l);
      if (!skip) keep.push(l.startsWith('复核：') ? audHead(l) : l);
    });
    AUD.cross = audHtml(audParse(keep), 'notes/audit/_cross.md', null, 3);
  }
}
if (audTex) AUD.tex = 1;
const auditJs = jsonJs('data/audit.js', 'window.AUDIT = ', AUD);
// index.html: version stamp = hash of everything, so a new build never meets an old cached file
const av = hash(webHash.sort().join('') + G.v), fv = hash(webHash.filter(x => x.includes('fonts/')).join(''));
const SEARCH_META = JSON.parse(fs.readFileSync(path.join(SRC, 'meta.json'), 'utf8')).search; if (SEARCH_META.length > 600) warns.push('src/meta.json: search text longer than 600 characters');
fs.writeFileSync(path.join(OUT, 'index.html'), fs.readFileSync(path.join(WEB, 'index.html'), 'utf8').replace(/__AV__/g, av).replace(/__FV__/g, av).replace('__MACROS__', JSON.stringify(MACROS)).replace('__SEARCH__', escH(SEARCH_META)));

const kinds = {}; nodeOrder.forEach(id => kinds[nodes[id].k] = (kinds[nodes[id].k] || 0) + 1);
console.log(`sections ${sections.length}, stations ${nodeOrder.length}, widgets ${widgets}, formulas ${formulas}, questions ${nq}, why ${Object.keys(WHY).length}` + (pending.length ? `; not written yet: ${pending.join(' ')}` : ''));
console.log('kinds', JSON.stringify(kinds));
console.log(`audit records ${AUD.n}: err ${AUD.tot.err}, lax ${AUD.tot.lax}, add ${AUD.tot.add}, fig ${AUD.tot.fig}; data/audit.js ${(Buffer.byteLength(auditJs) / 1024).toFixed(0)} KB`);
sections.forEach(s => console.log(`  ${s.num.padEnd(4)} ${s.id.padEnd(18)} ${String(s.nodes.length).padStart(3)} stations  ${(contents[s.id].html.length / 1024).toFixed(1)} KB`));
const leaf = nodeOrder.filter(id => !usedBy[id]); console.log('end points (nothing depends on them): ' + leaf.join(' '));
if (warns.length) console.log('\nwarnings:\n' + warns.join('\n'));
