/* ask.js：提问。拍小测、问一句、追问、翻以前问过的，写成一本实验记录本。
   地址  #ask 空白页  #ask-photo 空白页并打开取照片  #ask-<记录 id> 某一页  #asks 目录
   存    hx-asks 记录（旧格式不变，只多了 kind saved mix 和每轮的 p log 几栏）  hx-ask-set {m,e,c,id}
         hx-ask-say 自己加的要求  hx-ask-pics 还没发的照片  hx-ask-held 换到另一边拍时先收着的 { 节 id，小测是空字: [照片] }  hx-draft-ask* 打了一半的字  照片本身在 IndexedDB「hx-ask」
   别的屏交过来：App.ask({text, about: 站或节的 id（可以是数组）, quote, images:[Blob], send})
   App.askKit 里有几样别处也能用的：texText（公式变成能抄的文字）、balance（配平）、find（翻书）、parse（拆题） */
(function () {
  'use strict'; const { $, $$, esc, G, LS } = App;
  const KEY = 'hx-asks', SKEY = 'hx-ask-set', touch = () => !matchMedia('(hover:hover)').matches;
  const cut = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n) + '……（后面省略）' : s; };
  const few = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; }, uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  /* ---------- 型号、力度 ---------- */
  const MODELS = [
    { k: 'opus', name: 'Opus 5.6', say: '最稳，拍题用它', model: 'claude-opus-5-6', tier: 'complex' },
    { k: 'sonnet', name: 'Sonnet 5.6', say: '快一些，也省一些', model: 'claude-sonnet-5-6', tier: 'default' },
    { k: 'haiku', name: 'Haiku 5.5', say: '最快最省，计算题容易错', model: 'claude-haiku-5-5', tier: 'quick' },
    { k: 'fable', name: 'Fable 5.2', say: '账号里能选到它才用得上', model: 'claude-fable-5-2', tier: 'complex' },
    { k: 'inherit', name: '跟聊天一样', say: '和你在 Claude 里聊天用的型号相同', tier: 'inherit' },
    { k: 'custom', name: '自己填', say: '填型号的 id', tier: 'default' }
  ], TIER = { quick: '快', 'default': '均衡', complex: '最强' }, EFF = { low: '想得少', medium: '想得适中', high: '想得久' };
  const set = {}, readSet = () => { Object.assign(set, { m: 'opus', e: '', c: 1, id: '' }, LS.get(SKEY, {})); if (!MODELS.some(m => m.k === set.m)) set.m = 'opus'; if (!(set.e in EFF)) set.e = ''; set.c = [0, 1, 2].includes(+set.c) ? +set.c : 1; set.id = String(set.id || ''); }; readSet();
  const validId = s => /^[a-z0-9][a-z0-9.\-\[\]]{2,60}$/.test(s || ''), snapSet = () => ({ m: set.m, e: set.e, id: set.id });
  const modelOf = s => MODELS.find(x => x.k === (s || {}).m) || MODELS[0];
  function callOpts(s) {
    let m = modelOf(s); if (m.k === 'inherit' && !canInherit) m = MODELS[1]; const o = { modelTier: m.tier };
    if (m.k === 'custom') { if (validId(s.id)) o.model = s.id; } else if (m.model) o.model = m.model; if (s.e) o.effort = s.e; return o;
  }
  function metaOf(s, r) {
    const o = callOpts(s), m = modelOf(s), out = [], want = m.k === 'custom' ? o.model || '' : m.name;
    if (o.model && r && !r.modelApplied) out.push(`没用上 ${want}，按“${TIER[r.modelTierApplied] || '均衡'}”档答的`); else out.push(o.model ? want : m.k === 'inherit' ? m.name : '“均衡”档');
    if (s.e) out.push(EFF[s.e]); return out.join('，');
  }

  /* ---------- Claude 在不在 ---------- */
  let ai = null, aiSt = 'wait', lim = {}, canInherit = false, noTools = false, noPics = false, off = '';
  const aiReady = App.ai().then(async f => { ai = f; aiSt = f ? 'ok' : 'none'; if (f && f.limits) { lim = await f.limits().catch(() => null) || {}; canInherit = !!(lim.modelTiers && lim.modelTiers.includes('inherit')); } status(); return f; });
  const maxPics = () => Math.min(8, (lim.images && lim.images.maxCount) || 6), picsOk = () => aiSt !== 'ok' || (!noPics && !!lim.images);

  /* ---------- 照片：压小，放进 IndexedDB；它用不了就只留在内存里 ---------- */
  const mem = new Map(), urls = new Map();
  const dbp = new Promise(ok => { try { const r = indexedDB.open('hx-ask', 1); r.onupgradeneeded = () => r.result.createObjectStore('pic'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch (e) { ok(null); } });
  const tx = (mode, fn) => dbp.then(d => d && new Promise(ok => { try { const t = d.transaction('pic', mode), q = fn(t.objectStore('pic')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => ok(null); } catch (e) { ok(null); } }));
  const Pic = {
    put: (k, b) => { mem.set(k, b); return b.arrayBuffer().then(a => tx('readwrite', s => s.put({ a, t: b.type }, k))).catch(() => { }); },
    async get(k) { if (mem.has(k)) return mem.get(k); const v = await tx('readonly', s => s.get(k)); if (!v || !v.a) return null; const b = new Blob([v.a], { type: v.t || 'image/jpeg' }); mem.set(k, b); return b; },
    del(k) { mem.delete(k); if (urls.has(k)) { URL.revokeObjectURL(urls.get(k)); urls.delete(k); } return tx('readwrite', s => s.delete(k)); },
    async url(k) { if (!urls.has(k)) { const b = await Pic.get(k); if (!b) return null; if (!urls.has(k)) urls.set(k, URL.createObjectURL(b)); } return urls.get(k); }
  };
  async function shrink(file, turn) {
    let im, w, h, u; try { im = await createImageBitmap(file, { imageOrientation: 'from-image' }); w = im.width; h = im.height; } catch (e) {
      u = URL.createObjectURL(file); im = new Image(); im.src = u; try { await im.decode(); } catch (e) { URL.revokeObjectURL(u); return null; } w = im.naturalWidth; h = im.naturalHeight;
    }
    if (!w || !h) return null; const k = Math.min(1, 1600 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), cv = document.createElement('canvas'); cv.width = turn ? H : W; cv.height = turn ? W : H; const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); if (turn) { g.translate(H, 0); g.rotate(Math.PI / 2); } g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, W, H); if (im.close) im.close(); if (u) URL.revokeObjectURL(u);
    return new Promise(ok => cv.toBlob(ok, 'image/jpeg', .86));
  }

  /* ---------- 记录 ---------- */
  let items = [];
  const real = s => typeof s === 'string' && !/^\s*Thinking\s*(?:\.{3}|…)?\s*$/i.test(s) ? s : '';                                                   // 正文出来之前送来的 Thinking... 不算字
  function readTurns(a) {                                                                                                      // 坏掉的一问一答拿掉，别让它拖垮整个目录
    const T = a.filter(t => t && typeof t === 'object' && (t.r === 'a' ? real(t.c) : t.r === 'u' && (typeof t.c === 'string' || typeof t.show === 'string'))); T.forEach(t => { if (typeof t.c !== 'string') t.c = t.show; if (t.show != null && typeof t.show !== 'string') delete t.show; if (t.p && !Array.isArray(t.p)) delete t.p; if (t.log && !Array.isArray(t.log)) delete t.log; });
    if (T.length && T[0].r === 'a') T.unshift({ r: 'u', c: '（这一问没有存下来）' }); return T;
  }
  const readItems = () => {
    const a = LS.get(KEY, []); items = (Array.isArray(a) ? a : []).filter(x => x && x.id && Array.isArray(x.turns) && (x.turns = readTurns(x.turns)).length);
    items.forEach(x => { x.id = String(x.id); ['quote', 'where', 'err', 'part'].forEach(k => { if (x[k] != null && typeof x[k] !== 'string') x[k] = ''; }); if (x.part) x.part = real(x.part); if (x.err) x.err = x.err.replace(/「重问」/g, '“重答”').replace(/([^。！？.])$/, '$1。'); if (x.st === 'wait') { x.st = 'err'; x.err = '上次页面关掉时还没答完。'; }
      const end = x.turns[x.turns.length - 1].r; if (x.st === 'done' && end === 'u') { x.st = 'err'; x.err = '这一问没有答案存下来。'; } else if (!/^(done|err|stop)$/.test(x.st)) x.st = end === 'a' ? 'done' : 'err'; if (x.mix && !(Array.isArray(x.mix) && x.mix.length && x.mix.every(Array.isArray))) delete x.mix; });
  }; readItems();
  const ctl = Object.create(null), live = Object.create(null);
  let sum = 0;
  /* 开着两个标签页：别处写了，这边跟着换；正在答的那几页以这边为准，这边刚删的不接回来。
     base 是上次读到或写进去的原文，known 是当时有的页：存储里少了其中哪一页，就是别处删的 */
  const gone = new Set(); let base = JSON.stringify(LS.get(KEY, [])), known = new Set(items.map(x => x.id));
  function pull(mine1) {
    const raw = JSON.stringify(LS.get(KEY, [])); if (raw === base) return false; base = raw; const mine = items, by = new Map(mine.map(x => [x.id, x])); readItems(); const there = new Set(items.map(x => x.id));
    items = items.filter(x => !gone.has(x.id)).map(x => { const o = by.get(x.id); if (!o) return x; if (!mine1 && !ctl[x.id]) { Object.keys(o).forEach(k => { delete o[k]; }); Object.assign(o, x); } return o; })
      .concat(mine.filter(o => !there.has(o.id) && (ctl[o.id] || !known.has(o.id)))).sort((a, b) => (b.t || 0) - (a.t || 0)); known = new Set(items.map(x => x.id)); return true;
  }
  addEventListener('storage', e => { if ((!e.key || e.key === KEY) && pull() && desk) refresh(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && pull() && desk) refresh(); });
  function save() {
    pull(1);
    if (items.length > 80) items.splice(80).forEach(dropPics);
    let s = JSON.stringify(items); while (items.length > 5 && s.length > 900000) { dropPics(items.pop()); s = JSON.stringify(items); }
    if (LS.set(KEY, items)) { base = JSON.stringify(items); known = new Set(items.map(x => x.id)); } else if (!sum++) App.toast('这台设备的存储满了，新的记录刷新后可能不在');
  }
  const dropPics = it => it.turns.forEach(t => (t.p || []).forEach(k => Pic.del(k)));
  let pics = LS.get('hx-ask-pics', []); if (!Array.isArray(pics)) pics = [];
  const readHeld = () => Object.fromEntries(Object.entries(LS.get('hx-ask-held', {}) || {}).filter(x => Array.isArray(x[1]))); let held = readHeld();
  addEventListener('restore', () => { items.forEach(x => { if (ctl[x.id]) ctl[x.id].abort(); }); readItems(); base = JSON.stringify(LS.get(KEY, [])); known = new Set(items.map(x => x.id)); readSet(); const a = LS.get('hx-ask-pics', []); pics = Array.isArray(a) ? a : []; held = readHeld(); bk = readBk(); dk = ''; });   // 首页恢复了备份：内存里这份是旧的，不重读就会盖回去
  (async () => {   // 没人要的照片清掉；照片只给最近三十页留着
    const use = new Set(pics.concat(...Object.values(held))); items.slice(0, 30).forEach(x => x.turns.forEach(t => (t.p || []).forEach(k => use.add(k)))); const all = await tx('readonly', s => s.getAllKeys()); (all || []).forEach(k => { if (!use.has(k)) Pic.del(k); });
    for (const h in held) if (!(held[h] = held[h].filter(k => mem.has(k) || (all || []).includes(k))).length) delete held[h];
    const ok = []; for (const k of pics) if (await Pic.get(k)) ok.push(k); if (ok.length !== pics.length) { pics = ok; LS.set('hx-ask-pics', pics); drawPics(); }
  })();

  /* ---------- 公式变成能抄的文字 ---------- */
  const CMD = { times: '×', cdot: '·', div: '÷', approx: ' ≈ ', le: ' ≤ ', leq: ' ≤ ', ge: ' ≥ ', geq: ' ≥ ', ne: ' ≠ ', neq: ' ≠ ', lt: ' < ', gt: ' > ', ll: ' ≪ ', gg: ' ≫ ', pm: '±', mp: '∓', to: ' → ', rightarrow: ' → ', longrightarrow: ' → ', leftarrow: ' ← ', Rightarrow: ' ⇒ ', implies: ' ⇒ ', rightleftharpoons: ' ⇌ ', leftrightharpoons: ' ⇌ ', uparrow: '↑', downarrow: '↓', propto: ' ∝ ', infty: '∞', ominus: '⊖', circ: '°', degree: '°', prime: '′', ldots: '…', cdots: '…', dots: '…', mid: '|', vert: '|', Vert: '‖', parallel: '‖', '|': '‖', sum: 'Σ', prod: 'Π', int: '∫', partial: '∂', therefore: '∴', because: '∵', equiv: ' ≡ ', sim: '~', quad: ' ', qquad: '  ', ',': ' ', ';': ' ', ':': ' ', ' ': ' ', '!': '', '%': '%', '{': '{', '}': '}', '$': '$', '_': '_', '&': '&', '#': '#', '\\': '\n', newline: '\n', left: '', right: '', big: '', Big: '', bigl: '', bigr: '', displaystyle: '', textstyle: '', limits: '', nonumber: '', hline: '', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'θ', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω' };
  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '−': '⁻', n: 'ⁿ', '⊖': '⊖', '°': '°', '′': '′' }, DIG = '₀₁₂₃₄₅₆₇₈₉';
  const macro = n => n === 'ph' ? (App.set.phi ? '\\varphi' : 'E') : (window.TEX_MACROS || {})['\\' + n];
  function tx1(s, txt) {
    let i = 0, o = '';
    const arg = () => { while (s[i] === ' ') i++; if (s[i] === '{') { let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === '\\') { j++; continue; } if (s[j] === '{') d++; else if (s[j] === '}' && !--d) break; } const r = s.slice(i + 1, j); i = j + 1; return r; } if (s[i] === '\\') { const m = /^\\([a-zA-Z]+|[^])/.exec(s.slice(i)); if (m) { i += m[0].length; return m[0]; } } return s[i++] || ''; };
    const opt = () => { if (s[i] !== '[') return ''; const j = s.indexOf(']', i), r = s.slice(i + 1, j < 0 ? s.length : j); i = j < 0 ? s.length : j + 1; return r; };
    while (i < s.length) {
      const c = s[i];
      if (c === '\\') {
        const m = /^\\([a-zA-Z]+|[^])?/.exec(s.slice(i)), n = m[1] || ''; i += m[0].length;
        if (/^[dt]?frac$/.test(n)) { const a = tx1(arg()).trim(), b = tx1(arg()).trim(); const f = (/.[+−=]/.test(a) ? `(${a})` : a) + '/' + (/[+−·×/=\s]/.test(b) ? `(${b})` : b); o += /[\wα-ωΑ-Ω]\s?$/.test(o) || /^\s*(\\(l[gn]|log|ln|exp|left|text|mathrm|ph|frac)|[A-Za-z0-9([])/.test(s.slice(i)) ? `(${f})` : f; }
        else if (/^(lg|ln|log|exp|sin|cos|max|min)$/.test(n)) o += (/[\w)]$/.test(o) ? ' ' : '') + n + (/^\s*[\\([^_]/.test(s.slice(i)) && !/^\s*\\(ch|mathrm|text|ph|K)/.test(s.slice(i)) ? '' : ' ');
        else if (n === 'sqrt') { const k = opt(), a = tx1(arg()); o += (k ? tx1(k) + '次' : '') + `√(${a})`; }
        else if (/^(text|mbox|textrm|textbf)$/.test(n)) o += tx1(arg(), 1); else if (/^(math(rm|bf|it|sf|cal|bb)|operatorname\*?|boldsymbol|bm|boxed|underline|overbrace|underbrace|cancel|vphantom|hphantom|phantom|smash|mathop)$/.test(n)) { const a = arg(); if (!/phantom/.test(n)) o += tx1(a); }
        else if (n === 'overline' || n === 'bar') { const a = tx1(arg()); o += a.length === 1 ? a + '\u0304' : a; } else if (/^(xrightarrow|xlongequal|xrightleftharpoons)$/.test(n)) { opt(); const a = tx1(arg()).trim(); o += (n === 'xlongequal' ? ' = ' : n === 'xrightarrow' ? ' → ' : ' ⇌ ') + (a ? `(${a}) ` : ''); }
        else if (/^(over|under)set$|^stackrel$/.test(n)) { const a = tx1(arg()).trim(), b = tx1(arg()).trim(); o += /^[=→⇌]$/.test(b) ? ` ${b}(${a}) ` : b; } else if (n === 'begin') { arg(); if (s[i] === '{') arg(); } else if (n === 'end') arg(); else if (n === 'tag') o += `（${tx1(arg(), 1)}）`;
        else if (macro(n) != null) { let b = macro(n); if (b.includes('#1')) b = b.split('#1').join(arg()); o += tx1(b); }
        else if (n in CMD) o += CMD[n]; else if (n) o += n;
      } else if (c === '^') { i++; const a = tx1(arg()).replace(/\s/g, ''); o += [...a].every(x => x in SUP) ? [...a].map(x => SUP[x]).join('') : a.length === 1 ? '^' + a : `^(${a})`; }
      else if (c === '_') { i++; const a = tx1(arg()).trim(); o += /^\d+$/.test(a) ? [...a].map(d => DIG[d]).join('') : /^[a-z]{1,3}\d?$/.test(a) ? a : `(${a})`; }
      else if (c === '{' || c === '}' || (c === '&' && !txt)) i++; else if (txt) { o += c; i++; }
      else if (c === ' ' || c === '\n' || c === '~') { if (c === '~') o += ' '; i++; } else if (c === '=' || c === '<' || c === '>') { o += ` ${c} `; i++; } else if (c === '+') { o += ' + '; i++; }
      else if (c === '-') { o += /[\w)\]⊖⁰¹²³⁴-⁹₀-₉°²³]\s*$/.test(o) ? ' − ' : '−'; i++; } else if (c === "'") { o += '′'; i++; } else { o += c; i++; }
    }
    return o;
  }
  const MATH = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([\s\S]+?\\\))/;
  const inner = m => m.replace(/^(\$\$|\$|\\\[|\\\()|(\$\$|\$|\\\]|\\\))$/g, '');
  const texOne = m => tx1(ce(inner(m))).replace(/[ \t]{2,}/g, ' ').replace(/ *\n */g, '\n').replace(/([([]) +/g, '$1').trim();
  const refText = (id, k) => k ? '' : App.title(id) === id ? '' : `“${App.plain(App.title(id))}”`;
  function texText(s) {
    return String(s || '').split(MATH).map((x, i) => i % 2 ? texOne(x) : x.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/\[\[(lab:|r:)?([\w/-]+)\]\]/g, (_, k, id) => refText(id, k)).replace(/^[ \t]*#{1,6}[ \t]+/gm, '')).join('').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
  }
  // 万一写成 mhchem 的 \ce{}，换成页面认得的写法
  function ce(s) {
    if (!s.includes('\\ce{')) return s;
    return s.replace(/\\ce\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_, x) => '\\mathrm{' + x.split(/(\s*<=>\s*|\s*->\s*|\s*=\s*|\s+\+\s+)/).map((p, i) => i % 2 ? (p.includes('<=>') ? '\\rightleftharpoons ' : p.includes('->') ? '\\rightarrow ' : p.includes('=') ? '=' : '+') : p.trim().replace(/\^\{?(\d*[+-])\}?/g, '^{$1}').replace(/([A-Za-z)\]])(\d+)(?![+-])/g, '$1_{$2}').replace(/([A-Za-z)\]\}])([+-])$/, '$1^{$2}')).join('') + '}');
  }

  /* ---------- 配平：原子和电荷列成方程组，用分数消元 ---------- */
  function species(raw) {
    let s = raw.normalize('NFKC').replace(/\$|\\ch|\\mathrm|\s|↑|↓|\\uparrow|\\downarrow|\((?:s|l|g|aq)\)$/g, '').replace(/−/g, '-').replace(/_\{(\d+)\}|_(\d+)/g, '$1$2'), q = 0, name = s;
    if (/^\{.*\}$/.test(s)) s = s.slice(1, -1); let m = /\^\{?(\d*)([+-])\}?$/.exec(s);
    if (m) s = s.slice(0, m.index); else if ((m = /^([A-Z][a-z]?)(\d)([+-])$/.exec(s))) { s = m[1]; m = [0, m[2], m[3]]; } else if ((m = /(\d)(\d)([+-])$/.exec(s))) { s = s.slice(0, m.index + 1); m = [0, m[2], m[3]]; } else if ((m = /\](\d)([+-])$/.exec(s))) { s = s.slice(0, m.index + 1); m = [0, m[1], m[2]]; } else if ((m = /([+-])$/.exec(s))) { s = s.slice(0, m.index); m = [0, '', m[1]]; }
    if (m) q = (m[1] ? +m[1] : 1) * (m[2] === '-' ? -1 : 1); name = App.plain(s.replace(/(\D|^)(\d+)/g, (_, a, d) => /[A-Za-z)\]]/.test(a) ? `${a}_{${d}}` : _)) + (m ? App.plain(`^{${Math.abs(q) > 1 ? Math.abs(q) : ''}${q < 0 ? '-' : '+'}}`) : '');
    const tex = '\\ch{' + s.replace(/([A-Za-z)\]])(\d+)/g, '$1_{$2}').replace(/[·.*]/g, '\\cdot ') + (m ? `^{${Math.abs(q) > 1 ? Math.abs(q) : ''}${q < 0 ? '-' : '+'}}` : '') + '}', at = {}; if (/^e$/.test(s)) return { name: 'e⁻', tex: '\\ch{e^-}', at: {}, q: -1 };
    s.split(/[·.*•]/).forEach(p => { const h = /^(\d+)(?=[A-Z([])/.exec(p), k = h ? +h[1] : 1; if (h) p = p.slice(h[0].length); const st = [{}]; const re = /([A-Z][a-z]?)(\d*)|([([{])|([)\]}])(\d*)/g; let x, n = 0; while ((x = re.exec(p))) { n += x[0].length; if (x[1]) st[st.length - 1][x[1]] = (st[st.length - 1][x[1]] || 0) + (+x[2] || 1); else if (x[3]) st.push({}); else { const a = st.pop(); if (!st.length) throw new Error(`“${raw}”的括号没配上`); for (const e in a) st[st.length - 1][e] = (st[st.length - 1][e] || 0) + a[e] * (+x[5] || 1); } } if (st.length > 1 || n !== p.length || !p) throw new Error(`看不懂“${raw.trim()}”`); for (const e in st[0]) at[e] = (at[e] || 0) + st[0][e] * k; });
    return { name, tex, at, q };
  }
  const gcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
  function balance(eq) {
    const s = String(eq).normalize('NFKC').replace(/\\rightleftharpoons|\\rightarrow|\\to|<=>|-->|->|=>|→|⇌|⇒|==+/g, '='), side = s.split('='); if (side.length !== 2) throw new Error('方程式要写成“反应物 = 生成物”');
    const part = t => (/\s\+\s/.test(t) ? t.split(/\s+\+\s+/) : t.split(/\+(?=[A-Z([])/)).map(x => x.trim()).filter(Boolean).map(x => x.replace(/^\d+\s*(?=[A-Z([e])/, '')).map(species), L = part(side[0]), R = part(side[1]), all = L.concat(R), n = all.length; if (!L.length || !R.length) throw new Error('方程式缺了一边');
    const el = [...new Set(all.flatMap(x => Object.keys(x.at)))], A = el.map(e => all.map((x, j) => [BigInt((x.at[e] || 0) * (j < L.length ? 1 : -1)), 1n])); if (all.some(x => x.q)) A.push(all.map((x, j) => [BigInt(x.q * (j < L.length ? 1 : -1)), 1n]));
    const fx = ([a, b]) => { const g = gcd(a, b) || 1n; return b < 0n ? [-a / g, -b / g] : [a / g, b / g]; }, mul = (x, y) => fx([x[0] * y[0], x[1] * y[1]]), sub = (x, y) => fx([x[0] * y[1] - y[0] * x[1], x[1] * y[1]]), piv = []; let r = 0;
    for (let c = 0; c < n && r < A.length; c++) { const p = A.findIndex((w, i) => i >= r && w[c][0]); if (p < 0) continue; [A[r], A[p]] = [A[p], A[r]]; const v = A[r][c]; A[r] = A[r].map(x => mul(x, [v[1], v[0]])); A.forEach((w, i) => { if (i !== r && w[c][0]) { const f = w[c]; A[i] = w.map((x, j) => sub(x, mul(f, A[r][j]))); } }); piv.push(c); r++; }
    const free = [...Array(n).keys()].filter(c => !piv.includes(c)); if (!free.length) throw new Error('配不平：两边的元素或电荷对不上，检查有没有漏写的物质'); if (free.length > 1) throw new Error('有不止一种配平办法，要先定下哪个氧化剂对哪个还原剂');
    const v = Array(n).fill([0n, 1n]); v[free[0]] = [1n, 1n]; piv.forEach((c, i) => { v[c] = fx([-A[i][free[0]][0], A[i][free[0]][1]]); }); const l = v.reduce((a, x) => a * x[1] / gcd(a, x[1]), 1n); let k = v.map(x => x[0] * l / x[1]); const g = k.reduce((a, x) => gcd(a, x), 0n) || 1n; k = k.map(x => x / g); if (k.every(x => x <= 0n)) k = k.map(x => -x);
    if (k.some(x => x <= 0n)) throw new Error('配不平：有物质写错了边，或者多写了一种'); const w = (q, a) => (a > 1n ? a + (q === 't' ? '' : ' ') : ''), join = (q, f) => L.map((x, i) => w(q, k[i]) + f(x)).join(' + ') + ' = ' + R.map((x, i) => w(q, k[L.length + i]) + f(x)).join(' + ');
    return { k: k.map(Number), text: join('p', x => x.name), tex: '$' + join('t', x => x.tex) + '$' };
  }

  /* ---------- 翻书 ---------- */
  const norm = s => String(s).normalize('NFKC').toLowerCase().replace(/−/g, '-').replace(/\\varphi|\\ph\b/g, 'φ').replace(/[$\\{}^_]/g, ''); let IDX = null;
  const STOPW = new Set('的是 什么 怎么 为什 么会 一个 哪个 下列 关于 说法 正确 错误 的说 法中 中正 确的 如果 这个 那个 可以 应该 我们 请问 解释 一下 这题 这道 道题 是什 列说 说法'.split(' '));
  function terms(q) { const t = new Set(); norm(q).split(/[^\u4e00-\u9fffa-z0-9α-ωφ+\-()]+/).forEach(w => w.split(/([\u4e00-\u9fff]+)/).forEach(x => { if (!x) return; if (/[\u4e00-\u9fff]/.test(x)) { if (x.length < 6 && x.length > 1) t.add(x); for (let i = 0; i + 2 <= x.length; i++) if (!STOPW.has(x.slice(i, i + 2))) t.add(x.slice(i, i + 2)); } else if (x.length > 1 && !/^[-+()\d.]+$/.test(x)) t.add(x); })); return [...t].slice(0, 40); }
  async function find(q, k = 6) {
    if (!IDX) IDX = (await App.data('search')).map(r => ({ id: r[0], s: r[1], title: r[2], raw: r[3], t: norm(r[2]), x: norm(r[3]) })); const W = terms(q), sc = new Map(); let all = 0; if (!W.length) return [];
    for (const w of W) { const hit = []; for (const r of IDX) { const a = r.t.includes(w), b = r.x.indexOf(w); if (a || b >= 0) hit.push([r, a, b]); } const v = Math.log(1 + IDX.length / (hit.length + 1)) * (w.length > 2 ? 1.6 : 1); if (hit.length) all += v; for (const [r, a, b] of hit) { const o = sc.get(r) || { r, v: 0, at: -1, w: 0, c: 0 }; o.c += v; o.v += v * ((a ? 5 : 0) + (b >= 0 ? (r.x.indexOf(w, b + 1) >= 0 ? 1.5 : 1) : 0)); if (b >= 0 && v > o.w) { o.w = v; o.at = b; } sc.set(r, o); } }
    return [...sc.values()].map(o => { o.v *= G.nodes[o.r.id] ? 1 : .55; return o; }).sort((a, b) => b.v - a.v).slice(0, k).map(({ r, at, v, c }) => ({ id: G.nodes[r.id] ? r.id : r.s, title: G.nodes[r.id] ? r.title : App.title(r.s), sec: App.title(r.s), text: r.raw.slice(Math.max(0, at - 50), Math.max(0, at - 50) + 170), v, c: c / (all || 1) }));
  }
  const near = x => (x.v > 40 && x.c > .2) || (x.v > 22 && x.c > .45);   // 够不够像
  function htmlText(h) {
    const d = new DOMParser().parseFromString(h, 'text/html').body; $$('script,style,button,canvas,svg,.widget,.lab,.guess,.node-tools', d).forEach(x => x.remove()); $$('td,th', d).forEach(x => x.append(' | ')); $$('p,li,div,h1,h2,h3,h4,tr,br', d).forEach(x => x.after('\n'));
    return d.textContent.replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n').trim();
  }
  async function station(id, full) {
    if (G.sec[id]) return { id, title: App.title(id), stations: G.sec[id].nodes.map(n => ({ id: n, title: G.nodes[n].t, kind: App.KIND[G.nodes[n].k] })) }; const n = G.nodes[id]; if (!n) return null;
    const [st, why] = await Promise.all([App.data('st'), App.data('why').catch(() => ({}))]), y = why[id] || {}; let text = htmlText(st[id] || n.note || '');
    if (full) try { const s = await App.sec(n.s), d = new DOMParser().parseFromString(s.html, 'text/html').getElementById(id); if (d) text = htmlText(d.innerHTML); } catch (e) { }
    return { id, title: n.t, kind: App.KIND[n.k], sec: App.title(n.s), text: cut(text, full ? 6000 : 2600), reason: y.w || undefined, needs: (n.d || []).slice(0, 6).map(x => ({ id: x, title: App.title(x) })), experiments: (G.x || {})[id] };
  }

  /* ---------- 给 Claude 的工具，全在这个页面里算 ---------- */
  const reagKey = s => norm(s).replace(/[\s()·]/g, '');
  function reagent(C, s) { const R = C.D.reagent, k = reagKey(s); return R.find(r => r.id === s) || R.find(r => reagKey(r.id) === k || reagKey(r.nm) === k) || R.find(r => reagKey(r.f || '') === k) || null; }
  const spName = (C, id) => App.plain(id === 'H2O' ? 'H_2O' : (C.byId[id] || { f: id }).f || id), num = x => +(+x).toPrecision(3);
  const eqText = (C, q) => { const f = r => ([k, i]) => (k > 1 ? k + ' ' : '') + spName(C, i) + (r && C.byId[i] && C.byId[i].gas ? '↑' : r && C.kind(i) === 's' ? '↓' : ''); return q.l.map(f(0)).join(' + ') + ' = ' + q.r.map(f(1)).join(' + '); };
  async function mix(list, temp) {
    const C = await App.chem(), v = C.vessel(), out = [], used = []; if (!Array.isArray(list) || !list.length) throw new Error('要给 [[试剂 id, mL], …]'); if (list.length > 8) throw new Error('一次最多倒八样');
    for (const x of list) { const id = Array.isArray(x) ? x[0] : x && x.id, r = reagent(C, String(id || '')), a = Math.min(50, Math.max(.05, +(Array.isArray(x) ? x[1] : x && x.mL) || 2)); if (!r) throw new Error(`架上没有“${id}”。有：${C.D.reagent.map(r => r.id).join(' ')}`); used.push([r.id, a, r.nm]); }
    for (let i = 0; i < used.length; i++) { const [id, a, nm] = used[i]; await new Promise(r => setTimeout(r)); const o = temp > 25 && i === used.length - 1 ? { temp: Math.min(100, +temp) } : {}, r = C.pour(v, id, a, o), e = r.st.eq; out.push({ add: `${nm} ${a} mL`, see: r.text, pH: e ? num(e.pH) : undefined, eq: r.eqs.map(q => eqText(C, q)), also: r.passing && r.passing.eqs.length ? r.passing.eqs.map(q => eqText(C, q)) : undefined, slow: r.st.pending && r.st.pending.length ? '放一会儿还会有变化' : undefined }); }
    return { used, out };
  }
  const ABC = 'ABCDEFGH', clean = s => String(s == null ? '' : s).trim().split(MATH).map((x, i) => i % 2 ? (d => d + ce(inner(x)).trim().replace(/\s*\n\s*/g, ' ').replace(/</g, '\\lt ').replace(/>/g, '\\gt ') + d)(/^(\$\$|\\\[)/.test(x) ? '$$' : '$') : x.replace(/\*\*/g, '').replace(/\[\[(lab:|r:)?([\w/-]+)\]\]/g, (_, k, id) => refText(id, k)).replace(/</g, '＜').replace(/>/g, '＞')).join('');
  const isYes = s => /^(对|正确|√|✓|true|T)$/i.test(s), isNo = s => /^(错|错误|不对|×|✗|false|F)$/i.test(s);
  /* 存一道题。choice 的 a 是序号，judge 的 a 是真假，其余都按 open 存成文字。字都是纯文本加 $…$ */
  function keepQ(x, src, pick) {
    const o = (Array.isArray(x.o) ? x.o : []).map(clean).filter(Boolean), n = (Array.isArray(x.n) ? x.n : [x.n]).filter(i => G.nodes[i]).slice(0, 4), m = { id: uid('my-'), q: clean(x.q), why: clean(x.why), n, src }; let a = typeof x.a === 'string' ? x.a.trim() : x.a; if (!m.q) throw new Error('没有题干');
    const L = /^[A-H]$/i.test(a) ? ABC.indexOf(a.toUpperCase()) : Number.isInteger(a) ? a : -1;
    if (o.length > 1 && L >= 0 && L < o.length) { m.type = 'choice'; m.o = o; m.a = L; if (x.trap) m.trap = x.trap.map((t, i) => i === L || !t ? null : clean(t)); } else if (!o.length && (typeof a === 'boolean' || isYes(a) || isNo(a))) { m.type = 'judge'; m.a = a === true || isYes(a); } else { m.type = 'open'; if (o.length) m.q += '\n' + o.map((t, i) => `${ABC[i]}. ${t}`).join('\n'); m.a = clean(a); }
    const id = App.mine.add(m); if (!id) return null; App.learn.log(id, pick == null ? null : pick, 0); return id;
  }
  function tools(it, note) {
    const S = (p, req) => ({ type: 'object', properties: p, required: req }), str = d => ({ type: 'string', description: d });
    return [
      { name: 'find_in_book', description: '按关键词翻这本书，返回最相关的站（id、标题、所在节、命中的一段）。答题前先用它找依据和常数，一次调用给一道题的关键词。', inputSchema: S({ q: str('几个关键词，如“能斯特方程 pH 高锰酸钾”') }, ['q']), async execute({ q }) { note('翻书：' + few(q, 20)); const r = await find(q, 6); return r.length ? r.map(({ v, c, ...x }) => Object.assign(x, (G.x || {})[x.id] ? { experiments: G.x[x.id] } : 0)) : '没有翻到，换个词。'; } },
      { name: 'read_station', description: '读一站的原文结论、理由和它依赖的站；给节的 id（如 s73-potential）就列出这一节的站。', inputSchema: S({ id: str('站或节的 id') }, ['id']), async execute({ id }) { const r = await station(String(id)); if (!r) throw new Error('没有这一站，先用 find_in_book 找 id'); note('读：' + r.title); return r; } },
      { name: 'mix_reagents', description: '在页面的实验台里依次倒试剂，返回每一步算出来的现象、pH 和方程式。写反应现象、沉淀溶不溶、颜色之前先用它核对。试剂 id 用化学式，浓酸浓碱后面加 c（HClc），固体单质加 0（Zn0）。', inputSchema: S({ list: { type: 'array', description: '[[试剂 id, mL], …]，按倒的顺序', items: { type: 'array', items: {} } }, temp: { type: 'number', description: '最后加热到多少摄氏度，不加热就不填' } }, ['list']), async execute({ list, temp }) { const r = await mix(list, temp); note('倒试剂：' + r.used.map(x => x[2]).join('，')); it.mix = r.used.map(x => [x[0], x[1]]); return r.out; } },
      { name: 'solve', description: '解题机：按模板精确计算并给出规范步骤。先只给 q（如“缓冲溶液 pH”）查有哪些模板和要填的量，再给 id 和 v 去算。计算题用它核对数值。', inputSchema: S({ q: str('找模板的关键词'), id: str('模板 id'), v: { type: 'object', description: '{量的键: 数值}' } }, []), async execute({ q, id, v }) {
        let M; try { M = await App.solve(); } catch (e) { } if (!M) throw new Error('解题机现在打不开，自己算'); const t = id && M.get(id), brief = t => ({ id: t.id, t: t.t, say: t.say, in: (t.in || []).map(x => ({ k: x.k, t: x.t, u: x.u, v: x.v, opt: x.opt })) });
        if (!t) { note('找解法：' + few(q || id, 20)); const f = (M.find(String(q || id || '')) || []).slice(0, 4); return f.length ? f.map(x => brief(M.get(x.id || x) || x)) : '没有对得上的模板，自己算。'; }
        if (!v || !Object.keys(v).length) return brief(t); note('核算：' + t.t); const d = {}; (t.in || []).forEach(x => { d[x.k] = x.v; }); const r = await M.run(id, Object.assign(d, v)); return { ans: r.ans, steps: r.steps, check: r.check, warn: r.warn }; } },
      { name: 'balance', description: '配平方程式，原子和电荷都守恒。物质之间写“ + ”，离子写 Fe^3+、MnO4^-。', inputSchema: S({ eq: str('如 MnO4^- + Fe^2+ + H^+ = Mn^2+ + Fe^3+ + H2O') }, ['eq']), execute({ eq }) { note('配平：' + few(eq, 26)); const r = balance(eq); return { text: r.text, tex: r.tex }; } },
      { name: 'save_question', description: '把一道题存进错题本。只在读者明确要求存的时候用。', inputSchema: S({ q: str('题干'), o: { type: 'array', items: { type: 'string' }, description: '选项，没有就不填' }, a: str('选择题填字母，判断题填 对 或 错，其余填答案'), type: str('choice、judge 或 open'), why: str('一两句理由'), n: { type: 'array', items: { type: 'string' }, description: '相关的站 id' } }, ['q', 'a']), execute(x) { const id = keepQ(x, it.id); if (!id) throw new Error('这台设备存不下了'); note('存进错题本'); App.toast('存进错题本了', '撤掉', () => App.mine.del(id)); return '存好了'; } }
    ].slice(0, (lim.tools && lim.tools.maxCount) || 6);
  }

  /* ---------- 说给 Claude 的话 ---------- */
  function rules(hasTools) {
    const c = App.set.c592 === '0.059' ? '0.059' : '0.0592', say = String(LS.get('hx-ask-say', '') || '').trim();
    return `你在一本自学网页书里给一名大一学生答疑，课本是南京大学出版社《无机及分析化学》（许兴友，2023）。读者常拍题来问，答案要写成卷面上的样子。

规矩
- 用中文，像助教在旁边说。先给结果，再给理由。不客套，不复述问题，不夸，不用感叹号和表情。
- 常数和说法以这本书为准：R = 8.314，F = 96485，标准压力 100 kPa，298.15 K，水的离子积 1.0×10^-14。解离常数、溶度积、标准电极电势先看题目给的，题目没给就查书里的值。
- 判断题按课本结论给对或错；更严格的说法和课本不同时，先给课本答案，再补一句差别。
- 电极电势写 $\\ph$，标准电极电势写 $\\ph\\st$；电动势写 $E$、$E\\st$。能斯特方程的系数用 ${c} V。
- 计算写成卷面步骤：已知、公式、代入（带单位）、结果。有效数字跟着题目走，单位不能丢。
- 数学和化学式都放进 $…$，化学式写 $\\ch{SO_4^{2-}}$ 这种，反应写 $\\ch{Ag^+ + Cl^-}=\\ch{AgCl}\\downarrow$。单位写 $0.10\\unit{mol\\cdot L^{-1}}$。独立的长式子用 $$…$$ 单独一行。
- 拿不准就明说哪里拿不准。照片里看不清的字写“看不清”，不猜。
${hasTools ? `- 先查再答：用工具翻书找依据，涉及现象的倒一遍试剂，方程式配平一遍，计算题用解题机核对。几道题的查询放在同一轮里并行发出，最多查两三轮就动笔。查的过程不要写出来，调用工具之前不要写任何字。
` : ''}- 引用书里的站，写成 [[站 id]]（只写${hasTools ? '工具返回的' : '下面材料里出现过的'} id），页面会变成能点的小签。书上的实验写 [[lab:实验 id]]。

题目（选择、判断、填空、计算，照片里的每一道都算）一律按下面的格式，一道不漏，符号照抄，方便页面排版：
【答案】1 B；2 AC；3 错；4 $0.34\\unit{V}$
## 1
答案：B
题目：原题的题干，一字不改
- A 错：选项原文｜为什么错，一句
- B 对：选项原文｜为什么对，一句
理由：没有选项的题在这里说清为什么
步骤：
1. 计算题的完整步骤，一行一步，每行都能照抄
依据：[[站 id]] [[站 id]]
易错：最容易错在哪，一句，没有就不写
没有选项、步骤的题省掉那几行。【答案】那一行要在想清楚全部题目之后写，必须和下面一致。题号照卷子上的写；分几道大题、每道又从 1 数起的，写成“二、1”，题号不能重。

只是问概念时不用上面的格式：直接回答，一般不超过三百字，末尾另起一行写“依据：”加站的小签。${say ? '\n\n读者自己加的要求（和格式冲突时以格式为准）\n' + cut(say, 600) : ''}`;
  }
  /* 拍课本来对：书里“对着课本看”那张纸条点过来的，整段规矩另写，不用题目的格式 */
  const pagesOf = id => App.pages(G.sec[id].p);
  function bookRules(hasTools, id) {
    const s = G.sec[id], say = String(LS.get('hx-ask-say', '') || '').trim();
    return `你帮一名大一学生把一本自学网页书和课本对齐。课本是南京大学出版社《无机及分析化学》（许兴友、许冬冬、刘英红主编，2023 年第 1 版）。照片是读者拍的课本书页，要对的是第 ${s.num} 节，在课本 ${pagesOf(id)}。${s.num === '4.1' ? '课本的 4.1、4.2、4.3 三节在网页书里合成了这一节，三节的书页都算。' : ''}后面附了网页书这一节的全文，每一站开头的〔〕里是它的 id。逐条比完，读者要知道卷子上照哪个写。

比什么
- 定义里的条件和措辞，公式的写法和正负号，常数和数据的数值、单位、有效数字，符号，例题的已知量和答案，分类和名称。
- 意思一样、只是说法不同的不写。数值只差末位也算不一样，要写。
- 只比照片里拍到的。没拍到的页不猜，也不说课本没有。看不清的字写“看不清”。
- 课本自己印错的（代数、配平、单位、正负号对不上）指出来，写明是怎么看出来的。
- 两种写法都说得通时，卷子上照课本写。
- 用中文，直接写结果。不客套，不夸，不用感叹号和表情。
${hasTools ? '- 课本有而这一节没有的，先用 find_in_book 查别的节写没写，写了就给那一站的小签。几条放在同一轮里并行查。查的过程不写出来，调用工具之前不要写任何字。\n' : ''}
怎么写
第一行写总数，如：不一样 2 处，课本有而这里没有的 3 条。照片不是这一节的书页，就在第一行说清楚拍到的是什么，下面都不写。
接着写下面四段，标题照抄，每条单独一行，用“- ”开头，不编号，不写【答案】。哪一段没有内容，就只写“没有”两个字。
### 不一样的
- 第几页，课本写的是什么，这里写的是什么，答案会不会跟着变，卷子上照哪个写 [[站 id]]
### 课本有，这里没有
- 第几页，要点用自己的话写一两句，公式写全。不整段抄课本
### 这里有，这几页上没有
- 一行列完站的小签，不解释
### 对得上的
- 一行列完站的小签
站的小签写成 [[站 id]]，只用下面出现过的或工具返回的 id。数学和化学式都放进 $…$，化学式写 $\\ch{SO_4^{2-}}$ 这种，电极电势写 $\\ph$，标准态写 $\\st$，单位写 $0.10\\unit{mol\\cdot L^{-1}}$。
读者接着问时，直接回答，不再套上面的四段。${say ? '\n\n读者自己加的要求\n' + cut(say, 600) : ''}`;
  }
  // 这一节的全文，发的时候现取，不存进记录。站前面标上 id；太长就先丢推导，再把每一站截短
  async function bookText(id) {
    const d = new DOMParser().parseFromString((await App.sec(id)).html, 'text/html').body, tag = () => $$('.node', d).forEach(a => a.prepend(`〔${a.id}〕`)); $$('.toc-note,.chain', d).forEach(x => x.remove()); tag(); let t = htmlText(d.innerHTML);
    if (t.length > 26000) { $$('.part,details', d).forEach(x => { if (!x.classList.contains('stmt')) x.remove(); }); t = htmlText(d.innerHTML); } if (t.length > 26000) { const a = t.split(/(?=〔)/), k = Math.floor(26000 / a.length); t = a.map(x => cut(x, Math.max(k, 500))).join('\n'); }
    return `【网页书第 ${G.sec[id].num} 节“${G.sec[id].title}”的全文】\n${cut(t, 30000)}`;
  }
  const MODE = { full: ['逐题讲', '把照片里的题逐道做完，按格式写。'], ans: ['只要答案', '只要答案。写【答案】那一行，每题下面只留“答案”和“理由”两行，理由一句话。'], mark: ['批改我写的', '照片里有我自己写的答案。逐题批改：在“答案”下面加一行“你写的：……（对）”或“你写的：……（错）”，计算题指出是哪一步开始错的，其余按格式写。没写的题照常做。'] };
  async function context(about, quote, q, lvl) {
    const p = []; let where = ''; const ids = (about || []).filter(x => G.nodes[x] || G.sec[x]);
    if (ids.length) { where = ids.map(x => App.plain(App.title(x))).join('，'); p.push('【位置】' + where); }
    if (lvl) for (const id of ids.slice(0, 3)) { const s = await station(id, lvl === 2 && ids.length < 3).catch(() => null); if (s) p.push(`【书里的「${s.title}」，id ${id}】\n` + (s.text ? s.text + (s.reason ? '\n理由：' + s.reason : '') : s.stations.map(x => `${x.id} ${x.title}`).join('；'))); }
    if (lvl && (q || quote)) { const got = await find((q || '') + ' ' + cut(quote, 200), 3).catch(() => []), more = got.filter(x => G.nodes[x.id] && !ids.includes(x.id) && near(x)).slice(0, 2); for (const x of more) { const s = await station(x.id).catch(() => null); if (s) p.push(`【书里可能有关的「${s.title}」，id ${x.id}】\n` + cut(s.text, 700)); } }
    if (quote) p.push('【读者选中的文字】\n' + cut(quote, 2400)); return { text: p.join('\n\n'), where };
  }

  /* ---------- 把回答拆成题 ---------- */
  const reHead = /^\s*#{1,5}\s*(.*?)\s*#*$/, reNo = /^(?:\**)[（(]?(?:第\s*)?([0-9０-９]+(?:\s*(?:[-–.．]\s*[（(]?|[（(])\s*[0-9]+\s*[）)]?)?|[一二三四五六七八九十]{1,3})\s*[）)]?\s*(?:题|小题)?(?:\**)\s*(?:$|[：:.、．]\s*(.*)$|(?=[（(【\s](?:.{0,4}[选断空算答]|.{0,3}题)|[单多]选|判断|填空|计算|简答)(.*)$)/, reBig = /^\**\s*(?:第\s*)?([一二三四五六七八九十])\s*(?:大题)?\s*[、.．：:]?\s*\**\s*(?=\S*(?:选择|单选|多选|判断|填空|计算|简答|问答|配平|大题))(.*)$/, rePre = /^\**\s*([一二三四五六七八九十])\s*[、.．（(]?\s*(?=[（(]?\d)/, reOpt = /^\s*[-*•·]?\s*\**\s*[（(]?([A-H])[）)]?\s*[.．、:：]?\s*\**\s*(对|错|正确|错误|✓|✔|√|✗|✘|×)\s*\**\s*[：:，,。.]?\s*(.*)$/, reKey = /^\s*[-*•]?\s*\**(答案|题目|题干|你写的|理由|依据|易错|步骤|解|解答)\**\s*[：:]\s*\**\s*(.*)$/, reTop = /^\s*\**【答案】\**\s*[：:]?\s*(.*)$/;
  // 【答案】那一行拆成 [题号, 答案]。分大题的（一、1 B；2 C；二、1 对）后面几个跟着前面的大题号
  // 只有一道题时常常不带题号（【答案】2.88、【答案】B、【答案】2 mol/L），拆不出题号就返回 null，由 parse 原样写出来
  const PICK = /^\**(?:[A-H](?:\s*[、,，]?\s*[A-H])*(?![A-Za-z0-9_^])|对|错|正确|错误|√|×(?!\s*[\d$]))/, UNIT = /^(?:\$?\s*\\(?:unit|times|(?:mathrm|text)\{[\s~\\,]*(?:[mk]?mol|[mk]?g|m?L|k?J|k?Pa|m?V|[cnpm]?m|K|s|h|min)(?![A-Za-z_]))|[×·*%℃°^/=≈]|[+\-−](?!\d)|(?:[mk]?mol|[mk]?g|m?L|k?J|k?Pa|m?V|[cnpm]?m|K|s|h|min|个|种|条|倍|步|级|价|份|次|滴|天|分钟|小时|左右)(?![A-Za-z]))/;
  // 只剩一个单位，或者打头的是 mol、℃ 这种错不了的单位；K₂CrO₄、V₂O₅、s 区不算
  const bare = v => UNIT.test(v) && (/^(?:\$?\s*\\(?:unit|times)|[×·*%℃°^/≈]|(?:[mk]?mol|[mk]g|mL|kJ|k?Pa|mV|[cnp]m|min|个|种|倍|分钟|小时|左右)(?![A-Za-z]))/.test(v) || /^[A-Za-z]{1,3}(?:[·/⁻⁺^\-−¹²³\d\s]+[A-Za-z]{0,3})*$/.test(v.replace(/\\(?:mathrm|text|cdot)|[${}\\~,]/g, '').trim()) && !/[₀-₉⁺]/.test(v) && !/^[KVLJ]\d/.test(v));
  const keys = s => {
    let big = '', was = 0; const out = [], PK = '\\d+\\s*[.．、:：]?\\s*(?:[A-H]{1,5}(?![A-Za-z])|对|错|√|×)\\s*[，,；;。]?\\s*', xs = new RegExp(`^\\s*(?:${PK}){2,}$`).test(s) ? s.match(new RegExp(PK, 'g')).map(x => x.replace(/[，,；;。\s]+$/, '')) : s.split(/[；;]|[，,]\s*(?=\d+\s*[.．、:：]?\s*(?:[A-H](?![a-z])|对|错|√|×))/).filter(x => x.trim());
    for (let x of xs) {
      const p = rePre.exec(x); if (p) { big = p[1] + '、'; was = 0; x = x.slice(p[0].length); }
      const m = /^\s*\**[（(]?\s*(第\s*)?([0-9０-９]+(?:[-–]\d+|\s*[-–]\s+\d+|[.．]\d+|\s*[.．]?\s*[(（]\s*\d+\s*[)）])?|[一二三四五六七八九十]{1,3})(?![0-9０-９])(\s*题?\s*[)）]?\s*(?:[.．](?!\d)|[、:：])?\s*)(.+?)\s*$/.exec(x), v = m && m[4].replace(/[。]$/, ''), dec = m && /[.．]\s*\d/.test(m[2]);
      const no = m && /^\d+$/.test(m[2]) ? +m[2] : 0, seq = no && !m[1] && m[3] && xs.length > 1 && (out.length ? no === was + 1 : no === 1 && /^\s*[（(]?\s*2(?![\d.．])/.test(xs[1])) && !bare(v);              // 1、2、3 挨着数下来的就是题号
      if (m && (m[1] && /[题)）.．、:：]/.test(m[3]) || PICK.test(v) || seq || (!m[1] && (m[3] && !UNIT.test(v) && !/^[.．]\d/.test(v) && (xs.length > 1 || !dec) && (/^[0-9０-９]/.test(m[2]) || m[3].trim()) && !(xs.length < 2 && /^[><＞＜]\s*\d/.test(v)))))) { out.push([big + m[2].replace(/\s/g, ''), v]); was = no; }
      else if (out.length) out[out.length - 1][1] += '；' + x.trim(); else return null;                                                      // 答案自己里面有分号，接回上一题
    }
    return out.length ? out : null;
  };
  // 两处答案写法不同、意思一样的不算对不上：B（……）和 B，错误和错，mol/L 和 mol·L⁻¹
  const same = (a, b) => { const k = s => { s = texText(s).replace(/\s/g, '').replace(/^[A-H](?:[、,，]?[A-H])+(?![A-Za-z₀-₉])/, y => y.replace(/[^A-H]/g, '')); if (/^[A-H]{1,6}(?![A-Za-z₀-₉⁰-⁹⁺⁻])/.test(s)) return /^[A-H]+/.exec(s)[0]; const y = s.replace(/[（(，,。].*$/, ''); if (isYes(y)) return '对'; if (isNo(y)) return '错'; return s.replace(/^[^=≈]{1,14}[=≈]/, '').replace(/(^|[^\d])⁻¹/g, '$1').replace(/[·/（）()。，,；;：:]/g, ''); }; return k(a) === k(b); };
  function parse(text) {
    const S = [{ no: null, b: [] }]; let cur = S[0], mode = '', top = null, big = '', lone = '', m; const L = String(text).replace(/\r/g, '').split('\n'), put = (c, s, x) => cur.b.push(Object.assign({ c, s }, x)), key = v => { if (cur.a) { put('p', '**答案：**' + v); return; } const a = v.replace(/\*\*/g, '').replace(/[。]$/, '').trim(), x = /^([A-H](?:\s*[、,，]?\s*[A-H])*|对|错|正确|错误|√|×)\s*[（(，,。：:]\s*(.+?)[）)]?$/.exec(a); cur.a = (x ? x[1] : a).replace(/^[A-H](?:\s*[、,，]?\s*[A-H])+$/, y => y.replace(/[^A-H]/g, '')); if (x) put('p', x[2]); if (!cur.no) put('p', '**答案：**' + v); };
    for (let i = 0; i < L.length; i++) {
      let l = L[i]; if (!l.trim()) { if (mode !== 'step') mode = ''; const z = cur.b[cur.b.length - 1]; if (z && z.c === 'tb') z.end = 1; continue; } if (/^\s*```/.test(l) || /^\s*([-*_])\1{2,}\s*$/.test(l)) continue;
      const open = /^\s*(\$\$|\\\[)/.exec(l); if (open) { const end = open[1] === '$$' ? '$$' : '\\]'; let s = l.trim(), k = i; while (!s.slice(2).includes(end) && k + 1 < L.length) s += '\n' + L[++k]; if (s.slice(2).includes(end)) { i = k; put('dm' + (mode === 'step' ? ' in' : ''), s); continue; } i = k; put('hold', ''); continue; }
      if ((m = reTop.exec(l))) { let s = m[1]; const i0 = i, s0 = s; while (!s.trim() || /[；;]\s*$/.test(s)) { const k = L.slice(i + 1).findIndex(x => x.trim()), x = k < 0 ? '' : L[i + 1 + k]; if (!/^\s*[-*•]?\s*[（(]?(?:第\s*)?[0-9一二三四五六七八九十]/.test(x)) break; i += k + 1; s += (s.trim() ? '' : ' ') + x.replace(/^\s*[-*•]\s*/, '') + '；'; } const K = keys(s); mode = ''; if (K && !(cur.no && !cur.a && K.length === 1 && K[0][0] === cur.no)) { top = K; continue; } if (K) { key(K[0][1]); continue; }
        i = i0; s = s0; if (!s.trim()) { const k = L.slice(i + 1).findIndex(x => x.trim()), x = k < 0 ? '' : L[i + 1 + k]; if (!x || x.length > 80 || reHead.test(x) || reKey.test(x)) continue; i += k + 1; s = x.replace(/^\s*[-*•]\s+/, ''); } s = s.trim(); if (s.split('**').length % 2 === 0) s = s.replace(/\*\*/g, ''); if (cur.no) key(s); else { put('p', '**答案：**' + s.replace(/^\*\*(.+)\*\*$/, '$1')); lone = s; } continue; }
      if ((m = reHead.exec(l) || /^\s*\*\*((?:第\s*)?\d+\s*题)[：:]?\*\*\s*$/.exec(l))) { let t = m[1].replace(/\*\*/g, ''), n; mode = ''; if ((n = reBig.exec(t)) && !/^\s*\d/.test(n[2])) { big = n[1] + '、'; cur = { no: null, b: [] }; S.push(cur); put('h', t); continue; } if ((n = rePre.exec(t))) { big = n[1] + '、'; t = t.slice(n[0].length); } n = reNo.exec(t); if (n && t.length < 60) { let no = big + n[1].replace(/\s/g, ''); while (S.some(x => x.no === no)) no += '′'; cur = { no, b: [] }; S.push(cur); if (n[3] && !/^\s*[（(【]?[^）)】]{0,6}[）)】]?\s*$/.test(n[3])) put('stem', n[3].trim()); if (n[2]) { const a = n[2].replace(/^答案\s*[：:]\s*/, '').replace(/[。]$/, ''); if (/^[A-H]{1,5}$/.test(a) || isYes(a) || isNo(a) || a !== n[2]) cur.a = a; else put('stem', n[2]); } } else if (t) put('h', t); continue; }
      if ((m = reOpt.exec(l)) && (cur.no || /[｜|—]/.test(m[3]))) { const ok = /对|正确|✓|✔|√/.test(m[2]), sp = m[3].split(/\s*｜\s*|\s+\|\s+|\s*——\s*/); put('opt', m[3], { k: m[1], ok, t: sp.length > 1 ? sp[0] : '', w: sp.length > 1 ? sp.slice(1).join('，') : sp[0] }); mode = ''; continue; }
      if ((m = reKey.exec(l))) { const k = m[1], v = m[2]; if (/步骤|^解/.test(k)) { mode = 'step'; put('steph', ''); if (v) put('step', v); } else { mode = k === '题目' || k === '题干' ? 'stem' : k === '理由' ? 'why' : ''; if (k === '答案') { if (v) key(v); } else put({ 题目: 'stem', 题干: 'stem', 你写的: 'mine', 理由: 'why', 依据: 'ref', 易错: 'trap' }[k], v); } continue; }
      if (/^\s*\|.*\|\s*$/.test(l)) { const last = cur.b[cur.b.length - 1]; if (last && last.c === 'tb' && !last.end) last.s += '\n' + l.trim(); else put('tb', l.trim()); continue; }   // 空一行就是另一张表
      const li = /^\s*(?:([-*•·])|(\d{1,2})[.．、)）])\s+(.*)$/.exec(l) || /^\s*(?:([•·])|(\d{1,2})[.、．](?!\d))(.*)$/.exec(l);
      if (mode === 'step') put('step', li ? li[3] : l.trim()); else if (li) put('li', li[3], { n: li[2] || '' }); else put(mode === 'stem' ? 'stem' : mode === 'why' ? 'why' : 'p', l.trim());
    }
    if (lone && S.length === 2 && S[0].b.length === 1 && S[1].a && same(S[1].a, lone)) S.shift();                                                // 只有一道题，下面已经写了同样的答案
    if (!S[0].b.length && S.length > 1) S.shift(); return { top, S };
  }
  // 还没写完的那一行：公式没收口就先不露出来，免得一闪一闪
  function hold(t, run) {
    const k = t.lastIndexOf('\n') + 1; let l = t.slice(k); if (run && /^\s*\|/.test(l)) return t.slice(0, k); const tp = run && reTop.exec(l); if (tp && !keys(tp[1])) return t.slice(0, k); const dd = (t.match(/\$\$/g) || []).length; if (dd % 2) return t.slice(0, t.lastIndexOf('$$')); if (/^\s*[-*•#]*\s*[A-H]?\s*[对错]?$|^\s*#+.{0,3}$|^\s*\**【?答?案?】?$/.test(l) || /^\s*[-*•]\s*[A-H]\s*[对错]?$/.test(l)) return t.slice(0, k);
    const one = l.replace(/\$\$/g, '  ').split('$').length - 1; if (one % 2) l = l.slice(0, l.lastIndexOf('$')); const p = l.lastIndexOf('\\('); if (p >= 0 && !l.slice(p).includes('\\)')) l = l.slice(0, p); const b = l.lastIndexOf('[['); if (b >= 0 && !l.slice(b).includes(']]')) l = l.slice(0, b); if (((l.match(/\*\*/g) || []).length) % 2) l = l.replace(/\*\*(?!.*\*\*)/, ''); return t.slice(0, k) + l.replace(/[*\\[]$/, '');
  }
  // 停在半路的回答：最后没收口的公式换成省略号，存着的原文不动
  const shut = t => { const s = t.replace(/\s+$/, ''), h = hold(s); return h.length < s.length && /[$\\]/.test(s.slice(h.length)) ? h.replace(/\s+$/, '') + '……' : t; };
  function question(sec) {
    const by = c => sec.b.filter(x => x.c === c || x.c === c + ' in').map(x => x.s), o = sec.b.filter(x => x.c === 'opt'), st = sec.b.filter(x => x.c === 'step' || x.c === 'dm in').map(x => x.s); let a = sec.a || ''; if (!a) a = o.filter(x => x.ok).map(x => x.k).join('');
    const n = [...new Set((sec.b.map(x => x.s).join(' ').match(/\[\[([\w-]+)\]\]/g) || []).map(x => x.slice(2, -2)))].filter(x => G.nodes[x]), why = by('why').concat(by('dm')).join('\n'), good = o.find(x => x.ok);
    return { no: sec.no, a, stem: by('stem').join('\n'), o, steps: st, why: why || st.join('\n') || (good && good.w) || '', n, mine: by('mine')[0] || '', tip: by('trap').join('') };
  }

  /* ---------- 排版 ---------- */
  const EXPT = Object.create(null); const expsReady = App.data('exps').then(a => a.forEach(e => { EXPT[e.id] = e.t; })).catch(() => { });
  function link(k, id) {
    if (k === 'lab:') return EXPT[id] ? `<a class="ref" href="#lab-x-${id}">去台上做“${esc(EXPT[id])}”</a>` : ''; if (k === 'r:') return /^\w+$/.test(id) ? `<a class="ref" href="#lab-r-${id}">去台上拿 ${esc(id)}</a>` : '';
    return G.nodes[id] ? `<a class="ref" href="#${id}" data-peek="${id}">${App.f(G.nodes[id].t)}</a>` : G.sec[id] ? `<a class="ref" href="#${id}">${esc(App.title(id))}</a>` : '';
  }
  const inl = s => String(s).split(MATH).map((x, i) => i % 2 ? (window.renderMathInElement ? esc(ce(x).replace(/\s*\n\s*/g, ' ')) : `<span class="mt">${esc(texOne(x))}</span>`) : esc(x).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/`([^`\n]+)`/g, '$1').replace(/\[([^\]\n[]+)\]\((?:#([\w/-]+)|[^)\s]*)\)/g, (_, t, h) => h ? `<a href="#${h}">${t}</a>` : t).replace(/\[\[(lab:|r:)?([\w/-]+)\]\]/g, (_, k, id) => link(k, id)).replace(/\n/g, '<br>')).join('');
  const TICK = '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M4 14.2c2.6 1.6 4.4 3.8 6 6.6C12.4 14.6 16.2 9 22.4 4.6"/></svg>', CROSS = '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M5.4 5.600C10.2 9.8 15 14.8 20.6 20.800M20.2 5C15.4 9.4 10.4 14.6 5.2 21"/></svg>';
  const RING = '<svg class="ring" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M62 5C28 -1 5 20 5 50c0 30 22 46 48 45 28-1 44-20 43-46C95 22 74 5 40 9"/></svg>';
  function blockHtml(b) {
    switch (b.c) {
      case 'opt': return `<span class="mk ${b.ok ? 'y' : 'n'}">${b.ok ? TICK : CROSS}</span><span class="k">${b.k}</span><div>${b.t ? `<p class="ot">${inl(b.t)}</p>` : ''}<p>${b.ok ? '' : '<span class="vh">错。</span>'}${inl(b.w)}</p></div>`;
      case 'steph': return '<b>步骤</b><button class="txt" type="button" data-a="copystep">抄写版</button>'; case 'ref': return '<span class="lb">依据</span>' + (inl(b.s) || '');
      case 'trap': return '<span class="lb">易错</span>' + inl(b.s); case 'mine': { const bad = /（错|\(错|错）|不对/.test(b.s); return `<span class="lb">你写的</span><span class="${bad ? 'red' : ''}">${inl(b.s)}</span>`; } case 'li': return `<i>${b.n ? b.n + '.' : '·'}</i><span>${inl(b.s)}</span>`;
      case 'tb': { const R = b.s.split('\n').map(r => r.replace(/^\||\|$/g, '').split('|').map(x => x.trim())), h = R[1] && R[1].every(x => /^:?-+:?$/.test(x)); return `<div class="tbl"><table>${R.filter((r, i) => !(h && i === 1)).map((r, i) => `<tr>${r.map(x => h && !i ? `<th>${inl(x)}</th>` : `<td>${inl(x)}</td>`).join('')}</tr>`).join('')}</table></div>`; }
      default: return inl(b.s);
    }
  }
  // 比屏幕宽的式子先缩小，缩到七成五还放不下才左右拖
  function fit(els) {
    if (window.FitWide) els.forEach(e => { if (e.isConnected && !e.matches('.tb,.dm')) $$('.katex', e).forEach(k => { if (!k.closest('.katex-display')) FitWide.line(k, e); }); });      // 行里的长式子先让它断得开，再把分数拆成两行，都不行才缩小
    els.forEach(e => { if (e.isConnected && e.matches('.tb') && window.FitWide) { const x = e.firstElementChild; FitWide.tbl(x); FitWide.see(x); } });      // 表写完了再摆，和书里的表一个摆法
    els.filter(e => e.isConnected && !e.matches('.tb') && (e.matches('.dm') || $$('.katex-html > *', e).some(b => b.textContent.length > 16))).map(e => { const m = e.matches('.dm') ? $('.katex-display', e) || e : e, w = m.clientWidth; return [e, m, w ? m.scrollWidth / w : 0]; }).forEach(([e, m, k]) => { if (k > 1.005 && !(m.matches('.katex-display') && window.FitWide && FitWide.tex(m) !== 'wide')) { e.style.setProperty('--k', Math.max(.75, .985 / k).toFixed(3)); e.classList.add(k > 1.31 ? 'wide' : 'small'); } });
  }
  function Doc(el, it, ti) {
    const secs = []; let strip = null, note = null, made = [];
    const fresh = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; App.texNow(d); made.push(d); return d; };
    const cells = (top, S, end) => {
      const qs = S.filter(x => x.no && x.a), diff = [], row = end && top && top.length === qs.length, T = (top && top.length && (!end || row || qs.length < 2 || top.every(x => qs.some(q => q.no === x[0]))) ? top : end && qs.length > 1 ? qs.map(x => [x.no, x.a]) : []).map(([n, a], i) => { const q = end && (row ? qs[i] : qs.find(x => x.no === n)); if (q) n = q.no; if (q && !same(q.a, a)) { diff.push(n); return [n, q.a]; } return [n, a]; }); if (!T.length) return;
      const src = JSON.stringify(T); if (!strip) { strip = document.createElement('div'); strip.className = 'keys box2'; el.prepend(strip); } if (strip.dataset.s === src) return; strip.dataset.s = src; strip.innerHTML = `<p class="cap">答案</p><div class="kg${T.some(x => /、/.test(x[0])) ? ' big' : ''}">${T.map(([n, a]) => { const long = texText(a).length; return `<button type="button" data-a="jump" data-n="${esc(n)}" class="${long > 14 ? 'w3' : long > 4 ? 'w2' : ''}"><i>${esc(n)}</i><b class="${isYes(a) ? 'y' : isNo(a) ? 'n' : ''}">${inl(a)}</b></button>`; }).join('')}</div>`; App.texNow(strip);
      if (diff.length) { note = note || fresh('mis', ''); note.textContent = `第 ${diff.join('，')} 题，答案栏和详解写得不一样，这里按详解改了，抄之前看一眼步骤。`; strip.append(note); }
    };
    return {
      up(text, running) {
        const { top, S } = parse(running ? hold(text, 1) : text); cells(top, S, !running);
        S.forEach((s, i) => {
          let X = secs[i]; const kind = s.no ? 'q' : 'f'; if (X && (X.kind !== kind || X.no !== s.no)) { X.el.remove(); X = null; for (let j = secs.length - 1; j >= i; j--) { secs[j].el.remove(); secs.length = j; } }
          if (!X) { X = secs[i] = { kind, no: s.no, el: document.createElement(s.no ? 'section' : 'div'), n: [], k: [] }; X.el.className = kind === 'q' ? 'qa' : 'free'; if (s.no) { X.el.dataset.n = s.no; X.el.innerHTML = '<header></header><div class="bs"></div><footer hidden></footer>'; X.b = $('.bs', X.el); } else X.b = X.el; el.append(X.el); }
          if (s.no) { const a = s.a || '', key = s.no + '\u0001' + a; if (X.hk !== key) { X.hk = key; const h = $('header', X.el), short = texText(a).length <= 4; h.innerHTML = `<h3>${esc(s.no)}<span class="vh"> 题</span></h3>${a ? `<p class="an ${short ? 'sh' : ''}"><span class="vh">答案 </span><span class="av">${inl(a)}${short ? RING : ''}</span></p>` : ''}`; App.texNow(h); } }
          s.b.forEach((b, j) => { const key = b.c + '\u0001' + (b.k || '') + b.ok + (b.n || '') + b.s; if (X.k[j] === key) return; const d = fresh('b ' + b.c, blockHtml(b)); if (X.n[j]) X.n[j].replaceWith(d); else X.b.append(d); X.n[j] = d; X.k[j] = key; }); while (X.n.length > s.b.length) { X.n.pop().remove(); X.k.pop(); }
          if (s.no && (!running || i < S.length - 1)) foot(X, it, ti, s.no);
        });
        while (secs.length > S.length) secs.pop().el.remove(); const tip = running ? (secs[secs.length - 1] || { n: [] }).n.slice(-1)[0] : null; const wait = tip && tip.matches('.tb') ? tip : null; fit(made.filter(e => e !== wait)); made = wait && made.includes(wait) ? [wait] : [];      // 只有表要等写完再摆；式子和段落一露面就量，免得先伸出去再缩回来
      }
    };
  }
  const savedId = (it, ti, no) => { const id = (it.saved || {})[ti + '-' + no]; return id && App.mine.get(id) ? id : null; };
  function foot(X, it, ti, no) { const f = $('footer', X.el), on = savedId(it, ti, no), k = on ? 'y' : 'n'; if (X.fk === k) return; X.fk = k; f.hidden = false; f.innerHTML = on ? '<span class="dim">在错题本里</span><a class="txt" href="#quiz-mine">去复习</a><button class="txt" type="button" data-a="unkeep">撤掉</button>' : '<button class="box-b" type="button" data-a="keep">存进错题本</button><button class="txt" type="button" data-a="copyq">复制这题</button>'; }

  /* ---------- 问出去 ---------- */
  const ERR = (c, e) => ({
    not_granted: '你没有同意这个页面使用 Claude，这次没有发出去。刷新页面再问，同意框会重新弹出来。', sampling_disabled: '这个账号现在不能在页面里用 Claude，换一个能聊天的账号打开。', not_declared: '这个页面没有开通提问，要等作者重新发布。', capability_disabled: '这里用不了 Claude，换成在 Claude 里打开这个页面。', capability_removed: '你的 Claude 客户端太旧，更新以后再问。',
    images_unavailable: '这里不能发照片。把题目打成字问，或者换到新版的 Claude 里打开。', tools_unavailable: '这里不能让它边查书边答。点“重答”，这次会直接回答。', image_rejected: '有张照片它收不了，可能太大或者坏了。重拍一张再发。', session_expired: '登录过期了。重新登录 Claude，再点“重答”。', refused: '它没有接这个问题。换个问法，或者把无关的内容裁掉再问。',
    prompt_too_large: '这一页的来回太长了，装不下。开一页新的再问。', empty_completion: '这次它什么也没写。把问题问小一点，再点“重答”。', cancelled: '你按了停。', queue_overflow: '一下子问得太多了，过一会儿再点“重答”。', invalid_request: '这次没发成功，格式有问题。开一页新的再问；还不行就在设置里换个型号。', transform_error: '照片没能送出去，重拍一张再发。', offline: '网断了，没有发出去。连上以后点“重答”。', no_ai: '这里连不上 Claude，没有发出去。在 Claude 里打开这个页面再问，这一页给你留着。', lost_pics: '照片没找到，可能被浏览器清掉了。重新拍一张再问。'
  }[c] || (c === 'rate_limited' ? (e && e.reason === 'usage_limit' ? '你账号的用量到上限了。等额度恢复，再点“重答”。' : '问得太密了。等一两分钟，再点“重答”。') : navigator.onLine === false ? '网断了，没有答完。连上以后点“重答”。' : '中途断了，没有答完。点“重答”再来一次。'));
  let at = null, shown = false;                                                     // 正在看哪一页；这一屏在不在眼前
  const see = it => shown && at === it.id;
  async function run(it, redo) {
    if (it.st === 'wait' && ctl[it.id]) return; const c = ctl[it.id] = new AbortController(), old = redo && it.turns[it.turns.length - 1].r === 'a' ? it.turns.pop() : null, ti = it.turns.length, L = live[it.id] = { text: '', log: [], t: Date.now(), ti, say: '正在连 Claude' };
    it.st = 'wait'; it.err = ''; it.part = ''; it.set = snapSet(); save(); if (see(it)) draw(it); let keepT = 0;
    const note = s => { if (c.signal.aborted) return; L.log.push(s); L.say = s; L.cutAt = L.text.length; paint(it); };
    try {
      const f = await aiReady; if (c.signal.aborted) throw { code: 'cancelled' }; if (!f) throw { code: 'no_ai' }; if (off) throw { code: off }; if (navigator.onLine === false) throw { code: 'offline' };
      const t0 = it.turns[0]; if (it.ask) { const x = await context(it.ask.about, it.quote, it.ask.q, set.c); t0.c = (x.text ? x.text + '\n\n' : '') + (it.where && !x.where ? '【位置】' + it.where + '\n\n' : '') + '【读者的问题】\n' + it.ask.say; if (x.where && !it.where) it.where = x.where; delete it.ask; save(); }
      const keys = it.turns.flatMap(t => t.p || []), use = keys.slice(-maxPics()), im = []; for (const k of use) { const b = await Pic.get(k); if (b) im.push(b); } const last = it.turns[ti - 1]; if ((last.p || []).length && !im.length) throw { code: 'lost_pics' }; if (im.length && !picsOk()) { if ((last.p || []).length) throw { code: 'images_unavailable' }; im.length = 0; }
      const T = lim.tools && !noTools ? tools(it, note) : null, msgs = [{ role: 'user', content: it.book && G.sec[it.book] ? bookRules(!!T, it.book) : rules(!!T) }]; it.turns.forEach(t => { if (t.c) msgs.push({ role: t.r === 'u' ? 'user' : 'assistant', content: t.c }); }); if (it.book && G.sec[it.book]) msgs[1].content = await bookText(it.book) + '\n\n' + msgs[1].content; if (im.length && !(last.p || []).length) msgs[msgs.length - 1].content += '\n\n（附的照片还是最前面拍的那几张。）'; let size = msgs.reduce((a, m) => a + m.content.length, 0); while (size > 70000 && msgs.length > 4) size -= msgs.splice(2, 1)[0].content.length;
      if (c.signal.aborted) throw { code: 'cancelled' }; L.say = im.length ? '正在看照片' : '正在想'; paint(it);
      const o = Object.assign({ cache: false, signal: c.signal, onText: u => { if (!u || !real(u.text) || c.signal.aborted) return; L.text = u.text; if (Date.now() - keepT > 2500) { keepT = Date.now(); it.part = tidy(L); save(); } paint(it); } }, callOpts(it.set)); if (T) o.tools = T; if (im.length) o.images = im;
      const r = await f(msgs, o); L.text = real(r && r.text); const a = tidy(L).trim(); if (!a) throw { code: 'empty_completion' };
      const n = { r: 'a', c: a, m: metaOf(it.set, r), s: Math.round((Date.now() - L.t) / 1000) }; if (r.truncated) n.cut = 1; if (L.log.length) n.log = L.log.slice(0, 20); it.turns.push(n); it.st = 'done'; it.part = ''; LS.set('hx-ask-ok', 1);
    } catch (e) {
      const code = (e && e.code) || 'upstream_error'; if (!(e && e.code)) console.error(e); if (code === 'not_granted' || code === 'sampling_disabled' || code === 'not_declared') off = code; if (/^(refused|rate_limited|prompt_too_large|empty_completion)$/.test(code)) LS.set('hx-ask-ok', 1); if (code === 'tools_unavailable') noTools = true; if (code === 'images_unavailable') noPics = true;
      if (e && real(e.text)) L.text = e.text; const part = code === 'refused' ? '' : cut(tidy(L), 12000).trim();
      if (old) { it.turns.push(old); it.st = 'done'; it.part = ''; if (items.includes(it)) App.toast(code === 'cancelled' ? '停了，还是原来那份回答' : ERR(code, e)); } else { it.st = code === 'cancelled' ? 'stop' : 'err'; it.part = part; it.err = ERR(code, e); if (L.log.length) it.plog = L.log.slice(0, 20); }
    }
    delete ctl[it.id]; delete live[it.id]; if (!items.includes(it)) return; if (!see(it)) { it.unread = true; if (!(it.st === 'stop')) App.toast(it.st === 'done' ? '你问的有回答了' : '有个问题没问成', '去看', () => App.go('ask-' + it.id)); } save(); if (see(it)) finish(it); else if (shown && !at) refresh();
  }
  // 查资料之前顺口写的半句话不留：它在第一次用工具之前，又没有题目格式
  function tidy(L) { const a = L.cutAt || 0; if (!a || L.text.length <= a) return a && a < 400 && !/##|【答案】/.test(L.text) ? '' : L.text; const h = L.text.slice(0, a); return h.length < 400 && !/##|【答案】/.test(h) ? L.text.slice(a).replace(/^\s+/, '') : L.text; }
  function create(d) {
    if (d.book) {
      const q = d.q.trim().slice(0, 4000), it = { id: uid('q'), t: Date.now(), book: d.book, quote: '', where: '课本 ' + pagesOf(d.book), node: null, at: { hash: d.book }, lvl: 2, set: snapSet(), kind: 'photo', turns: [{ r: 'u', c: '【读者的问题】\n照片是课本的书页，和上面的全文逐条比。' + (q ? '\n' + q : ''), show: '对课本：' + App.title(d.book) + (q ? '\n' + q : ''), p: d.pics.slice() }], st: 'err', err: '' };
      items.unshift(it); save(); run(it); return it;
    }
    const q = d.q.trim().slice(0, 4000), n = d.pics.length, mode = n && MODE[d.mode] ? d.mode : '', dq = d.quote ? '请解释这段话：它在说什么，为什么成立。' : '';
    const say = [mode ? MODE[mode][1] : '', q || (mode ? '' : dq)].filter(Boolean).join('\n'), it = { id: uid('q'), t: Date.now(), quote: d.quote || '', where: d.spot || '', node: (d.about || []).find(x => G.nodes[x]) || null, at: d.from ? { hash: d.from } : null, lvl: set.c, set: snapSet(), kind: n ? 'photo' : 'text', turns: [{ r: 'u', c: say, show: q || (n ? MODE[mode][0] : '解释这段') }], st: 'err', err: '' };
    if (n) it.turns[0].p = d.pics.slice(); it.ask = { about: d.about || [], q: q || '', say }; items.unshift(it); save(); run(it); return it;
  }
  function follow(it, q, ps) {
    if (it.st === 'wait') return; const last = it.turns[it.turns.length - 1]; if (it.part) { it.turns.push({ r: 'a', c: it.part, m: '没写完就断了' }); it.part = ''; } else if (last.r === 'u' && it.err) { /* 上一问没有回音，两问连着发 */ }
    const t = it.book && !q ? { r: 'u', c: '接着对新拍的这几页，还按那四段写，前面写过的不重复。', show: '接着对新拍的这几页' } : { r: 'u', c: q || '看新拍的这几张。', show: q || '看新拍的这几张' }; if (ps.length) t.p = ps.slice(); it.turns.push(t); it.saved = it.saved || undefined; run(it);
  }
  function remove(it) {
    const i = items.indexOf(it); if (i < 0) return; if (ctl[it.id]) ctl[it.id].abort(); items.splice(i, 1); gone.add(it.id); save(); let back = false;
    App.toast('删掉了', '恢复', () => { back = true; gone.delete(it.id); if (it.st === 'wait') { it.st = 'stop'; it.err = ERR('cancelled'); } items.splice(Math.min(i, items.length), 0, it); save(); refresh(); }); setTimeout(() => { if (!back) dropPics(it); }, 7000);
  }

  /* ---------- 画面 ---------- */
  let R, desk, page, list, pen, bar, ta, keep, view = 'desk', docs = [], clock = 0, raf = 0, late = 0, last = 0, mode = 'full', about = [], quote = '', from = '', spot = '', loading = 0; const readBk = () => { const b = LS.get('hx-ask-book', ''); return G.sec[b] && G.sec[b].p ? b : ''; }; let bk = readBk();
  const setBk = id => { bk = id; id ? LS.set('hx-ask-book', id) : LS.del('hx-ask-book'); if (!R) return; const b = $('.forbk', desk); b.hidden = !id; b.innerHTML = id ? `<p><b>对课本：${esc(App.title(id))}</b><span class="dim">课本 ${pagesOf(id)}</span></p>${App.ib('close', '不对课本了，回到拍题', 'data-a="nobook"')}` : ''; $('.how .seg', desk).hidden = !!id; $('.slot .stamp', desk).textContent = shotName(); Ink.icons(b); };
  // 小测和每一节课本，没发的照片和写了一半的字各放各的，换过去先收着，回来还在
  const swap = id => {
    if (id !== bk && pics.length) { held[bk] = pics; pics = []; App.toast(bk ? `${G.sec[bk].num} 节的书页先收着，回来还在` : '小测照片先收着，回到“拍题”还在'); }
    if (!pics.length && held[id]) { pics = held[id]; delete held[id]; } LS.set('hx-ask-held', held); LS.set('hx-ask-pics', pics); setBk(id); draft(id ? '-' + id : '');
  };
  const shotName = () => bk ? '拍课本' : '拍小测';
  const day = t => { if (!(t > 0)) return ''; const d = new Date(t); return `${d.getMonth() + 1}月${d.getDate()}日`; }, hm = t => { if (!(t > 0)) return ''; const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${p(d.getHours())}:${p(d.getMinutes())}`; };
  const isMode = s => Object.keys(MODE).some(k => MODE[k][0] === s), answers = it => it.turns.filter(t => t.r === 'a').map(t => t.c);
  // 只拍了照没写字的那一页，用第一题的题干当名字
  const nameOf = it => { const w = it.turns[0].show || '', s = (/^（?解释这段）?$/.test(w) ? it.quote || it.where : w || it.quote) || w || it.turns[0].c || ''; if (!isMode(s)) return s; const m = /^\s*\**题[目干]\**\s*[：:]\s*(.+)$/m.exec(answers(it).join('\n')); return m ? m[1] : '拍的题'; };
  const firstLine = it => texText(nameOf(it)).replace(/\s+/g, ' ').slice(0, 60) || '提问';
  function brief(it) { if (it.st === 'wait') return '正在答'; const a = it.turns.filter(t => t.r === 'a').map(t => t.cut ? shut(t.c) : t.c); if (!a.length) return it.st === 'stop' ? '停在半路' : '没答成'; const m = /^\s*\**【答案】\**\s*[：:]?\s*(.+)$/m.exec(a.join('\n')); return texText(m ? m[1] : a[a.length - 1].replace(/^\s*(【|#|[-*]).*$/gm, '')).replace(/\s+/g, ' ').slice(0, 70); }
  const row = (it, del) => `<li data-id="${esc(it.id)}"${it.unread ? ' class="un"' : ''}><a href="#ask-${esc(it.id)}"><span class="d">${day(it.t)} ${hm(it.t)}${it.unread ? '，新回答' : ''}</span><b>${esc(firstLine(it))}</b><span class="br">${esc(brief(it))}</span></a>${del ? App.ib('trash', '删掉这一页', 'data-a="del"') : ''}</li>`;
  const setBar = (key, o) => { if (bar && bar.dataset.k === key) return; const b = App.bar(o); b.dataset.k = key; if (bar) bar.replaceWith(b); else R.prepend(b); bar = b; Ink.icons(b); };

  // 本子上缘的线圈
  function coil(cv) {
    const w = cv.parentElement.clientWidth; if (!w) return; const h = 26, g = Ink.fit(cv, w, h), n = Math.floor((w - 24) / 26), x0 = (w - (n - 1) * 26) / 2, { path } = Glass;
    Ink.line(g, w, h, g => { Ink.pen(g, path().M(2, 15).L(w - 2, 15), { w: 1.7, seed: 21 }); for (let i = 0; i < n; i++) { const x = x0 + i * 26; Glass.area(g, path().E(x, 20.5, 2.5, 2.2, 0, Math.PI * 2)); g.fill(); Ink.pen(g, path().M(x + .4, 20).C(x - 6.5, 16, x - 5.5, 3.4, x + .2, 3).C(x + 5, 3, x + 5.2, 10, x + 3.4, 14), { w: 1.5, press: [.8, 1.2, .9], seed: 30 + i }); } });
  }
  // 取景框里一张小测卷
  function finder(cv) {
    const w = cv.parentElement.clientWidth, h = cv.parentElement.clientHeight; if (!w || !h) return; const g = Ink.fit(cv, w, h), { path } = Glass, P = (a, o) => Ink.pen(g2, a, o); let g2 = g;
    const sh = Math.min(h - 104, 250), sw = sh * .84, cx = w / 2, cy = 16 + sh / 2, a = -.05, X = (u, v) => [cx + (u - .5) * sw * Math.cos(a) - (v - .5) * sh * Math.sin(a), cy + (u - .5) * sw * Math.sin(a) + (v - .5) * sh * Math.cos(a)], ln = (...p) => { const q = path().M(...X(...p[0])); p.slice(1).forEach(x => q.L(...X(...x))); return q; };
    Ink.line(g, w, h, G2 => {
      g2 = G2; P(ln([0, 0], [1, 0], [1, .86], [.86, 1], [0, 1], [0, 0]), { w: 1.8, press: [.8, .9, 1.3, 1.2, .8], seed: 5 }); P(ln([1, .86], [.87, .87], [.86, 1]), { w: 1.1, seed: 6 });
      if (bk) {   // 对课本的时候，框里画的是一页书：节号、几行字、一条公式、页码
        const f = (t, u, v, k, w = 700) => { G2.font = `${w} ${Math.round(sh * k)}px HxKai, serif`; G2.fillText(t, ...X(u, v)); }; f(G.sec[bk].num, .1, .12, .075); P(ln([.27, .1], [.74, .1]), { w: 3, seed: 7 });
        [[.2, .9], [.265, .9], [.33, .62], [.6, .9], [.665, .9], [.73, .9], [.795, .5]].forEach(([y, r], k) => P(ln([k === 0 || k === 3 ? .17 : .1, y], [r, y]), { w: 1.3, seed: 10 + k }));
        P(ln([.24, .4], [.76, .4], [.76, .53], [.24, .53], [.24, .4]), { w: 1.2, seed: 18 }); P(ln([.32, .465], [.68, .465]), { w: 2.4, seed: 19 }); const no = String(G.sec[bk].p[0]); f(no, .5 - no.length * .022, .93, .055, 400);
      } else {
      P(ln([.27, .085], [.73, .085]), { w: 3.4, seed: 7 }); P(ln([.1, .16], [.42, .16]), { w: .9, seed: 8 }); P(ln([.56, .16], [.9, .16]), { w: .9, seed: 9 });
      [[.25, .92], [.5, .84], [.75, .74]].forEach(([y, r], i) => { G2.font = `700 ${Math.round(sh * .07)}px HxKai, serif`; G2.fillText(i + 1 + '.', ...X(.07, y + .022)); P(ln([.17, y], [r, y]), { w: 1.5, seed: 10 + i }); if (i < 2) { for (let k = 0; k < 4; k++) { const [x, z] = X(.2 + k * .19, y + .095); G2.font = `400 ${Math.round(sh * .058)}px HxKai, serif`; G2.fillText('ABCD'[k], x, z + 4); P(ln([.26 + k * .19, y + .09], [.33 + k * .19, y + .09]), { w: 1, seed: 20 + k + i * 4 }); } } else for (const k of [.08, .15]) P(ln([.17, y + k], [.66 + k, y + k]), { w: .9, seed: 30 }); });
      }
      const m = 9, L = 30, bw = Math.min(w - 2 * m, sw + 110), x0 = (w - bw) / 2, x1 = x0 + bw, y0 = 5, y1 = h - 78; [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].forEach(([x, y, p, q], i) => P(path().M(x + p * L, y).L(x, y).L(x, y + q * L), { w: 3.2, press: [.8, 1.2, .8], seed: 40 + i }));
    });
  }

  function mount(root) {
    R = root; R.innerHTML = `
      <section class="desk"><canvas class="coil" aria-hidden="true"></canvas>
        <div class="open"><div class="lf"><div class="forbk" hidden></div>
          <label class="slot"><input class="vh" type="file" accept="image/*" multiple data-f><canvas aria-hidden="true"></canvas><span class="stamp">拍小测</span></label>
          <div class="shots" hidden></div>
          <div class="how" hidden><div class="seg" role="radiogroup" aria-label="怎么答">${Object.keys(MODE).map(k => `<button type="button" role="radio" aria-checked="${k === mode}" data-mode="${k}">${MODE[k][0]}</button>`).join('')}</div><button class="stamp" type="button" data-a="go">做这几张</button></div>
          <p class="tip dim"></p>
        </div><div class="rt"><div class="now"></div><div class="tries"></div><div class="rec"></div></div></div></section>
      <section class="page" hidden></section><section class="list" hidden></section>
      <form class="pen" autocomplete="off"><div class="abt" hidden></div><div class="mini" hidden></div>
        <div class="ln"><label class="ib"><input class="vh" type="file" accept="image/*" multiple data-f aria-label="加照片"><canvas data-icon="cam"></canvas></label><textarea class="field" rows="1" maxlength="4000" aria-label="问题"></textarea><button class="ib send" type="submit" aria-label="发出去"><canvas data-icon="send"></canvas></button></div><p class="dim cons"></p></form>`;
    desk = $('.desk', R); page = $('.page', R); list = $('.list', R); pen = $('.pen', R); ta = $('textarea', pen); keep = null;
    R.addEventListener('click', click); R.addEventListener('change', e => { if (e.target.matches('[data-f]')) { const f = [...e.target.files]; e.target.value = ''; addPics(f); } });
    pen.addEventListener('submit', e => { e.preventDefault(); send(); }); ta.addEventListener('input', () => { size(); if (dk) ta.value ? LS.set(dk, ta.value) : LS.del(dk); });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229 && !e.shiftKey && (!touch() || e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });
    document.addEventListener('paste', e => { if (!shown || view === 'list') return; const f = [...((e.clipboardData || {}).files || [])].filter(x => /^image\//.test(x.type)); if (f.length) { e.preventDefault(); addPics(f); } });
    const drag = e => shown && view !== 'list' && e.dataTransfer && [...e.dataTransfer.types].includes('Files'); addEventListener('dragover', e => { if (drag(e)) { e.preventDefault(); R.classList.add('drag'); } }); addEventListener('dragleave', e => { if (!e.relatedTarget) R.classList.remove('drag'); }); addEventListener('drop', e => { if (drag(e)) { e.preventDefault(); R.classList.remove('drag'); addPics([...e.dataTransfer.files]); } });
    if (window.visualViewport) { const vv = () => { const V = visualViewport, k = Math.max(0, innerHeight - V.height - V.offsetTop); R.style.setProperty('--kb', (k > 90 ? k : 0) + 'px'); }; visualViewport.addEventListener('resize', vv); visualViewport.addEventListener('scroll', vv); }
    ta.addEventListener('focus', () => { if (touch()) setTimeout(() => { if (shown && document.activeElement === ta) { const b = pen.getBoundingClientRect(), V = window.visualViewport; if (b.bottom > (V ? V.height + V.offsetTop : innerHeight) + 4) ta.scrollIntoView({ block: 'center' }); } }, 380); });
    addEventListener('online', () => { if (shown) status(); }); addEventListener('offline', () => { if (shown) status(); }); addEventListener('pagehide', () => { items.forEach(it => { if (live[it.id]) it.part = tidy(live[it.id]); }); if (Object.keys(live).length) save(); });
    expsReady.then(() => { if (shown && at) { const it = items.find(x => x.id === at); if (it && it.st !== 'wait' && /\[\[lab:/.test(JSON.stringify(it.turns))) draw(it, true); } });
  }
  let dk = '';
  function draft(k) { dk = 'hx-draft-ask' + k; ta.value = LS.get(dk, '') || ''; size(); }
  function size() { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, Math.max(76, innerHeight * .26)) + 'px'; }
  function status() {
    if (!R) return; const none = aiSt === 'none', it = at && items.find(x => x.id === at), run = !!(it && it.st === 'wait'), b = $('.send', pen), cv = $('canvas', b); b.setAttribute('aria-label', run ? '停下' : '发出去'); const ic = run ? 'stop' : 'send'; if (cv.dataset.icon !== ic) { cv.dataset.icon = ic; Ink.icon(cv); }
    const ph = ta.placeholder; ta.placeholder = view === 'page' ? (run ? '答完再接着问' : '接着这一页问') : quote ? '想问什么，不写就是“解释这段”' : bk ? '要交代的写这里，不写也行' : pics.length ? '要交代的写这里，如：只做第 3 题' : '或者打字问'; if (ph !== ta.placeholder) size();
    const net = navigator.onLine === false; let c = ''; if (net) c = '现在没有网。写好的字和照片都留着，连上再发。'; else if (off) c = it && it.err === ERR(off) ? '' : ERR(off); else if (aiSt === 'ok' && !LS.get('hx-ask-ok', 0)) c = '第一次发送会弹出同意框，点允许才能答。用的是你自己账号的额度。'; else if (!picsOk()) c = '这里只能打字问，发不了照片。'; $('.cons', pen).textContent = view === 'desk' && none ? '' : c;
    const now = $('.now', desk); now.innerHTML = none ? '<div class="box"><h3>这里连不上 Claude</h3><p>在 Claude 里打开这个页面，才能拍题和提问。以前的记录照样能翻。计算题可以交给解题机，概念可以搜书。</p><p class="row"><a class="box-b" href="#solve">解题机</a><a class="box-b" href="#search">搜书</a></p></div>' : '';
    $$('[data-f]', R).forEach(x => { x.disabled = none || !picsOk(); }); desk.classList.toggle('off', none || !picsOk()); $('.ln .ib', pen).hidden = none || !picsOk(); $('.how .stamp', desk).disabled = loading > 0; $('.tip', desk).textContent = none ? '' : !picsOk() ? '' : loading ? '照片还在放，稍等一下' : pics.length ? `${pics.length} 张。点照片能放大、转正。一次最多 ${maxPics()} 张。` : bk ? `摊平了拍，字要看得清，页码也拍进去。一次最多 ${maxPics()} 张，剩下的页下一次接着对。` : '拍清楚题号和选项就行，一次能放几张。拍照、相册、粘贴、拖进来都可以。'; pen.classList.toggle('none', none); b.disabled = none && !run;
  }
  function tries() {
    const w = App.learn.wrong().map(id => (App.learn.index[id] || {}).n).filter(n => n && n[0]).map(n => n[0]), nx = w[0] || (App.learn.next() || {}).id, el = $('.tries', desk); if (items.length > 3 || quote || about.length || pics.length || bk || aiSt === 'none') { el.innerHTML = ''; return; } const t = nx && G.nodes[nx] ? App.plain(G.nodes[nx].t) : '';
    el.innerHTML = `<p class="cap">不知道问什么，点一句</p>${[t && [`${t}，考试一般怎么考`, nx], ['缓冲溶液为什么加了酸 pH 几乎不变', 'def-buffer'], ['硝酸银里滴氨水，先浑后清是怎么回事', '']].filter(Boolean).map(([s, id]) => `<button type="button" class="try" data-try="${esc(s)}" data-id="${esc(id && G.nodes[id] ? id : '')}">${esc(s)}</button>`).join('')}`;
  }
  function refresh() {
    if (view === 'desk') { const n = items.length; $('.rec', desk).innerHTML = n ? `<p class="cap">最近几页</p><ul class="rows">${items.slice(0, 4).map(x => row(x)).join('')}</ul>${n > 4 ? `<p><a class="txt" href="#asks">翻目录，共 ${n} 页</a></p>` : ''}` : ''; tries(); }
    if (view === 'list') rows();
  }
  function rows() {
    const q = norm(($('.find', list) || {}).value || '').trim().split(/\s+/).filter(Boolean), hit = items.filter(it => { if (!q.length) return true; const s = norm([it.where, it.quote, day(it.t)].concat(it.turns.map(t => t.r === 'u' ? t.show || t.c : texText(t.c))).join(' ')); return q.every(w => s.includes(w)); });
    $('[data-clr]', list).hidden = !items.length; $('.rows', list).innerHTML = hit.map(x => row(x, 1)).join(''); $('.none', list).textContent = !items.length ? '还没有写过。拍一张小测，或者打字问一句，都会记在这里。' : !hit.length ? '没有这样的一页，换个词。' : ''; Ink.icons(list);
  }
  function drawPics() {
    if (!R) return; const d = view === 'desk', el = d ? $('.shots', desk) : $('.mini', pen), tile = k => `<figure data-k="${esc(k)}"><button class="shot" type="button" data-a="zoom" aria-label="放大照片"><img alt="拍的题"></button>${App.ib('close', '拿掉这张', 'data-a="unpic"')}</figure>`;
    $('.slot', desk).hidden = pics.length > 0; $('.how', desk).hidden = !pics.length; $('.shots', desk).hidden = !pics.length; $('.mini', pen).hidden = d || !pics.length; el.innerHTML = pics.map(tile).join('') + (d && pics.length && pics.length < maxPics() ? '<label class="more"><input class="vh" type="file" accept="image/*" multiple data-f><canvas data-icon="cam"></canvas>再拍一张</label>' : ''); el.classList.toggle('one', pics.length === 1); if (d) $('.how .stamp', desk).textContent = bk ? (pics.length > 1 ? `对这 ${pics.length} 页` : '对这一页') : pics.length > 1 ? `做这 ${pics.length} 张` : '做这一张';
    fill(el); Ink.icons(el); status(); if (d) tries(); const sl = $('.slot', desk); if (!sl.hidden && sl.offsetParent) finder($('canvas', sl));   // 照片收走以后框才露出来，这时候画
  }
  const fill = el => $$('figure[data-k]', el).forEach(async f => { const u = await Pic.url(f.dataset.k), im = $('img', f); if (u) im.src = u; else { f.classList.add('lost'); f.textContent = '照片清掉了'; } });
  async function addPics(fs) {
    if (!picsOk() || aiSt === 'none') return App.toast('这里发不了照片'); fs = fs.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(f.name || '')); if (!fs.length) return App.toast('这个文件不是照片');
    let bad = 0, over = 0; const say = $('.slot .stamp', desk); say.textContent = '正在放照片'; loading++; status(); for (const f of fs) { if (pics.length >= maxPics()) { over++; continue; } const b = await shrink(f); if (!b) { bad++; continue; } const k = uid('p'); pics.push(k); LS.set('hx-ask-pics', pics); Pic.put(k, b); drawPics(); } loading--; say.textContent = shotName(); status();
    if (bad) App.toast('有一张打不开，可能是 HEIC 格式。直接拍一张，或者截图再选'); else if (over) App.toast(`一次最多 ${maxPics()} 张，多出来的没放进去`); if (view === 'desk' && !bad) scrollTo(0, 0);
  }
  function zoom(k, mine) {
    const s = App.sheet({ title: '照片', cls: 'ask-zoom', body: `<img alt="拍的题" style="width:100%;display:block">${mine ? '<p class="row"><button class="box-b" type="button" data-r>转九十度</button><button class="txt" type="button" data-d>拿掉</button></p>' : ''}` }), im = $('img', s.body), show = async () => { im.src = await Pic.url(k) || ''; }; show(); if (!mine) return; let busy = 0;
    $('[data-r]', s.body).onclick = async e => { if (busy) return; busy = 1; const bt = e.currentTarget; bt.disabled = true; const b = await shrink(await Pic.get(k), 1); if (b) { if (urls.has(k)) { URL.revokeObjectURL(urls.get(k)); urls.delete(k); } await Pic.put(k, b); await show(); drawPics(); } busy = 0; bt.disabled = false; }; $('[data-d]', s.body).onclick = () => { s.close(); unpic(k); };
  }
  const unpic = k => { pics = pics.filter(x => x !== k); LS.set('hx-ask-pics', pics); drawPics(); App.toast('拿掉了一张', '放回去', () => { pics.push(k); LS.set('hx-ask-pics', pics); Pic.put(k, mem.get(k)).then(drawPics); }); };
  const topOf = s => { const L = s.trim().split(/\n+/); return L.length > 2 || s.length > 90 ? L.slice(0, 2).join('').slice(0, 60) + '…' : s; };      // 解题机整道题递过来有几百字，这里只摆头两行，发出去的还是全文
  function drawAbout() { const el = $('.abt', pen); el.hidden = !(quote || spot || about.length) || view !== 'desk'; el.innerHTML = el.hidden ? '' : `<div>${about.length || spot ? `<p class="dim">关于“${about.map(App.titleH).concat(spot ? esc(topOf(spot)) : []).join('”“')}”</p>` : ''}${quote ? `<p class="qt">${inl(quote.length > 180 ? (k => quote.slice(0, k) + (k < quote.length ? '…' : ''))(quote.slice(0, 180).split('$').length % 2 ? 180 : quote.indexOf('$', 180) + 1 || quote.length) : quote)}</p>` : ''}</div>${App.ib('close', '不带这段', 'data-a="noabout"')}${quote ? `<p class="qk">${['这一步为什么成立', '讲白一点', '举个例子', '哪里容易错'].map(s => `<button class="chip" type="button" data-q="${s}">${s}</button>`).join('')}</p>` : ''}`; App.tex(el); Ink.icons(el); status(); }

  function send() {
    const it = view === 'page' && items.find(x => x.id === at); if (it && it.st === 'wait') { if (ctl[it.id]) ctl[it.id].abort(); return; }
    if (loading) return App.toast('照片还在放，稍等一下'); const q = ta.value.trim(); if (!q && !pics.length && !quote) { ta.focus(); return; } if (aiSt === 'none') return App.toast('这里连不上 Claude，没有发出去'); if (navigator.onLine === false) { status(); return App.toast('现在没有网，字和照片都留着'); }
    if (bk && !it && !pics.length) return App.toast('先拍课本那几页'); const ps = pics; pics = []; LS.del('hx-ask-pics'); ta.value = ''; LS.del(dk); size(); if (it) { follow(it, q, ps); drawPics(); const h = $$('.turn', page).pop(); if (h) h.scrollIntoView({ block: 'start' }); ta.blur(); return; }
    const n = create({ q, pics: ps, mode, quote, about, from, spot, book: bk }); setBk(''); quote = spot = ''; about = []; from = ''; mode = 'full'; ta.blur(); App.go('ask-' + n.id);
  }

  // 原文在哪：旧记录的 at.hash 常常只到节，站另存在 node 里
  const srcOf = it => { const h = it.at.hash; return !G.nodes[h] && G.nodes[it.node] ? it.node : h; };
  function toSrc(it) { const s = it.quote.split(/\n+/).map(x => [x.replace(/\$[^$]*\$/g, '').trim().length, x]).sort((a, b) => b[0] - a[0])[0][1], h = srcOf(it), go = () => App.bookAt ? App.bookAt(h, s) : App.go(h); App.bookAt ? go() : App.all(['assets/plot.js', 'assets/book.js']).then(go, go); }   // 翻到那一段并闪一下，找不到就停在那一站

  /* 一页：抬头、照片、问题、回答 */
  function draw(it, still) {
    docs = []; const y0 = scrollY, T = it.turns, lastA = T.map(t => t.r).lastIndexOf('a'); page.innerHTML = `<canvas class="coil" aria-hidden="true"></canvas><div class="open"><div class="lf"></div><div class="rt"></div></div>`; const lf = $('.lf', page), rt = $('.rt', page);
    T.forEach((t, i) => {
      if (t.r === 'u') { const d = document.createElement('div'), h = i ? '' : `<p class="hd dim"><span>${day(it.t)} ${hm(it.t)}</span>${it.where ? `<span>${esc(topOf(it.where))}</span>` : ''}</p>`; d.className = 'turn' + (i ? ' nx' : ''); d.innerHTML = `${h}${(t.p || []).length ? `<div class="prints">${t.p.map(k => `<figure data-k="${esc(k)}"><button class="shot" type="button" data-a="zoom" aria-label="放大照片"><img alt="拍的题"></button></figure>`).join('')}</div>` : ''}${!i && it.quote ? `<div class="qt">${inl(it.quote)}</div>` : ''}<p class="ask${isMode(t.show) ? ' dim' : ''}">${esc(t.show || (!i && it.quote ? '解释这段' : t.c)).replace(/\n/g, '<br>')}</p>${!i && it.at && it.at.hash && it.quote ? `<a class="txt" href="#${esc(srcOf(it))}" data-a="src">回到原文</a>` : ''}`; (i ? rt : lf).append(d); App.texNow(d); fill(d); }
      else { const d = document.createElement('div'); d.className = 'doc'; rt.append(d); Doc(d, it, i).up(t.cut ? shut(t.c) : t.c, false); if (t.log && t.log.length) tail(d, t.log); if (i !== lastA || it.st !== 'done') { if (t.m) meta(rt, t.m); } }
    });
    if (it.st === 'wait') { const d = document.createElement('div'); d.className = 'doc'; rt.append(d); const D = Doc(d, it, T.length), b = document.createElement('div'); b.className = 'busy'; b.innerHTML = '<canvas data-icon="pen" aria-hidden="true"></canvas><p role="status"></p><p class="dim"></p>'; rt.append(b); docs = [{ it, D, d, b, ti: T.length }]; tick(true); if (!clock) clock = setInterval(() => tick(false), 1000); } else {
      if (it.st !== 'done' && it.part) { const d = document.createElement('div'); d.className = 'doc'; rt.append(d); Doc(d, it, T.length).up(shut(it.part), false); } ending(it, rt);
      if (clock) { clearInterval(clock); clock = 0; }
    }
    coil($('.coil', page)); Ink.icons(page); status(); if (!still && it.turns.length > 1 && it.st === 'wait') { const h = $$('.turn', page).pop(); h.scrollIntoView({ block: 'start' }); }
    if (still && scrollY !== y0) scrollTo(0, y0);
  }
  // 答完了：接着刚才排好的那一份收尾，不整页重画
  function finish(it) {
    const k = docs[0], T = it.turns, a = it.st === 'done' ? T[T.length - 1] : null, s = a ? (a.cut ? shut(a.c) : a.c) : it.part && shut(it.part);
    if (!k || k.it !== it || !k.d.isConnected || !s || (a && k.ti !== T.length - 1)) return draw(it, true);
    k.D.up(s, false); k.b.remove(); if (a && a.log) tail(k.d, a.log); docs = []; if (clock) { clearInterval(clock); clock = 0; } ending(it, $('.rt', page)); Ink.icons(page); status();
  }
  function ending(it, rt) {
      const T = it.turns, lastA = T.map(t => t.r).lastIndexOf('a');
    if (it.st !== 'done') { const e = document.createElement('div'); e.className = 'fail'; e.innerHTML = `<p>${esc(it.err || '没有答完。')}${it.part ? '上面是断之前写下的。' : ''}</p><p class="row"><button class="stamp" type="button" data-a="redo">重答</button>${it.part ? '<button class="box-b" type="button" data-a="goon">接着写</button>' : ''}</p>`; rt.append(e); }
      else if (lastA >= 0) { const t = T[lastA], qs = parse(t.c).S.filter(s => s.no).map(question), un = qs.filter(q => !savedId(it, lastA, q.no)), e = document.createElement('div'); e.className = 'end'; e.innerHTML = `${t.cut ? '<p class="cutn">写到长度上限停了，后面还有。</p>' : ''}<p class="row">${t.cut ? '<button class="stamp" type="button" data-a="goon">接着写</button>' : ''}${un.length > 1 ? `<button class="box-b" type="button" data-a="keepall">${un.length === qs.length ? `${un.length} 道` : `剩下 ${un.length} 道`}都存进错题本</button>` : ''}${it.mix ? `<a class="box-b" href="#lab-r-${esc(it.mix[0][0])}" data-a="lab">去实验台自己倒</a>` : ''}<button class="txt" type="button" data-a="copyall">复制全文</button><button class="txt" type="button" data-a="redo">重答</button></p><p class="dim">${esc(t.m || '')}${t.s ? `，用了 ${t.s} 秒` : ''}</p>`; rt.append(e); }
  }
  const meta = (el, s) => { const p = document.createElement('p'); p.className = 'dim'; p.textContent = s; el.append(p); };
  const tail = (el, log) => { const d = document.createElement('details'); d.className = 'log'; d.innerHTML = `<summary>查了 ${log.length} 次</summary><p>${log.map(esc).join('<br>')}</p>`; el.append(d); };
  function paint(it) { if (!see(it) || raf || late) return; raf = requestAnimationFrame(t => { raf = 0; if (t - last < 130) { late = setTimeout(() => { late = 0; tick(true); }, 130 - (t - last)); return; } tick(true); }); }
  function tick(text) {
    last = performance.now(); docs.forEach(({ it, D, b }) => { const L = live[it.id]; if (!L) return; const s = Math.round((Date.now() - L.t) / 1000), t = tidy(L); if (text && t.trim()) D.up(t, true); const n = parse(t).S.filter(x => x.no).length; $('p', b).textContent = `${t.trim() ? (n ? `在写第 ${n} 题` : '在写') : L.say}，${s} 秒`; const h = !t.trim() && s > 6 ? (L.ti === 1 && it.kind === 'photo' ? '带照片常要一分多钟。可以先去看别的，好了会提示。' : '难一点的要想半分钟以上。可以先去看别的，答好了会提示。') : ''; if ($$('p', b)[1].textContent !== h) $$('p', b)[1].textContent = h; });
  }

  /* ---------- 复制 ---------- */
  async function copy(s, ok) {
    try { await navigator.clipboard.writeText(s); App.toast(ok || '复制好了'); return; } catch (e) { } const t = document.createElement('textarea'); t.value = s; t.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px'; document.body.append(t); t.select(); let y = false; try { y = document.execCommand('copy'); } catch (e) { } t.remove(); if (y) return App.toast(ok || '复制好了');
    const h = App.sheet({ title: '长按全选再复制', body: '<textarea class="field" rows="12" readonly></textarea>' }); $('textarea', h.body).value = s;
  }
  const stepText = q => q.steps.map(s => texText(s)).join('\n');
  function qText(q) { const l = [`第 ${q.no} 题　答案：${texText(q.a)}`]; if (q.stem) l.push(texText(q.stem)); q.o.forEach(x => l.push(`${x.k}. ${x.t ? texText(x.t) + '　' : ''}${x.ok ? '对' : '错'}：${texText(x.w)}`)); if (q.steps.length) l.push('解：', stepText(q)); else if (q.why && !q.o.length) l.push(texText(q.why)); if (q.tip) l.push('易错：' + texText(q.tip)); return l.join('\n'); }
  function allText(it) { const out = [], q = it.quote ? texText(it.quote) + '\n' : ''; it.turns.forEach((t, i) => { if (t.r === 'u') out.push((i ? '' : q) + '问：' + (t.show || t.c)); else { const p = parse(t.c), k = p.S.filter(s => s.no); out.push(k.length ? (p.top ? '答案：' + p.top.map(x => `${x[0]} ${texText(x[1])}`).join('；') + '\n\n' : '') + p.S.map(s => s.no ? qText(question(s)) : s.b.map(b => texText(b.s)).join('\n')).join('\n\n') : texText(t.c)); } }); return out.join('\n\n'); }

  /* ---------- 设置 ---------- */
  function settings() {
    const say = LS.get('hx-ask-say', '') || '', rad = (name, arr, v) => `<div class="seg" role="radiogroup" data-g="${name}">${arr.map(([k, t]) => `<button type="button" role="radio" aria-checked="${String(k) === String(v)}" data-v="${k}">${t}</button>`).join('')}</div>`;
    const s = App.sheet({ title: '怎么答', cls: 'ask-set', body: `<h3>型号</h3><div class="ms" role="radiogroup" data-g="m">${MODELS.filter(m => m.k !== 'inherit' || canInherit || set.m === 'inherit').map(m => `<button type="button" role="radio" aria-checked="${m.k === set.m}" data-v="${m.k}"><b>${m.name}</b><span class="dim">${m.say}</span></button>`).join('')}</div><input class="field" data-id placeholder="claude-opus-5-6" aria-label="型号的 id" autocapitalize="off" autocomplete="off" spellcheck="false" ${set.m === 'custom' ? '' : 'hidden'}><p class="dim" data-bad hidden>这个 id 不像型号，会先按“均衡”档答。</p>
      <h3>想多久</h3>${rad('e', [['', '看着办'], ['low', '少'], ['medium', '适中'], ['high', '久']], set.e)}<p class="dim">越久越稳，也越慢，用掉的额度越多。</p><h3>打字问的时候，带上多少书里的内容</h3>${rad('c', [[0, '不带'], [1, '结论'], [2, '整站']], set.c)}
      <h3>老师的要求</h3><textarea class="field" rows="3" maxlength="600" placeholder="比如：计算题要先写公式再代数；氧化数写在元素上方" aria-label="老师的要求">${esc(say)}</textarea><p class="dim">每次都会一起发过去。能斯特方程的系数和 φ 的写法跟着全书的设置走，现在是 ${esc(App.set.c592)} 和 ${App.set.phi ? 'φ' : 'E'}。</p>` });
    const id = $('[data-id]', s.body), bad = $('[data-bad]', s.body), chk = () => { id.hidden = set.m !== 'custom'; bad.hidden = set.m !== 'custom' || !id.value || validId(set.id); }; id.value = set.id; chk(); id.addEventListener('input', () => { set.id = id.value.trim(); LS.set(SKEY, set); chk(); }); $('textarea', s.body).addEventListener('input', e => e.target.value.trim() ? LS.set('hx-ask-say', e.target.value) : LS.del('hx-ask-say'));
    s.body.addEventListener('click', e => { const b = e.target.closest('[data-v]'), g = b && b.closest('[data-g]'); if (!b) return; const k = g.dataset.g; set[k] = k === 'c' ? +b.dataset.v : b.dataset.v; LS.set(SKEY, set); $$('[data-v]', g).forEach(x => x.setAttribute('aria-checked', x === b)); chk(); });
  }

  /* ---------- 点 ---------- */
  function keepOne(it, ti, no) {
    if (savedId(it, ti, no)) return savedId(it, ti, no); const t = it.turns[ti], s = t && parse(t.c).S.find(x => x.no === no) || (!t && it.part ? parse(it.part).S.find(x => x.no === no) : null) || (live[it.id] ? parse(tidy(live[it.id])).S.find(x => x.no === no) : null); if (!s) return null; const q = question(s);
    const m = /^\s*([A-H])(?![A-H])/.exec(q.mine), id = keepQ({ q: q.stem || `第 ${no} 题（题干没有抄下来，看原来那一页）`, o: q.o.length > 1 && q.o.every(x => x.t) ? q.o.map(x => x.t) : [], a: q.a, why: q.why, n: q.n, trap: q.o.map(x => x.ok ? null : x.w) }, it.id, m ? ABC.indexOf(m[1]) : null); if (!id) return null; (it.saved = it.saved || {})[ti + '-' + no] = id; save();
    if (!q.n.length) find(q.stem, 1).then(r => { const x = App.mine.get(id); if (x && r[0] && G.nodes[r[0].id] && near(r[0])) { const c = Object.assign({}, x, { n: [r[0].id] }); App.mine.del(id); App.mine.add(c); } }).catch(() => { }); return id;
  }
  const refoot = it => { $$('.doc', page).length && draw(it, true); };
  function click(e) {
    const x = e.target.closest('[data-try],[data-q],[data-mode],[data-a]'); if (!x || !R.contains(x)) return; const it = at && items.find(i => i.id === at), a = x.dataset.a, sec = x.closest('.qa');
    if (x.dataset.try) { about = x.dataset.id ? [x.dataset.id] : []; ta.value = x.dataset.try; drawAbout(); send(); return; } if (x.dataset.q) { ta.value = x.dataset.q; size(); send(); return; }
    if (x.dataset.mode) { mode = x.dataset.mode; $$('[data-mode]', desk).forEach(b => b.setAttribute('aria-checked', b === x)); return; }
    if (a === 'go') return send(); if (a === 'set') return settings(); if (a === 'nobook') { swap(''); drawPics(); refresh(); return; } if (a === 'noabout') { quote = spot = ''; about = []; from = ''; drawAbout(); refresh(); return; } if (a === 'zoom') return zoom(x.closest('figure').dataset.k, !!x.closest('.shots,.mini')); if (a === 'unpic') return unpic(x.closest('figure').dataset.k);
    if (a === 'del') { const i = it || items.find(i => i.id === (x.closest('li') || { dataset: {} }).dataset.id); if (!i) return; remove(i); if (view === 'page') App.go('asks'); else rows(); return; }
    if (a === 'clear') { const s = App.sheet({ title: `清空 ${items.length} 页`, body: '<p>问过的话、回答和照片都会删掉，找不回来。存进错题本的题还在。</p><p class="row"><button class="stamp" type="button">清空</button></p>' }); $('.stamp', s.body).onclick = () => { items.forEach(i => { if (ctl[i.id]) ctl[i.id].abort(); dropPics(i); }); items = []; save(); s.close(); rows(); }; return; }
    if (!it) return; if (a === 'redo') { if (it.st === 'wait') return; if (navigator.onLine === false) return App.toast('现在没有网，连上再试'); run(it, true); return; } if (a === 'goon') { if (it.st !== 'wait') follow(it, '接着上面没写完的地方往下写，写过的不要重复。', []); return; }
    if (a === 'src') { e.preventDefault(); toSrc(it); return; }
    if (a === 'jump') { const t = $$('.qa', x.closest('.doc')).find(s => s.dataset.n === x.dataset.n); if (t) t.scrollIntoView({ block: 'start', behavior: Ink.still.matches ? 'auto' : 'smooth' }); return; } if (a === 'copyall') return copy(allText(it)); if (a === 'lab') { App.recipe = it.mix; return; }
    const doc = x.closest('.doc'), ti = doc ? it.turns.map((t, i) => i).filter(i => it.turns[i].r === 'a')[$$('.doc', page).indexOf(doc)] : -1, T = ti == null ? it.turns.length : ti, src = it.turns[T] ? it.turns[T].c : live[it.id] ? tidy(live[it.id]) : it.part, no = sec && sec.dataset.n;
    if (a === 'copystep' || a === 'copyq') { const S = parse(src || '').S, s = sec ? S.find(s => s.no === no) : S[0]; if (!s) return; const q = question(s); return copy(a === 'copyq' ? qText(q) : stepText(q), a === 'copyq' ? '复制好了' : '步骤复制好了，上下标都换成了能抄的字'); }
    if (a === 'keep') { const id = keepOne(it, T, no); if (!id) return App.toast('这台设备存不下了，先删几页旧记录'); mark(it, sec, T, no); App.toast('存进错题本了，会排进复习', '撤掉', () => { App.mine.del(id); mark(it, sec, T, no); }); return; }
    if (a === 'unkeep') { const id = savedId(it, T, no); if (id) App.mine.del(id); mark(it, sec, T, no); return; }
    if (a === 'keepall') { x.disabled = true; const ids = parse(it.turns[it.turns.length - 1].c).S.filter(s => s.no && !savedId(it, it.turns.length - 1, s.no)).map(s => keepOne(it, it.turns.length - 1, s.no)).filter(Boolean); refoot(it); App.toast(ids.length ? `存了 ${ids.length} 道，会排进复习` : '这台设备存不下了，先删几页旧记录', ids.length ? '撤掉' : '', () => { ids.forEach(i => App.mine.del(i)); refoot(it); }); }
  }
  function mark(it, sec, ti, no) { if (sec && sec.isConnected) foot({ el: sec }, it, ti, no); }

  App.screen('ask', {
    mount,
    enter(arg, { hash, back, again }) {
      shown = true; const p = App.asking; App.asking = null; const want = p ? '' : hash === 'asks' ? 'list' : arg && arg !== 'photo' ? 'page' : 'desk';
      if (want === 'page') {
        const it = items.find(x => x.id === arg); if (!it) { App.toast('这一页已经不在了'); App.go('asks'); return; } const same = at === arg && view === 'page'; view = 'page'; at = arg; show(); setBar('page', { back: 1, title: it.book ? '对课本' : it.kind === 'photo' ? '拍的题' : '提问', right: [App.ib('trash', '删掉这一页', 'data-a="del"'), App.ib('gear', '怎么答', 'data-a="set"')] });
        draft('-' + it.id); if (it.unread) { delete it.unread; save(); } draw(it, true); drawAbout(); drawPics(); return same && again ? true : undefined;
      }
      at = null; docs = []; if (clock) { clearInterval(clock); clock = 0; }
      if (want === 'list') { view = 'list'; show(); setBar('list', { back: 1, title: '目录' }); if (!$('.find', list)) { list.innerHTML = '<canvas class="coil" aria-hidden="true"></canvas><input class="field find" type="search" placeholder="搜问过的：缓冲、2 B、12月" aria-label="搜问过的"><p class="none dim"></p><ul class="rows"></ul><p data-clr><button class="txt" type="button" data-a="clear">全部清空</button></p>'; const f = $('.find', list); App.keep(f, 'asks'); let t; f.addEventListener('input', () => { clearTimeout(t); t = setTimeout(rows, 120); }); } coil($('.coil', list)); rows(); return; }
      view = 'desk'; show(); setBar('desk', { title: '提问', right: [App.ib('menu', '翻目录', 'data-to'), App.ib('gear', '怎么答', 'data-a="set"')] }); const m = $('[data-to]', bar); if (m) m.onclick = () => App.go('asks');
      swap(p ? (G.sec[p.book] ? p.book : '') : arg === 'photo' && !back ? '' : bk);
      if (p && bk) { quote = spot = from = ''; about = []; scrollTo(0, 0); } else if (p) {
        about = [].concat(p.about || []).filter(x => G.nodes[x] || G.sec[x]); spot = [].concat(p.about || []).filter(x => typeof x === 'string' && !G.nodes[x] && !G.sec[x]).join('，'); let text = String(p.text || '').trim(); quote = String(p.quote || '').trim(); from = p.from || (about[0] || ''); if (!p.send && !quote && !spot && text && !/[？?]$/.test(text) && text.length > 14) { quote = text; text = ''; }
        const go = () => { if (p.send && (text || quote || pics.length) && aiSt !== 'none' && navigator.onLine !== false) { ta.value = text; send(); } else { if (text) { ta.value = text; LS.set(dk, text); } size(); drawAbout(); refresh(); if (!touch()) ta.focus(); } };
        if (p.images && p.images.length) { pics = []; addPics([...p.images]).then(go); } else if (p.send) { const hold = pics; pics = []; go(); if (hold.length) { pics = hold; LS.set('hx-ask-pics', pics); } } else go();
      }
      ink(); drawAbout(); drawPics(); refresh(); if (arg === 'photo' && !back && !p && !pics.length && picsOk() && aiSt !== 'none' && navigator.userActivation && navigator.userActivation.isActive) $('.slot input', desk).click();
    },
    leave() { shown = false; docs = []; if (clock) { clearInterval(clock); clock = 0; } cancelAnimationFrame(raf); clearTimeout(late); raf = late = 0; },
    ink
  });
  function show() { desk.hidden = view !== 'desk'; page.hidden = view !== 'page'; list.hidden = view !== 'list'; pen.hidden = view === 'list'; R.dataset.v = view; }
  function ink() { if (!R) return; const L = $$('.doc .b', R).filter(e => !e.matches('.tb')); L.forEach(e => { e.classList.remove('small', 'wide'); e.style.removeProperty('--k'); }); fit(L); $$('.coil', R).forEach(c => { if (c.offsetParent) coil(c); }); const s = $('.slot', desk); if (!s.hidden && s.offsetParent) finder($('canvas', s)); Ink.icons(R); size(); }
  App.askKit = { texText, balance, find, parse, question, mix };
})();
