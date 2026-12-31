/* drill.js：刷题。入口、做题、结算、错题本、自己拍的题、模拟卷、摸底。
   hx-drill  {键: 一组题}，最近 8 组；一组 = {key,title,ids,i,a:{题号:[选了什么,对不对]},p:{题号:选项顺序},m0:做之前十三章的掌握,m1,done,t}
             选了什么记原来的序号（判断题记 true/false，-1 是“不会”），p 只管显示顺序。
   hx-mock   {run: 没交的卷子, last: 上一份交了的, hist: [[分钟数,卷名,对,共]], opt: 上次的设置}
   hx-place  {t, st:{章:[站,为什么]}, mk:[摸底时顺手标成读过的站]}
   错题本的规则：最近两次作答里有错的就在本子里。答错记一次，之后连着答对两次才离开，中间再错重新数。
             和 learn.wrong() 是同一条规矩，这里多算一个还差几次。 */
(function () {
  'use strict';
  const { $, $$, esc, G, LS } = App, L = App.learn, { path } = Glass, AB = 'ABCDEFGH', DAY = 1440;
  const mins = () => Math.floor(Date.now() / 60000), still = () => { const s = Ink.still; return !!(s && (typeof s === 'object' ? s.matches : s)); };
  let view, serial = 0, arts = [], loops = new Set(), lockT = 0, keyFn = null, stopFn = null;

  /* ---------- 小件 ---------- */
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const lock = (ms = 320) => { lockT = performance.now() + ms; }, locked = () => performance.now() < lockT;
  const art = (cv, fn) => { if (!cv) return; arts = arts.filter(x => x[0] !== cv); arts.push([cv, fn]); fn(cv); };                                                    // 登记一块画布，换主题换宽度时重画
  function run(ms, fn, end) {                                                                                                    // 一段会自己停的动画
    if (still() || ms <= 0) { fn(1); end && end(); return; } const h = { id: 0 }; let t0 = 0; loops.add(h);
    const f = t => { if (!t0) t0 = t; const k = Math.min(1, (t - t0) / ms); fn(k); if (k < 1) h.id = requestAnimationFrame(f); else { loops.delete(h); end && end(); } }; h.id = requestAnimationFrame(f);
  }
  const halt = () => { loops.forEach(h => cancelAnimationFrame(h.id)); loops.clear(); };
  function page(html) { halt(); arts = []; keyFn = null; if (stopFn) { const f = stopFn; stopFn = null; f(); } view.innerHTML = html; view.className = 'v'; return view; }
  const barEl = o => { view.prepend(App.bar(o)); Ink.icons(view); };
  const seen = id => L.q(id), T = id => App.f(G.nodes[id] ? G.nodes[id].t : ''), CH = App.CH;
  const secName = id => { const s = G.sec[id]; return s.line ? s.short || `${s.num} ${s.title}` : '地基'; };
  const levels = () => CH.map(c => +L.chap(c.n).m.toFixed(4)), chOf = id => { const q = L.index[id]; return q && q.sec ? G.sec[q.sec].line : -1; };
  const level = m => .12 + .76 * Math.max(0, Math.min(1, m)), lvOf = c => c.fresh ? .94 : level(c.m);                             // 掌握 0–1 换成瓶子里的液面，和首页的试剂架同一把尺：没开封的是满瓶
  const when = t => { const d = new Date(t * 60000), n = new Date(), k = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(n).setHours(0, 0, 0, 0)) / 864e5); return k === 0 ? '今天' : k === -1 ? '昨天' : k === 1 ? '明天' : `${d.getMonth() + 1} 月 ${d.getDate()} 日`; };
  let full = 0; const put = (k, v) => { if (!LS.set(k, v) && !full) { full = 1; App.toast('浏览器存不进东西了，关掉这页进度会丢'); } };

  /* 题里的字：**粗** 和 $公式$。KaTeX 没来的时候用 rough 顶上，来了再换 */
  const GK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', varepsilon: 'ε', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', nu: 'ν', pi: 'π', Pi: 'Π', rho: 'ρ', sigma: 'σ', Sigma: 'Σ', tau: 'τ', varphi: 'φ', phi: 'φ', psi: 'ψ', Psi: 'Ψ', omega: 'ω', Omega: 'Ω', chi: 'χ', eta: 'η', kappa: 'κ', zeta: 'ζ', xi: 'ξ', lt: '&lt;', gt: '&gt;', times: '×', cdot: '·', pm: '±', mp: '∓', div: '÷', le: '≤', leq: '≤', leqslant: '≤', ge: '≥', geq: '≥', geqslant: '≥', ne: '≠', neq: '≠', approx: '≈', sim: '~', propto: '∝', infty: '∞', to: '→', rightarrow: '→', longrightarrow: '→', leftarrow: '←', rightleftharpoons: '⇌', leftrightarrow: '↔', Rightarrow: '⇒', uparrow: '↑', downarrow: '↓', circ: '°', ominus: '⊖', sum: '∑', int: '∫', partial: '∂', ln: 'ln ', lg: 'lg ', log: 'log ', exp: 'exp ', max: 'max', min: 'min', sin: 'sin ', cos: 'cos ', quad: ' ', qquad: ' ', ldots: '…', cdots: '…', dots: '…', prime: '′', ll: '≪', gg: '≫', equiv: '≡', bullet: '•', square: '□', star: '*', ast: '*', mid: '|', vert: '|', parallel: '∥', perp: '⊥', in: '∈', ell: 'ℓ', because: '因为', therefore: '所以', percent: '%' };
  function rough(src) {
    let s = src, k = 0; const M = Object.assign({}, window.TEX_MACROS, { '\\ph': App.set.phi ? '\\varphi' : 'E' }); let i = 0;
    const group = () => { while (s[i] === ' ') i++; if (s[i] === '{') { i++; const r = seq('}'); i++; return r; } if (s[i] === '\\') return cmd(); return esc(s[i++] || ''); };
    const raw = () => { while (s[i] === ' ') i++; if (s[i] !== '{') return s[i++] || ''; let d = 0, j = i; do { if (s[i] === '{') d++; if (s[i] === '}') d--; i++; } while (d && i < s.length); return s.slice(j + 1, i - 1); };
    const cmd = () => {
      i++; const m = /^[a-zA-Z]+/.exec(s.slice(i)); if (!m) { const c = s[i++]; return c === ',' || c === ';' || c === ' ' || c === ':' ? ' ' : c === '!' ? '' : c === '|' ? '‖' : c === '\\' ? ' ' : esc(c || ''); } const n = m[0]; i += n.length; while (s[i] === ' ') i++; const mac = M['\\' + n];
      if (mac != null && k++ < 60) { const def = String(mac), ar = [raw, raw].slice(0, /#2/.test(def) ? 2 : /#1/.test(def) ? 1 : 0).map(f => f()); const rest = s.slice(i); s = def.replace(/#([12])/g, (_, a) => ar[a - 1]); s = (/\\[a-zA-Z]+$/.test(s) && /^[a-zA-Z]/.test(rest) ? s + ' ' : s) + rest; i = 0; return ''; }
      if (/^[dt]?frac$/.test(n)) { const a = group(), b = group(), w = x => /[+\-−·×= ]/.test(x.replace(/<su[bp]>.*?<\/su[bp]>|<[^>]*>/g, '').trim()) ? `(${x.trim()})` : x; return `${w(a)}/${w(b)}`; }
      if (n === 'sqrt') { const a = group(); return `√(${a})`; } if (n === 'overline' || n === 'bar') return group() + '̄'; if (n === 'left' || n === 'right' || n === 'middle') { if (s[i] === '.') i++; return ''; }
      if (/^(?:big|Big|bigg|Bigg)[lrm]?$|^(?:display|text|script)style$|^limits$|^boldsymbol$/.test(n)) return ''; if (n === 'begin' || n === 'end') { raw(); return ' '; } if (n === 'rule') { raw(); raw(); return ''; }
      if (n === 'overset' || n === 'stackrel' || n === 'xrightarrow') { const a = group(); return n === 'xrightarrow' ? ` —${a}→ ` : group() + `<sup>${a}</sup>`; } if (n === 'underset') { const a = group(); return group() + `<sub>${a}</sub>`; }
      if (GK[n]) return GK[n]; while (s[i] === ' ') i++; return s[i] === '{' ? group() : '';
    };
    const seq = end => { let o = ''; while (i < s.length && s[i] !== end) { const c = s[i]; if (c === '\\') o += cmd(); else if (c === '{') o += group(); else if (c === '^') { i++; const g = group(); o += g === '°' ? '°' : `<sup>${g.replace(/-/g, '−')}</sup>`; } else if (c === '_') { i++; o += `<sub>${group()}</sub>`; } else if (c === '~' || c === '&') { o += ' '; i++; } else if (c === "'") { o += '′'; i++; } else { o += c === '-' ? '−' : esc(c); i++; } } return o; };
    try { return `<span class="rg">${seq('')}</span>`; } catch (e) { return esc(src); }
  }
  const bold = h => h.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'), rich = s => bold(esc(s)).replace(/\$\$?([^$]+)\$\$?/g, (m, t) => (t.includes('\n') ? '$$' + t.trim().replace(/\s*\n\s*/g, ' ') + '$$' : m)).replace(/\n?(\$\$[^$]+\$\$)\n?/g, '$1').replace(/\n/g, '<br>'), plain = s => bold(String(s == null ? '' : s).split(/\$\$?([^$]+)\$\$?/).map((x, i) => i % 2 ? rough(x.trim()) : esc(x)).join('')).replace(/\n/g, '<br>');
  const slot = (s, cls = '', tag = 'div') => `<${tag} class="m ${cls}" data-s="${esc(s)}"></${tag}>`;
  const done1 = new Map(), key1 = s => App.set.phi + s;                                                                          // 排好的字留着：趁人读题先把解释排了，点下去只剩贴上去
  function set1(s) { const k = key1(s); let h = done1.get(k); if (h == null) { const d = document.createElement('div'); d.innerHTML = rich(s); App.texNow(d); h = d.innerHTML; if (done1.size > 240) done1.clear(); done1.set(k, h); } return h; }
  function early(qs) {
    const my = serial, a = qs.filter(Boolean).flatMap(q => [q.why].concat(Array.isArray(q.trap) ? q.trap : q.trap ? [q.trap] : [], q.q, q.o || [])).filter(s => typeof s === 'string' && s.includes('$')), idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 900 }) : f => setTimeout(f, 60);
    (function next() { idle(() => { if (my !== serial || !window.renderMathInElement) return; while (a.length && done1.has(key1(a[0]))) a.shift(); if (a.length) { set1(a.shift()); next(); } }); })();
  }
  function type(el) {                                                                                                            // 把 el 里所有 .m 排好；没有 KaTeX 就先排文字版，等到了再排一次
    const ms = $$('.m[data-s]', el), ok = !!window.renderMathInElement; ms.forEach(m => { m.innerHTML = ok ? set1(m.dataset.s) : plain(m.dataset.s); });
    if (ok) { fit(el); return; }
    if (ms.some(m => m.dataset.s.includes('$'))) App.katex().then(() => { if (el.isConnected) type(el); }, () => { if (el.isConnected && !type.told) { type.told = 1; App.toast('公式排版没有加载下来，先用文字写着'); } });
  }
  function fit(el) {                                                                                                             // 一整块断不开的公式比框宽：先缩一点，还放不下就让它横着滑
    $$('.m', el).forEach(m => { const W = m.clientWidth; if (!W) return; $$('.katex-display', m).forEach(d => FitWide.tex(d)); $$('.katex', m).forEach(k => { if (k.closest('.katex-display')) return; const big = () => Math.max(0, ...$$('.base', k).map(b => b.getBoundingClientRect().width)); [18, 0].forEach((z, t) => { if (big() > W - z) k = FitWide.ease(k, t); }); const w = big(); if (w > W) k.style.fontSize = (1.21 * Math.max(.76, W / w * .985)).toFixed(3) + 'em'; }); const big = m.scrollWidth > W + 3; m.classList.toggle('wide', big); if (big) m.tabIndex = 0; });
  }

  /* 取题。题库里的按节取，自己拍的在本机 */
  const bank = Object.create(null);
  function own(m) {
    const q = { id: m.id, lv: 2, n: (m.n || []).filter(x => G.nodes[x]), q: String(m.q || ''), why: String(m.why || ''), trap: m.trap, mine: 1, type: m.type }; let a = m.a; const o = (Array.isArray(m.o) ? m.o : []).map(String);
    if (m.type === 'choice') { if (typeof a === 'string') a = /^[A-H]$/i.test(a.trim()) ? AB.indexOf(a.trim().toUpperCase()) : +a; if (o.length > 1 && a >= 0 && a < o.length) { q.o = o; q.a = a; return q; } }
    if (m.type === 'judge') { if (typeof a === 'string') a = /^(对|正确|true|√|T)$/i.test(a.trim()) ? true : /^(错|错误|false|×|F)$/i.test(a.trim()) ? false : null; if (typeof a === 'boolean') { q.a = a; return q; } }
    q.type = 'open'; q.o = o; q.a = a == null ? '' : typeof a === 'number' && o[a] ? AB[a] : String(a); return q;
  }
  async function get(id) {
    if (/^my-/.test(id)) { const m = App.mine.get(id); return m ? own(m) : null; } if (bank[id]) return bank[id]; const s = App.secOfQ(id); if (!s) return null;
    (await App.quiz(s) || []).forEach(q => { bank[q.id] = q; }); return bank[id] || null;
  }
  const ahead = ids => { const my = serial; (async () => { for (const s of new Set(ids.map(i => L.index[i] && !L.index[i].mine && L.index[i].sec).filter(Boolean))) { if (my !== serial) return; try { await App.quiz(s); } catch (e) { return; } } })(); };

  /* ---------- 一组题 ---------- */
  const isO = x => !!x && typeof x === 'object' && !Array.isArray(x), good = s => isO(s) && Array.isArray(s.ids) && s.ids.length && isO(s.a) && isO(s.p) ? s : null;
  const sess = () => { const a = LS.get('hx-drill', {}), o = {}; if (isO(a)) Object.keys(a).forEach(k => { if (good(a[k])) o[k] = a[k]; }); return o; };                  // 半截的存档当没有，别让它拖垮题库首页
  const mocks = () => { const a = LS.get('hx-mock', {}), m = isO(a) ? a : {}; ['run', 'last'].forEach(k => { if (m[k] && !good(m[k])) delete m[k]; }); if (!Array.isArray(m.hist)) delete m.hist; else m.hist = m.hist.filter(Array.isArray); const o = m.opt, n = (v, a, b) => Number.isInteger(v) && v >= a && v <= b; if (!isO(o) || !n(o.a, 1, 12) || !n(o.b, o.a, 12) || !n(o.k, 0, 3) || !n(o.min, 0, 60)) delete m.opt; return m; };
  function load(key) { const s = good(sess()[key]); if (!s) return null; s.ids = s.ids.filter(i => L.index[i]); s.i = Math.max(0, Math.min(s.i | 0, s.ids.length - 1)); return s.ids.length ? s : null; }
  function save(s) { const a = sess(); s.t = Date.now(); a[s.key] = s; Object.keys(a).sort((x, y) => (a[y].t || 0) - (a[x].t || 0)).slice(8).forEach(k => { delete a[k]; }); put('hx-drill', a); }
  function drop(key) { const a = sess(); delete a[key]; put('hx-drill', a); }
  const make = (key, title, ids, more) => Object.assign({ key, title, ids, i: 0, a: {}, p: {}, m0: levels(), t: Date.now() }, more);
  const answered = s => s.ids.filter(i => s.a[i]).length;

  /* 错题本：还差几次连对 */
  const owe = id => { const q = L.q(id); if (!q) return 0; const k = q.a.indexOf(false); return k < 0 || k > 1 ? 0 : 2 - k; };
  const wrongs = () => Object.keys(L.index).filter(owe).sort((a, b) => L.q(b).last - L.q(a).last);

  /* 挑题：错着的先来几道，再没做过的，再隔得最久的 */
  const byLv = (a, b) => L.index[a].lv - L.index[b].lv, qids = sec => (G.q[sec] || []).map(([k]) => `${sec.split('-')[0]}-q${String(k).padStart(2, '0')}`);
  function choose(ids, n, mode, mix) {
    const fresh = ids.filter(i => !seen(i)), bad = ids.filter(owe).sort((a, b) => L.q(a).last - L.q(b).last), old = ids.filter(i => seen(i) && !owe(i)).sort((a, b) => L.q(a).last - L.q(b).last), hard = x => L.index[x].lv, S = new Set(), add = (a, k) => { for (const i of a) { if (S.size >= n || k <= 0) return; if (!S.has(i)) { S.add(i); k--; } } };
    if (mode === 'hard') { const h = shuffle(ids).sort((a, b) => hard(b) - hard(a) || !!seen(a) - !!seen(b)); add(h, n); return [...S]; }
    if (mode !== 'new') add(bad, 3); add(mix ? shuffle(fresh) : fresh.slice().sort(byLv), n); if (mode === 'new' && S.size) return [...S].sort(byLv); add(bad, n); add(old, n); return [...S].sort(byLv);
  }
  function today() {
    const all = L.all(), n = 15, S = new Map(), why = {}, now = mins(), add = (ids, kind, k) => { for (const i of ids) { if (S.size >= n || k <= 0) break; if (!S.has(i)) { S.set(i, kind); k--; } } }, cnt = k => [...S.values()].filter(x => x === k).length;
    const R = L.range(), inR = id => !R || R.includes(App.chapOf(id)), qin = i => !R || L.index[i].mine || inR(L.index[i].sec);   // 设了考哪几章，就只在这几章里挑
    const due = L.due().filter(qin); add(due, 'due', 7);
    if (cnt('due')) { const d = [...S.keys()], w = d.filter(i => !L.q(i).good).length, days = Math.floor((now - Math.min(...d.map(i => L.q(i).last))) / DAY); why.due = w === d.length ? '上次没答对的，再来一次' : `${days > 0 ? `隔得最久的有 ${days} 天了` : '该再答一次了'}${w ? `，其中 ${w} 道上次错了` : ''}`; }
    const weak = G.order.filter(id => { const x = L.node(id); return x && x.m < .5 && x.bad > 0 && inR(id); }).sort((a, b) => L.node(a).m - L.node(b).m), spots = [...new Set(weak.flatMap(id => [L.root(id), id]))]; let first = null;
    for (const st of spots) { if (cnt('weak') >= 5) break; const k = S.size; add(L.of(st).filter(i => !seen(i) || (now - L.q(i).last > DAY / 2 && !L.q(i).good)).sort((a, b) => !!seen(a) - !!seen(b) || byLv(a, b)), 'weak', Math.min(2, 5 - cnt('weak'))); if (S.size > k && !first) first = st; }
    if (first) why.weak = `“${App.plain(G.nodes[first].t)}”一带没站稳`;
    let at = 0; const nx = L.next(), lastQ = all.length && L.index[all[all.length - 1][0]]; if (nx && nx.kind === 'new' && G.nodes[nx.id]) at = App.ord(nx.id); else if (lastQ && lastQ.sec) at = App.ord(G.sec[lastQ.sec].nodes[0]) || 0;
    const line = G.order.slice(at).concat(G.order.slice(0, at)).filter(inR); let f2 = null;
    for (const loose of [0, 1]) for (const st of line) { if (S.size >= n) break; if (!loose && G.nodes[st].tier === 'extra') continue; const k = S.size; add(L.of(st).filter(i => !seen(i) && L.index[i].n[0] === st && (loose || L.index[i].lv < 3)).sort(byLv), 'new', loose ? 9 : 2); if (S.size > k && !f2) f2 = st; }
    if (f2) why.new = `从${secName(G.nodes[f2].s).replace(/^(?=[\d])/, ' ')}往后，没碰过的`; if (S.size < n) add(Object.keys(L.index).filter(i => seen(i) && qin(i)).sort((a, b) => L.q(a).last - L.q(b).last), 'old', n); if (cnt('old')) why.old = `${R ? '这几章' : '全书'}的题都做过了，挑隔得最久的`;
    return make('today', '今天这组', [...S.keys()], { kd: Object.fromEntries(S), why, d: new Date().toDateString() });
  }
  const KD = [['due', '到期'], ['weak', '薄弱'], ['new', '新题'], ['old', '回头']];
  function todayS(fresh) { let s = fresh ? null : load('today'); if (!s || !s.kd || !s.why || s.d !== new Date().toDateString() || (!answered(s) && !s.done)) { s = today(); save(s); } return s; }

  /* 地址对应的一组题。返回 {title, ids} 或 {none: 空状态的 HTML} */
  function source(arg) {
    let m; const mode = LS.get('hx-drill-mode', 'mix'), idx = L.index;
    if (arg === 'due') { const ids = L.due().slice(0, 20); if (ids.length) return { title: '到期复习', ids }; const nx = Object.keys(idx).filter(i => L.q(i)).map(i => L.q(i).due).filter(t => t > mins()).sort((a, b) => a - b); return { title: '到期复习', none: nx.length ? ['现在没有到期的题', `最早的一批在${when(nx[0])}，那天有 ${nx.filter(t => when(t) === when(nx[0])).length} 道。做过的题会隔 1、2、4、8、16、35 天各回来一次，答错的当天就回来。`] : ['还没有要复习的题', '做过的题会隔 1、2、4、8、16、35 天各回来一次，答错的当天就回来。先做一组，明天这里就有了。'] }; }
    if ((m = /^wrong-go(?:-c(\d+))?$/.exec(arg))) { const ids = wrongs().filter(i => m[1] == null || chOf(i) === +m[1]).reverse().slice(0, 15); return ids.length ? { title: '错题', ids: shuffle(ids) } : { title: '错题', none: ['错题本是空的', '答错的题会记在这里，连着答对两次才离开。'] }; }
    if (arg === 'mine-go') { const ids = App.mine.list().map(x => x.id).filter(i => idx[i]).slice(0, 20); return ids.length ? { title: '自己拍的题', ids } : { title: '自己拍的题', none: ['还没有自己拍的题', '在提问里拍一道小测题，收下来以后就在这里，和题库一起记分、一起复习。'] }; }
    if ((m = /^mine-(my-.+)$/.exec(arg)) && idx[m[1]]) return { title: '自己拍的题', ids: [m[1]] };
    if ((m = /^c(\d+)-go$/.exec(arg)) && CH[+m[1]]) { const c = CH[+m[1]], ids = choose(c.secs.flatMap(s => qids(s.id)), 10, mode, 1); return { title: c.short, ids }; }
    if ((m = /^n-(.+)$/.exec(arg)) && G.nodes[m[1]]) { const id = m[1], a = L.of(id), own = a.filter(i => idx[i].n[0] === id), ids = [...new Set(choose(own, 10).concat(choose(a, 10)))].slice(0, 10); return ids.length ? { title: App.plain(G.nodes[id].t), ids } : { title: App.plain(G.nodes[id].t), none: ['这一站没有单独的题', '它的意思会在后面几站的题里考到。', G.nodes[id].s] }; }
    if (G.sec[arg]) { const ids = choose(qids(arg), 10, mode); return ids.length ? { title: secName(arg), ids } : { title: G.sec[arg].title, none: ['这一节没有题', ''] }; }
    return null;
  }

  /* ---------- 画 ---------- */
  const MARK = {
    ok: [[() => path().M(8, 29).C(13, 32, 18, 39, 21.6, 47).C(27, 31, 38, 14, 54, 5), 300, [.8, 1.5, 1.5, 1.1, .8, .5]]],
    no: [[() => path().M(11, 12).C(22, 22, 36, 36, 48, 49), 190, [.9, 1.3, 1.1]], [() => path().M(48, 10).C(35, 22, 22, 37, 10, 50), 190, [1.2, 1.1, .7]]],
    ring: [[() => path().E(29, 29, 20, 18, -2.2, 4.4), 220, [.8, 1.1, 1.2, 1, .7]]]
  };
  function mark(cv, kind, live, S = 58) {                                                                                        // 红笔一笔一笔画；live 时有动作
    const C = kind === 'ring' ? Ink.C.ink : Ink.C.red, st = MARK[kind], W = kind === 'ring' ? 2.6 : 4.2, u = S / 58, sum = st.reduce((s, x) => s + x[1] + 60, 0);
    const draw = (cv, k) => { const g = Ink.fit(cv, S, S), body = g => { g.save(); g.scale(u, u); g.fillStyle = Ink.css(C); let t = k * sum; for (const [p, ms, press] of st) { if (t <= 0) break; const f = Math.min(1, t / ms), e = f * f * (3 - 2 * f), pts = p().p, n = Math.max(2, Math.ceil(pts.length * e)); Ink.pen(g, pts.slice(0, n), { w: W, press: press.slice(0, Math.max(1, Math.ceil(press.length * e))), tip: [2, f < 1 ? 1 : 8], seed: 6, wob: .3 }); t -= ms + 60; } g.restore(); }; k < 1 ? body(g) : Ink.line(g, S, S, body); };
    arts.push([cv, c => draw(c, 1)]); live ? run(sum, k => draw(cv, k)) : draw(cv, 1);
  }
  /* 一排小方格：0 没做 1 对 2 错 3 已答（没判）。cur 是正在做的那格 */
  function boxes(cv, W, st, { s = 22, gap = 6, cur = -1, max = 99 } = {}) {
    const per = Math.max(1, Math.min(max, Math.floor((W + gap) / (s + gap)))), rows = Math.ceil(st.length / per), w = Math.min(st.length, per) * (s + gap) - gap + 6, h = rows * (s + gap) - gap + 8, g = Ink.fit(cv, w, h), at = i => [2 + (i % per) * (s + gap), 5 + Math.floor(i / per) * (s + gap)];
    Ink.line(g, w, h, g => { st.forEach((v, i) => { const [x, y] = at(i); g.fillStyle = Ink.css(i === cur || v ? Ink.C.ink : Ink.C.ink2); Ink.pen(g, path().M(x, y).L(x + s, y).L(x + s, y + s).L(x, y + s).L(x, y), { w: i === cur ? 2.8 : 1.1, tip: [0, 0], seed: 3 + i, wob: .35 }); if (v === 3) { Glass.area(g, path().M(x + 2, y + 2).L(x + s - 2, y + 2.3).L(x + s - 2.3, y + s - 2).L(x + 2.2, y + s - 2.3)); g.globalAlpha = i === cur ? 1 : .62; g.fill(); g.globalAlpha = 1; } }); });
    if (st.some(v => v === 1 || v === 2)) Ink.line(g, w, h, g => { g.fillStyle = Ink.css(Ink.C.red); st.forEach((v, i) => { if (v !== 1 && v !== 2) return; const [x, y] = at(i), k = s / 22, o = { w: 2.3, tip: [1, 4], seed: i + 5, wob: .3 }, q = path(x, y, k); if (v === 1) Ink.pen(g, q.M(3, 11).C(6, 13, 8, 16, 9, 19).C(12, 11, 17, 4, 24, -2), o); else { Ink.pen(g, q.M(4, 4).L(18, 19), o); Ink.pen(g, path(x, y, k).M(18, 3).L(4, 19), o); } }); });
  }
  const LOOK = [['disc'], ['disc'], ['plate', 'gas'], ['hex', 'amber'], ['disc'], ['drop'], ['wide'], ['disc', 'amber'], ['ball'], ['drop'], ['wide'], ['drop'], ['ball']];   // 瓶形和首页一致
  const flaskOpt = (n, m, more) => Object.assign({ stopper: LOOK[n][0], [LOOK[n][1] || 'x']: true, dark: Ink.dark, seed: n + 2, liquid: { rgb: Ink.hex(CH[n].col), level: m, a: n ? 1 : .5 } }, more);
  function mini(cv, n, m, w = 34, h = 48) { const g = Ink.fit(cv, w + 4, h + 4), c = L.chap(n); Glass.bottle(g, 2, 2, w, h, flaskOpt(n, m == null ? lvOf(c) : m, { line: 1.1 })); }
  function pencil(cv, w = 132, h = 34) {                                                                                         // 搁在纸角上的红蓝铅笔，削了红的那头
    const g = Ink.fit(cv, w, h); g.save(); g.translate(4, h - 9); g.rotate(-.1); const p = (a, o) => Ink.pen(g, a, Object.assign({ w: 1.5, tip: [1, 1], seed: 4 }, o));
    Ink.line(g, w, h, g => { g.fillStyle = Ink.css(Ink.C.paper); Glass.area(g, path().M(2, 0).L(22, -6.5).L(w - 12, -6.5).L(w - 12, 6.5).L(22, 6.5)); g.fill(); g.fillStyle = Ink.css(Ink.C.red); Glass.area(g, path().M(0, 0).L(9, -3).L(9, 3)); g.fill(); g.fillStyle = Ink.css(Ink.C.ink); p(path().M(8, -2.6).L(22, -6.5).L(w - 12, -6.5)); p(path().M(8, 2.8).L(22, 6.5).L(w - 12, 6.5), { w: 2.1 }); p(path().M(22, -6.5).C(25, -4, 20, -2, 23, 0).C(26, 2, 20, 4, 22, 6.5), { w: 1 }); p(path().M(25, -2).L(w - 13, -2), { w: .8 }); p(path().M(25, 2.4).L(w - 13, 2.4), { w: .8 }); p(path().M(w - 12, -6.5).C(w - 8, -6, w - 8, 6, w - 12, 6.5), { w: 1.6 }); }, -6, -h);
    g.restore();
  }
  const paper = (el, seed) => { const cv = $(':scope > .pap', el); requestAnimationFrame(() => { if (cv.isConnected && el.offsetWidth) art(cv, () => Ink.paper(cv, el.offsetWidth, el.offsetHeight, seed, { plain: 1 })); }); };

  /* ---------- 入口 ---------- */
  const li = (href, name, note) => `<a class="li" href="#${href}"><b>${name}</b><span>${note}</span><canvas data-icon="next"></canvas></a>`;
  function home() {
    const first = !L.all().length && !App.done.size, s = todayS(), n = answered(s), fin = !!s.done, a = sess(), w = wrongs().length, due = L.due().length, pl = Object(LS.get('hx-place', null)), mk = mocks(), mine = App.mine.list().length, mapS = load('map'), wire0 = Object(LS.get('hx-quiz', null));
    const half = Object.values(a).filter(x => good(x) && !x.done && x.key !== 'today' && x.key !== 'map' && x.ids.some(i => x.a[i]) && x.ids.some(i => !x.a[i])).sort((x, y) => y.t - x.t)[0];
    const hero = first ? `<h2>先摸个底</h2><p>十五到二十道题，大约十分钟。答对，它前面的内容就跳过；答错，再往前查一层。做完告诉你十二章各从哪里开始。</p><p class="act"><a class="stamp" href="#quiz-map">开始摸底</a></p><p class="alt"><button class="txt" type="button" data-start>不摸底，直接做 ${s.ids.length} 道</button></p>`
      : `<h2>${fin ? '今天这组做完了' : `今天做这 ${s.ids.length} 道`}</h2>${KD.map(([k, t]) => { const c = s.ids.filter(i => s.kd[i] === k); return c.length ? `<div class="kd"><h3>${t} ${c.length} 道</h3><p>${esc(s.why[k] || '')}</p><canvas data-k="${k}"></canvas></div>` : ''; }).join('')}<p class="act">${fin ? '<button class="stamp" type="button" data-more>再来一组</button><a class="txt" href="#quiz-today" data-see>看这组</a>' : `<button class="stamp" type="button" data-start>${n ? `接着做第 ${n + 1} 道` : '开始做'}</button>`}</p>`;
    page(`<div class="in"><section class="today"><canvas class="pap" aria-hidden="true"></canvas>${hero}<canvas class="pencil" aria-hidden="true"></canvas></section>
      <div class="rest">${half ? li('quiz-' + half.key, '接着做', `${esc(half.title)}，做到 ${answered(half)} / ${half.ids.length}`) : ''}${mapS && !mapS.done && answered(mapS) ? li('quiz-map', '接着摸底', `做到第 ${mapS.ids.length} 题`) : ''}${mk.run ? li('quiz-mock', '接着答卷', `${esc(mk.run.title)}，答了 ${answered(mk.run)} / ${mk.run.ids.length}`) : ''}
      <h2 class="hd">按章选</h2><nav class="chs">${CH.slice(1).concat(CH[0]).map(c => { const x = L.chap(c.n), tot = c.secs.reduce((t, s) => t + (G.q[s.id] || []).length, 0); return `<a href="#quiz-c${c.n}"><canvas data-n="${c.n}"></canvas><span><b>${c.n ? c.n + ' ' : ''}${esc(c.short)}</b>${App.gradeTag(x)}<small>做过 ${x.seen} / ${tot}</small></span></a>`; }).join('')}</nav>
      <h2 class="hd">还有</h2>${li('quiz-wrong', '错题本', w ? `${w} 道，连对两次才离开` : '现在是空的')}${due ? li('quiz-due', '到期复习', `${due} 道该再答一次`) : ''}${li('quiz-mine', '自己拍的题', mine ? `${mine} 道` : '还没有')}${li('quiz-mock', '模拟卷', '第 6、7 章照老师小测的规格')}${first ? '' : li('quiz-map', '摸底', pl.t > 0 ? `上次是${when(pl.t)}` : '找十二章各自的起点')}${li('why-wire', '接链', wire0.t > 0 ? `做过 ${wire0.t} 题，对 ${wire0.r || 0} 题` : '从地基接到一个结论')}</div></div>`);
    barEl({ sub: 'quiz', at: 'quiz', title: '题库' });
    $$('.kd canvas', view).forEach(cv => art(cv, () => boxes(cv, $('.today', view).clientWidth - 40, s.ids.filter(i => s.kd[i] === cv.dataset.k).map(i => s.a[i] ? (s.a[i][1] ? 1 : 2) : 0))));
    paper($('.today', view), 12); art($('.pencil', view), cv => pencil(cv));
    const cs = $$('.chs canvas', view), my = serial; cs.forEach(cv => { cv.style.width = '38px'; cv.style.height = '52px'; }); (function next() { if (my !== serial) return; const t = performance.now(); while (cs.length && performance.now() - t < 9) { const cv = cs.shift(); art(cv, () => mini(cv, +cv.dataset.n)); } if (cs.length) requestAnimationFrame(next); })();
    const st = $('[data-start]', view); if (st) st.onclick = () => App.go('quiz-today'); const mo = $('[data-more]', view); if (mo) mo.onclick = () => { todayS(1); App.go('quiz-today'); }; const se = $('[data-see]', view); if (se) se.onclick = e => { e.preventDefault(); see = 1; App.go('quiz-today'); };
  }
  let see = 0;                                                                                                                   // 下一次进来看结果，别另起一组

  /* 一章的页面：瓶子、做十道、按节做 */
  function chapter(n) {
    const c = CH[n], x = L.chap(n), ids = c.secs.flatMap(s => qids(s.id)), bad = ids.filter(owe).length, mode = LS.get('hx-drill-mode', 'mix'), run = load(`c${n}-go`), on = run && !run.done && answered(run), calc = (G.w || []).filter(w => /^练手：/.test(w[2]) && App.chapOf(w[1]) === n), steps = STEPS(n);
    page(`<div class="in ch"><section class="ctop"><div class="big"><canvas></canvas><canvas></canvas><p class="lab"><b>${esc(c.short)}</b><span class="fx">${App.f(c.f)}</span></p></div><div class="cx"><h2>${esc(c.name)}</h2><p>${App.gradeTag(x)}</p><p>${ids.length} 道题，做过 ${x.seen} 道${bad ? `，错着 ${bad} 道` : ''}。</p><p><button class="stamp" type="button" data-go>${on ? `接着做第 ${on + 1} 道` : '做十道'}</button></p></div></section>
      <div class="rest"><div class="seg" role="radiogroup" aria-label="怎么挑题">${[['mix', '混着来'], ['new', '没做过的'], ['hard', '难一点的']].map(([k, t]) => `<button type="button" role="radio" data-m="${k}" aria-checked="${k === mode}">${t}</button>`).join('')}</div>
      <h2 class="hd">按节做</h2>${c.secs.map(s => { const y = L.sec(s.id), t = (G.q[s.id] || []).length; return li('quiz-' + s.id, esc(secName(s.id)), `${y.seen} / ${t}`); }).join('')}${calc.length || steps ? `<h2 class="hd">计算题</h2>${calc.map(w => li('rig-w-' + w[0], esc(w[2].slice(3)), '随机出数')).join('')}${steps ? li('solve', '这一章的计算怎么写步骤', '公式、代入、结果').replace('class="li"', 'class="li" data-solve') : ''}` : ''}<h2 class="hd">考前</h2>${li('sheet', '过一遍，一站一句话', '要点').replace('class="li"', 'class="li" data-pts')}</div></div>`);
    $('[data-pts]', view).onclick = () => { App.sheetAt = { m: 'y', ch: n }; };
    const sv = $('[data-solve]', view); if (sv) sv.onclick = () => addEventListener('screen', e => { if (e.detail.id === 'solve' && !e.detail.arg) { const b = $(`#s-solve [data-ch="${n}"]`); if (b && b.getAttribute('aria-selected') !== 'true') b.click(); } }, { once: true });
    barEl({ back: 1, title: n ? `第 ${n} 章` : '地基' }); bigBottle($('.big', view), n, lvOf(x));
    $$('[data-m]', view).forEach(b => b.onclick = () => { LS.set('hx-drill-mode', b.dataset.m); $$('[data-m]', view).forEach(q => q.setAttribute('aria-checked', q === b)); });
    $('[data-go]', view).onclick = () => { if (!on) drop(`c${n}-go`); App.go(`quiz-c${n}-go`); };
  }
  /* 大瓶子：一张画液体，一张画玻璃，涨液面时只重画液体。返回 set(液面) */
  function bigBottle(el, n, m) {
    const [liq, gls] = $$('canvas', el), lab = $('.lab', el), H = el.clientHeight || 196, w = Math.round(H * .76), h = H - 8; let now = m;
    const fit2 = cv => { const d = Math.min(2, devicePixelRatio || 1), W = w + 16; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.width = W + 'px'; cv.style.height = H + 'px'; } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); return g; };
    const o = () => flaskOpt(n, now, { label: 1, labelH: h * .27 }), wet = () => Glass.bottle(fit2(liq), 8, 4, w, h, Object.assign(o(), { parts: 'liquid' })); el.style.width = w + 16 + 'px';
    art(liq, wet); art(gls, () => { Glass.bottle(fit2(gls), 8, 4, w, h, Object.assign(o(), { parts: 'line' })); const b = Glass.labelBox(8, 4, w, h, o()); Object.assign(lab.style, { left: b.x + 4 + 'px', top: b.y + b.sag * .8 + 'px', width: b.w - 8 + 'px', height: b.h + 'px' }); });
    const V = Glass.bottle(Ink.fit(document.createElement('canvas'), 4, 4), 8, 4, w, h, Object.assign(o(), { parts: 'liquid' })).V;
    return { set(k) { now = k; wet(); }, y: k => V.by - (V.by - V.top) * k, x: 8 + w * .985, w: w + 16, H };
  }

  /* ---------- 做题 ----------
     mode：drill 点了就判；map 摸底，也当场判，解释先收着；mock 模拟卷，只记不判 */
  const pickName = (q, pick, perm) => pick === -1 || pick == null ? '' : q.type === 'judge' ? (pick ? '对' : '错') : AB[perm ? perm.indexOf(pick) : pick] || '';
  const blank = (t, p, sec, go) => { page(`<div class="none"><canvas class="cup" aria-hidden="true"></canvas><h2>${t}</h2><p>${p || ''}</p><p class="row">${go || ''}${sec ? `<a class="stamp" href="#quiz-${sec}">做这一节的题</a>` : ''}<a class="${go || sec ? 'box-b' : 'stamp'}" href="#quiz">回题库</a></p></div>`); art($('.cup', view), cv => Glass.beaker(Ink.fit(cv, 130, 130), 15, 12, 100, 106, { dark: Ink.dark, seed: 3 })); };
  async function ask(S, mode, dir = 0) {
    const my = ++serial, id = S.ids[S.i], mock = mode === 'mock', map = mode === 'map', N = S.ids.length; let q = bank[id] || (/^my-/.test(id) ? await get(id) : null);
    page(`<div class="do${dir ? dir > 0 ? ' fr' : ' fl' : ''}"><button class="prog" type="button" aria-label="答题卡，第 ${S.i + 1} 题，共 ${N} 题"><canvas></canvas></button><article class="q"><p class="wait">正在取题……</p></article><section class="exp" aria-live="polite"></section><div class="foot"></div></div>`);
    barEl({ back: 1, title: map ? `摸底，第 ${N} 题` : `${S.title}`, right: [`<span class="cnt">${mock && S.left != null ? `<b data-left>${clock(S.left)}</b>` : map ? '' : `${S.i + 1} / ${N}`}</span>`] });
    const Q = $('.q', view), X = $('.exp', view), F = $('.foot', view), P = $('.prog', view), wideW = () => P.clientWidth - 4;
    const prog = cv => { const st = S.ids.map(i => S.a[i] ? (mock ? 3 : S.a[i][1] ? 1 : 2) : 0), W = wideW(), s = N > 40 ? 10 : N > 20 ? 14 : Math.min(20, Math.floor(W / Math.max(N, 10)) - 6); boxes(cv, W, st, { s, gap: N > 40 ? 4 : N > 20 ? 5 : 6, cur: S.i }); };
    if (map) P.hidden = true; else { art($('canvas', P), prog); P.onclick = () => card(S, mode); }
    if (mock) startClock(S);
    if (!q) {
      const slow = setTimeout(() => { if (my === serial) $('.wait', Q).insertAdjacentHTML('afterend', '<p class="wait small">网有点慢，再等等，或者左滑先跳过。</p>'); }, 5000);
      try { q = await get(id); } catch (e) { clearTimeout(slow); if (my !== serial) return; Q.innerHTML = `<p class="wait">这道题没有取下来，可能是网断了。做过的都已经记下。</p><p class="wait"><button class="stamp" type="button">再试一次</button></p>`; $('button', Q).onclick = () => ask(S, mode); F.innerHTML = N > 1 && !map ? '<span></span><button class="txt" type="button">先跳过</button>' : ''; const b = $('button', F); if (b) b.onclick = () => move(1); swipe(); return; }
      clearTimeout(slow); if (my !== serial) return;
    }
    if (!q) { S.ids.splice(S.i, 1); if (!S.ids.length) return blank('这组题找不到了', '题可能已经删掉。'); S.i = Math.min(S.i, S.ids.length - 1); return ask(S, mode); }
    if (q.type === 'choice' && (!S.p[id] || S.p[id].length !== q.o.length)) S.p[id] = shuffle(q.o.map((_, i) => i)); keep(S, mode);
    const perm = S.p[id], judge = q.type === 'judge', open = q.type === 'open', at = p => judge ? (p ? 0 : 1) : perm ? perm.indexOf(p) : -1;
    const kind = `${mock ? (judge ? '二、判断' : '一、单选') : judge ? '判断对错' : open ? '自己拍的' : '单选'}${mock ? '' : ['', '，基础', '，中等', '，难'][q.lv] && !q.mine ? ['', '，基础', '，中等', '，难'][q.lv] : ''}`;
    Q.innerHTML = `<p class="kind">${kind}</p>${slot(q.q, 'stem')}${judge ? `<div class="tf">${['对', '错'].map((t, k) => `<button class="op" type="button" data-k="${k}"><b class="lt">${t}<canvas class="mk" aria-hidden="true"></canvas></b></button>`).join('')}</div>` : open ? (q.o || []).map((o, k) => slot(`${AB[k]}. ${o}`)).join('') : `<div class="ops">${perm.map((o, k) => `<button class="op" type="button" data-k="${k}"><b class="lt">${AB[k]}<canvas class="mk" aria-hidden="true"></canvas></b>${slot(q.o[o], '', 'span')}</button>`).join('')}</div>`}`;
    type(Q); const ops = $$('.op', Q); lock();

    const verdict = (live) => {                                                                                                  // 判完以后的样子
      const [p, ok] = S.a[id], MS = judge ? 40 : 28; view.classList.add('judged'); if (!open) { const r = at(q.a), k = p === -1 ? -1 : at(p); ops.forEach((b, i) => { b.setAttribute('aria-disabled', 'true'); if (i === r) { b.classList.add('yes'); b.insertAdjacentHTML('beforeend', '<span class="vh">，正确答案</span>'); } if (i === k && !ok) b.insertAdjacentHTML('beforeend', '<span class="vh">，你选的，错了</span>'); }); if (k >= 0 && !ok && ops[k]) mark($('.mk', ops[k]), 'no', live, MS); if (ops[r]) { const cv = $('.mk', ops[r]); if (live && !ok && k >= 0 && !still()) { setTimeout(() => { if (my === serial) mark(cv, 'ok', 1, MS); }, 420); } else mark(cv, 'ok', live, MS); } }
      X.innerHTML = map && live !== 'open' ? `<p><button class="txt" type="button" data-why>看解释</button></p>` : explain(q, p, ok, perm) + tail(q, id, ok); type(X); Ink.icons(X); wire(X, q, S, id); const wb = $('[data-why]', X); if (wb) wb.onclick = () => { X.innerHTML = explain(q, p, ok, perm) + tail(q, id, ok); type(X); wire(X, q, S, id); reveal(X); };
      const last = !map && !S.ids.some(i => !S.a[i]); F.innerHTML = `${S.i && !map ? '<button class="txt" type="button" data-prev>上一题</button>' : '<span></span>'}<button class="stamp" type="button" data-next>${last ? '看结果' : '下一题'}</button>`; foot(); if (live) { if (!map) requestAnimationFrame(() => { if (my === serial) art($('canvas', P), prog); }); reveal(X); }
    };
    const foot = () => { const a = $('[data-prev]', F), b = $('[data-next]', F), d = $('[data-no]', F), e = $('[data-card]', F); if (a) a.onclick = () => move(-1); if (b) b.onclick = () => move(1); if (d) d.onclick = () => answer(-1); if (e) e.onclick = () => card(S, mode); };
    const answer = pick => {
      if (locked() || my !== serial) return; const was = S.a[id];
      if (mock) { S.a[id] = [pick, pick === q.a ? 1 : 0]; keep(S, mode); ops.forEach((b, i) => { const on = i === at(pick); b.setAttribute('aria-pressed', on); const cv = $('.mk', b); if (on && !(was && was[0] === pick)) mark(cv, 'ring', 1); else if (!on) { arts = arts.filter(x => x[0] !== cv); Ink.fit(cv, 58, 58); } }); art($('canvas', P), prog); return; }
      if (was) return; const ok = open ? pick === 1 : pick !== -1 && pick === q.a; S.a[id] = [pick, ok ? 1 : 0]; keep(S, mode); if (!(map && pick === -1)) L.log(id, pick, ok); lock(180); verdict(1);
    };
    const move = d => {
      if (locked() || my !== serial) return; if (map) { if (d > 0 && S.a[id]) { lock(); mapNext(S); } return; }
      let j = S.i + d; if (d < 0 && j < 0) return; if (mock) { if (j >= N) return card(S, mode); S.i = j; keep(S, mode); return ask(S, mode, d); }
      if (d > 0) { const rest = S.ids.findIndex(i => !S.a[i]); if (rest < 0 && S.i === N - 1) return finish(S); if (rest < 0 && S.a[id] && !S.ids.slice(S.i + 1).some(i => !S.a[i])) return finish(S); if (j >= N) { if (rest === S.i) return App.toast('只剩这一道了'); j = rest; App.toast('回到刚才跳过的'); } }
      S.i = j; keep(S, mode); ask(S, mode, d);
    };
    ops.forEach(b => b.onclick = () => answer(judge ? +b.dataset.k === 0 : perm[+b.dataset.k]));
    if (S.a[id] && !mock) verdict(0);
    else if (mock) { if (S.a[id]) { const k = at(S.a[id][0]); if (ops[k]) { ops[k].setAttribute('aria-pressed', 'true'); mark($('.mk', ops[k]), 'ring'); } } F.innerHTML = `${S.i ? '<button class="txt" type="button" data-prev>上一题</button>' : '<span></span>'}<button class="txt" type="button" data-card>答题卡</button><button class="box-b" type="button" data-next>${S.i < N - 1 ? '下一题' : '去交卷'}</button>`; foot(); }
    else if (open) { F.innerHTML = '<span></span><button class="stamp" type="button">看答案</button>'; $('button', F).onclick = () => { if (locked()) return; lock(); const e = document.createElement('div'); e.innerHTML = `<h3>答案</h3>${slot(q.a || '没有记答案')}${q.why ? slot(q.why) : ''}`; X.replaceChildren(e); type(X); reveal(X); F.innerHTML = '<button class="box-b" type="button">我做错了</button><button class="box-b" type="button">我做对了</button>'; $$('button', F).forEach((b, i) => b.onclick = () => answer(i)); }; }
    else { F.innerHTML = `<button class="txt" type="button" data-no>${map ? '没学过' : '不会，看答案'}</button>${map ? '' : '<button class="txt" type="button" data-next>先跳过</button>'}`; foot(); }

    function swipe() {
      const D = $('.do', view); let x0 = null, y0 = 0, dx = 0, hot = 0; const end = () => { if (x0 == null) return; x0 = null; D.style.transition = 'transform .16s'; D.style.transform = ''; if (hot && Math.abs(dx) > 56) { D.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true }); setTimeout(() => move(dx < 0 ? 1 : -1), 0); } hot = 0; };
      D.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || !e.isPrimary || e.target.closest('.wide')) return; x0 = e.clientX; y0 = e.clientY; dx = 0; hot = 0; });
      D.addEventListener('pointermove', e => { if (x0 == null) return; dx = e.clientX - x0; const dy = Math.abs(e.clientY - y0); if (!hot) { if (dy > 14 && dy > Math.abs(dx)) { x0 = null; return; } if (Math.abs(dx) > 16 && Math.abs(dx) > dy * 1.6) { hot = 1; D.style.transition = 'none'; } } if (hot) D.style.transform = `translateX(${dx * .4}px)`; });
      D.addEventListener('pointerup', end); D.addEventListener('pointercancel', () => { dx = 0; end(); });
    }
    swipe();
    keyFn = e => {
      const k = e.key, a = document.activeElement, free = !a || a === document.body || a.closest('.op,.scr>.v>.do>.q') || a.matches('[data-next]') || a.tagName === 'MAIN';
      if (/^[1-8]$/.test(k) && ops[k - 1]) { e.preventDefault(); if (!e.repeat) ops[k - 1].click(); } else if (k === 'ArrowRight' && !(a && a.closest('.wide'))) move(1); else if (k === 'ArrowLeft' && !(a && a.closest('.wide'))) move(-1);
      else if (k === 'Enter' && free && !e.repeat) { if (S.a[id]) { e.preventDefault(); move(1); } else if (a && a.matches('[data-next]')) return; else if (open) { e.preventDefault(); const b = $('button', F); b && b.click(); } }
    };
    ahead(S.ids.slice(S.i + 1).concat(S.ids)); if (!S.a[id] || mock) early(mock ? [bank[S.ids[S.i + 1]]] : [q, bank[S.ids[S.i + 1]]]);
  }
  function keep(S, mode) { if (mode === 'mock') { const m = mocks(); m.run = S; put('hx-mock', m); } else save(S); }
  function reveal(X) { const r = X.getBoundingClientRect(), H = innerHeight - 58; if (innerWidth >= 1000) return; const want = Math.min(H * .5, H - Math.min(r.height, H * .5) - 70); if (r.top > want) scrollBy({ top: r.top - want, behavior: still() ? 'auto' : 'smooth' }); }

  /* 解释：先说你选的错在哪，再说对的理由 */
  function explain(q, p, ok, perm) {
    if (q.type === 'open') return `<h3>答案</h3>${slot(q.a || '没有记答案')}${q.why ? slot(q.why) : ''}<p class="note">${ok ? '记成做对了。' : '记成做错了，会进错题本。'}</p>`;
    const trap = q.type === 'judge' ? (typeof q.trap === 'string' ? q.trap : '') : Array.isArray(q.trap) && p >= 0 ? q.trap[p] : '', yes = pickName(q, q.a, perm), me = pickName(q, p, perm), k = owe(q.id), s = L.q(q.id), note = !s || s.n < 2 && ok ? '' : k ? `在错题本里，再连对 ${k} 次离开。` : s.a.length > 2 && s.a[2] === false && ok ? '连对两次，离开错题本。' : '';
    const rest = q.type === 'choice' && Array.isArray(q.trap) ? q.o.filter((_, i) => i !== q.a && i !== p && q.trap[i]).length : 0, others = q.type === 'choice' && Array.isArray(q.trap) ? (perm || q.o.map((_, i) => i)).map((o, i) => o !== q.a && o !== p && q.trap[o] ? `<div class="oth"><b>${AB[i]}</b>${slot(q.trap[o])}</div>` : '').join('') : '';
    return `${!ok && p !== -1 && trap ? `<h3 class="red">${q.type === 'judge' ? `判“${me}”` : `你选的 ${me} `}错在哪</h3>${slot(trap)}` : ''}<h3>${ok ? '为什么' : q.type === 'judge' ? `这句话是${yes}的` : `为什么选 ${yes}`}</h3>${slot(q.why)}${others ? `<details><summary>${p === -1 || ok ? '另外' : '剩下'}${['', '一', '两', '三', '四', '五', '六', '七'][rest]}项错在哪</summary>${others}</details>` : ''}${note ? `<p class="note">${note}</p>` : ''}`;
  }
  /* 站 → 解题机里的模板，写成“模板 站 站|…”。照 solve-a.js、solve-b.js 各模板 n 里打头的两站列的；App.stepOf(站) 给模板 id，没有就是空串 */
  const STEP = Object.create(null); 'gas-law law-ideal-gas|gas-mass form-gas-density|gas-partial law-dalton cor-partial-volume|gas-water meth-gas-over-water def-vapor-pressure|conc-basic def-conc|conc-convert form-conc-convert def-molality|dilute form-dilution|bp-up form-bp-fp-shift prop-bp-fp-shift|molar-mass meth-molar-mass-colligative|osmotic law-vant-hoff-osmotic def-osmotic-pressure|vapor-low law-raoult cor-vapor-lowering|vant-i emp-colligative-electrolyte|sol-micelle mod-micelle emp-schulze-hardy|first-law law-first def-heat-work|extent def-extent prop-extent-indep|dh-du form-dh-du thm-qp|dh-form form-rxn-enthalpy-from-formation def-formation-enthalpy|dh-comb form-rxn-enthalpy-from-combustion def-combustion-enthalpy|dh-bond form-enthalpy-from-bond-energy def-bond-parameters|hess thm-hess thm-multi-eq|ds-rxn form-rxn-entropy prop-entropy-trends|dg-all form-rxn-gibbs meth-temp-approx|dg-t form-dg|k-dg thm-k-gibbs|q-dir thm-q-criterion def-reaction-quotient|eq-comp meth-equilibrium-calc|k-from def-k-standard|vant-hoff thm-vant-hoff prop-shift-temp|rate-order meth-initial-rates def-order|first-order form-first-order-half-life|arrhenius form-arrhenius-two-temp emp-arrhenius|temp-coef emp-vant-hoff-rule|catalyst prop-catalyst|rate-change emp-mass-action prop-rate-conc|rydberg law-hydrogen-spectrum thm-rydberg|photon bor-photon|bohr form-bohr-levels mod-bohr|de-broglie bor-wave-particle|e-config meth-electron-configuration thm-periodic-structure|slater emp-slater mod-shielding|vsepr meth-vsepr mod-vsepr|radius-ratio thm-radius-ratio|born-haber thm-born-haber def-lattice-energy|cell-density form-packing-efficiency|dipole def-dipole-moment thm-polarity-geometry|dev def-deviation def-standard-deviation|ci thm-confidence-interval thm-mean-sd|q-test meth-q-test|grubbs meth-grubbs-test|four-d meth-4d|t-mu meth-t-test|sig-round meth-rounding prop-sigfig-addition|direct-w form-titration-stoich meth-titration-calc|titer def-titer form-titer-conc|factor form-result-conversion|error-prop prop-propagation-random prop-propagation-systematic|sampling emp-sampling-mass|min-sample form-min-sample meth-reduce-error|ph-strong form-ph-strong-acid def-ph|ph-weak-acid form-ph-weak-acid form-ph-weak-acid-approx|ph-poly form-ph-polyprotic prop-stepwise-ka|ph-ampho form-ph-amphoteric|ph-buffer form-ph-buffer def-buffer|buffer-prep meth-buffer-prep|buffer-cap form-buffer-capacity def-buffer-capacity|common-ion prop-common-ion-acid def-dissociation-degree|delta form-distribution-fraction form-distribution-polyprotic|ka-kb thm-conjugate-pair def-ka|dilution-law form-dilution-law|ph-mix form-ph-mixed-acid meth-proton-balance|titr-key form-titration-weak-acid form-titration-strong-acid|titr-err form-endpoint-error-acid prop-titration-criterion|titr-poly thm-stepwise-acid-titration|mix-alkali meth-mixed-alkali|kjeldahl meth-ammonium-nitrogen|indicator prop-indicator-ph-range emp-eye-ratio|ksp-s form-ksp-solubility def-ksp|ksp-common prop-common-ion|ksp-mix thm-ksp-rule meth-precipitation-calc|ksp-frac meth-fractional-precipitation|ksp-oh form-hydroxide-ph def-complete-precipitation|sulfide-ph form-sulfide-acidity|ksp-convert thm-precipitate-conversion|acid-dissolve thm-acid-dissolution cor-dissolution-ways|ksp-acid-s form-acid-effect-solubility|mohr meth-mohr def-argentometry|volhard meth-volhard|fajans meth-fajans|ag-curve form-precip-titration-curve def-titration-jump|gravimetry form-gravimetric-factor def-gravimetry|oxid def-oxidation-number|balance meth-balance-half-reaction meth-balance-oxidation-number|nernst form-nernst-298 prop-potential-conc thm-nernst prop-potential-acidity|e-ppt prop-potential-precipitate meth-ksp-from-cell|e-cplx prop-potential-complex prop-complex-redox|cell def-emf def-galvanic-cell|redox-dir thm-redox-direction prop-acidity-direction|redox-k form-redox-k thm-nernst-cell|latimer meth-latimer|disp thm-disproportionation|cond-e def-conditional-potential|redox-sp form-equivalence-potential prop-redox-jump|redox-curve meth-redox-titration-curve|kmno4 meth-permanganate|iodometry meth-iodometry|k2cr2o7 meth-dichromate|redox-titr meth-redox-titration-calc|cplx-free meth-complex-equilibrium-calc def-stability-constant|cplx-dissolve prop-complex-effect-solubility|cplx-ppt prop-complex-precipitation|cplx-dist form-complex-distribution|alpha-y form-alpha-y-h|alpha-m form-alpha-m def-side-reaction|cond-k def-conditional-stability|min-ph meth-min-ph|edta-curve form-edta-titration-curve|edta-err thm-edta-criterion prop-metal-indicator|edta-select meth-selective-titration|edta-std def-edta|hardness meth-water-hardness|magnetic bor-magnetic-moment meth-magnetic-judge|cfse form-cfse thm-high-low-spin|beer thm-lambert-beer def-absorbance|photo-err form-photometric-error|calib meth-calibration-curve|two-comp meth-multicomponent|diff-photo meth-differential|ph-electrode meth-ph-measurement form-glass-electrode|std-add form-standard-addition|ise-direct meth-direct-potentiometry|pot-titr meth-potentiometric-titration|nikolsky emp-nikolsky|aas-add meth-aas-quant prop-aas-principle|aas-sens def-aas-sensitivity|plates form-plate-number def-retention|resolution form-resolution|chrom-norm meth-chrom-quantitation emp-peak-area-response|van-deemter form-optimal-velocity mod-van-deemter|extract form-extraction-percent def-distribution-ratio|extract-n form-multiple-extraction|dist-ph form-distribution-ratio-acid|sep-factor def-extraction-separation-factor|chelate prop-chelate-extraction|ion-ex def-ion-exchange-resin meth-ion-exchange-apps|rf form-rf-k def-planar-chromatography|recovery def-recovery def-separation-factor|t-two meth-f-test|standardize def-standard-solution|back-titr def-titration-modes|edta-back prop-edta-complex'.split('|').forEach(x => { const [t, ...ns] = x.split(' '); ns.forEach(n => { STEP[n] = t; }); });
  App.stepOf = id => STEP[id] || ''; const STEPS = n => n > 0 && n < 10 || n === 12;                                              // 第 10、11 章没有计算模板
  const more = (st, cls) => { const t = App.stepOf(st), x = !t && ((G.x || {})[st] || [])[0]; return t ? `<a class="${cls}" href="#solve-${t}">看这类题怎么写步骤</a>` : x ? `<a class="${cls}" href="#lab-x-${x}">到台上做一遍</a>` : ''; };
  const tail = (q, id, ok) => `<p class="chips">${App.chips(q.n)}</p><p class="row">${q.n[0] ? `<a class="box-b" href="#why-${q.n[0]}">追问</a>` : ''}<button class="box-b" type="button" data-ask>问一句</button>${ok || !q.n[0] ? '' : more(q.n[0], 'txt')}</p>`;
  function wire(el, q, S, id) {
    $$('details', el).forEach(d => d.addEventListener('toggle', () => { if (d.open) fit(d); })); const b = $('[data-ask]', el); if (!b) return;
    b.onclick = () => {
      const perm = S && S.p[id], a = S && S.a[id] ? S.a[id][0] : (L.q(id) || {}).pick, me = pickName(q, a, perm), yes = q.type === 'open' ? q.a : pickName(q, q.a, perm), order = perm || (q.o || []).map((_, i) => i), text = `题目：${q.q}\n${q.type === 'judge' ? '（判断对错）' : order.map((o, i) => `${AB[i]}. ${q.o[o]}`).join('\n')}\n答案：${yes}。${me ? `我选的：${me}。` : '我没答上来。'}`;
      const wrong = me && me !== yes, pre = [wrong ? `为什么不能选 ${me}` : '这题考的是哪一点', '把正确的理由一步一步推一遍', '换几个数，再出一道同样的'];
      const s = App.sheet({ title: '问一句', body: `<div class="asks">${pre.map(t => `<button class="li" type="button" data-t="${esc(t)}"><b>${esc(t)}</b><canvas data-icon="next"></canvas></button>`).join('')}</div><form class="askf"><input class="field" aria-label="自己写" placeholder="或者自己写一句" enterkeyhint="send"><button class="stamp" type="submit">问</button></form><p class="dim">题干、选项和你选的会一起带过去。</p>` });
      s.el.closest('.veil').classList.add('drill'); const f = $('.field', s.body), kp = App.keep(f, 'drill-ask'), go = t => { kp.clear(); App.ask({ text: `${text}\n\n${t}`, about: q.n[0] || '', send: true }); };
      $$('[data-t]', s.body).forEach(x => x.onclick = () => go(x.dataset.t)); $('form', s.body).onsubmit = e => { e.preventDefault(); const t = f.value.trim(); t ? go(t) : f.focus(); };
    };
  }

  /* 答题卡 */
  function card(S, mode) {
    const mock = mode === 'mock', left = S.ids.length - answered(S), sh = App.sheet({ title: mock ? '答题卡' : S.title, body: `<div class="cards">${S.ids.map((id, i) => { const a = S.a[id], st = a ? mock ? 'an' : a[1] ? 'ok' : 'no' : ''; return `<button type="button" data-i="${i}" class="${st}"${i === S.i ? ' aria-current="true"' : ''} aria-label="第 ${i + 1} 题，${a ? mock ? '答了' : a[1] ? '对' : '错' : '没答'}">${i + 1}</button>`; }).join('')}</div><p class="dim">${left ? `还有 ${left} 道没答。` : '都答完了。'}${mock ? '交了以后一次判完，没答的算错，不进错题本。' : ''}</p><p class="row">${mock ? `<button class="stamp" type="button" data-hand>交卷</button><button class="txt" type="button" data-void>这份不做了</button>` : answered(S) ? '<button class="box-b" type="button" data-end>到这里结算</button>' : ''}</p>` });
    sh.el.closest('.veil').classList.add('drill'); $$('[data-i]', sh.body).forEach(b => b.onclick = () => { S.i = +b.dataset.i; keep(S, mode); sh.close(); ask(S, mode); });
    const h = $('[data-hand]', sh.body), v = $('[data-void]', sh.body), e = $('[data-end]', sh.body);
    if (h) h.onclick = () => { if (left && !h.dataset.y) { h.dataset.y = 1; h.textContent = `还有 ${left} 道空着，交`; return; } sh.close(); hand(S); };
    if (v) v.onclick = () => { if (!v.dataset.y) { v.dataset.y = 1; v.textContent = '再点一次就作废'; return; } sh.close(); const m = mocks(); delete m.run; put('hx-mock', m); mockHub(); };
    if (e) e.onclick = () => { sh.close(); S.ids = S.ids.filter(i => S.a[i]); finish(S); };
  }

  /* ---------- 结算 ---------- */
  function finish(S) { if (!S.done) { S.done = 1; S.m1 = levels(); } S.i = 0; save(S); result(S, 1); }
  function roots(bad) {                                                                                                          // 错题落在哪几站，再顺着依赖找到断点
    const m = new Map(); bad.forEach(id => { const n = (L.index[id] || {}).n; if (!n || !n[0] || !G.nodes[n[0]]) return; const r = L.root(n[0]), x = m.get(r) || { id: r, q: [], from: new Set() }; x.q.push(id); x.from.add(n[0]); m.set(r, x); }); return [...m.values()].sort((a, b) => b.q.length - a.q.length || App.ord(a.id) - App.ord(b.id));
  }
  const breakHtml = (rs, total) => { if (!rs.length) return ''; const r = rs[0], via = [...r.from].filter(x => x !== r.id); return `<section class="brk"><h2>断点在“${T(r.id)}”</h2><p>${via.length ? `${total === 1 ? '错的这道' : r.q.length === total ? `错的 ${total} 道都` : `错的 ${total} 道里有 ${r.q.length} 道`}落在“${via.slice(0, 2).map(T).join('”“')}”，顺着往前查，是这一站没站稳。` : `${total === 1 ? '错的这道' : r.q.length === total ? `错的 ${total} 道都` : `错的 ${total} 道里有 ${r.q.length} 道`}就在这一站，它前面的几站没查出问题。`}</p><p data-by hidden></p><p class="row"><a class="stamp" href="#${r.id}">先读这一站</a><a class="txt" href="#why-${r.id}">一路追问</a>${more(r.id, 'txt')}</p>${rs.length > 1 ? `<p class="dim">还有</p><p class="chips">${App.chips(rs.slice(1, 5).map(x => x.id))}</p>` : ''}</section>`; };
  async function byLine(rs) { const el = $('[data-by]', view), my = serial; if (!el || !rs[0]) return; try { const w = await App.data('why'); if (my !== serial) return; const to = [...rs[0].from].find(x => x !== rs[0].id && w[x] && w[x].by && w[x].by[rs[0].id]); if (to) { el.textContent = `它在“${App.plain(G.nodes[to].t)}”里的用处：${w[to].by[rs[0].id]}`; el.hidden = false; } } catch (e) { } }
  /* 一列题：先出站名，题干取到了再补上 */
  function rows(el, ids, S, note) {
    el.innerHTML = ids.map(id => { const n = (L.index[id] || {}).n || []; return `<button class="qr" type="button" data-q="${esc(id)}"><span class="t">${n[0] ? T(n[0]) : '自己拍的题'}</span><small>${note ? note(id) : n[0] ? T(n[0]) : ''}</small></button>`; }).join('');
    const my = serial; (async () => { for (const id of ids) { let q; try { q = await get(id); } catch (e) { continue; } if (my !== serial) return; const b = $(`[data-q="${CSS.escape(id)}"] .t`, el); if (b && q) b.innerHTML = plain(q.q); } })();
    el.onclick = e => { const b = e.target.closest('[data-q]'); if (b) detail(b.dataset.q, S); };
  }
  async function detail(id, S) {
    const sh = App.sheet({ title: '这道题', body: '<p class="dim">正在取题……</p>' }); sh.el.closest('.veil').classList.add('drill'); let q; try { q = await get(id); } catch (e) { sh.body.innerHTML = '<p>没有取下来，可能是网断了。关上再点一次。</p>'; return; } if (!q) { sh.body.innerHTML = '<p>这道题找不到了。</p>'; return; }
    const a = S && S.a[id] ? S.a[id][0] : S ? -1 : (L.q(id) || { pick: -1 }).pick, perm = S && S.p[id] || (q.o || []).map((_, i) => i), ok = q.type === 'open' ? !!(S && S.a[id] ? S.a[id][1] : (L.q(id) || {}).good) : a === q.a;
    sh.body.innerHTML = `${slot(q.q, 'stem')}${q.type === 'judge' ? `<p>${a === -1 || a == null ? '没答' : `你判的是${a ? '对' : '错'}`}，这句话是${q.a ? '对' : '错'}的。</p>` : q.type === 'choice' ? `<ol class="dl">${perm.map((o, i) => `<li><b>${AB[i]}</b>${slot(q.o[o], '', 'span')}${o === q.a ? '<canvas data-mk="ok"></canvas>' : o === a ? '<canvas data-mk="no"></canvas>' : '<i></i>'}</li>`).join('')}</ol>` : ''}${explain(q, a == null ? -1 : a, ok, perm)}${tail(q, id, ok)}`;
    $$('[data-mk]', sh.body).forEach(cv => mark(cv, cv.dataset.mk, 0, 34)); type(sh.body); wire(sh.body, q, S || { a: {}, p: {} }, id);
  }
  function result(S, live) {
    serial++; const ids = S.ids.filter(i => S.a[i]), bad = ids.filter(i => !S.a[i][1]), R = ids.length - bad.length, by = {}; ids.forEach(i => { const c = chOf(i); if (c >= 0) by[c] = (by[c] || 0) + 1; });
    const cs = Object.keys(by).map(Number).sort((a, b) => by[b] - by[a]), n = cs[0], m0 = S.m0 || levels(), m1 = S.m1 || levels(), rs = roots(bad), nx = bad.length ? null : L.next(), up = n == null ? 0 : m1[n] - m0[n];
    page(`<div class="in res"><section class="rtop">${n == null ? '' : `<div class="big"><canvas></canvas><canvas></canvas><p class="lab"><b>${esc(CH[n].short)}</b><span class="fx">${App.f(CH[n].f)}</span></p></div><canvas class="lead" aria-hidden="true"></canvas>`}<p class="sc" aria-label="${ids.length} 道对了 ${R} 道"><b>${R}</b><span>/ ${ids.length}</span><canvas aria-hidden="true"></canvas></p></section>
      <div class="rest"><p class="say">${n == null ? '' : L.chap(n).fresh ? `记在${esc(CH[n].short)}这一章上。` : `${esc(CH[n].short)}现在是${App.gradeTag(L.chap(n))}${up < -.002 ? '，错的几站往回算了，液面降了一点' : up > .002 ? R ? '，液面涨了' : '，开始有记录了，液面起了一点' : '，液面没怎么动'}。`}${bad.length ? '' : '这一组全对。'}</p>${cs.length > 1 ? `<div class="oths">${cs.slice(1, 7).map(c => `<a href="#quiz-c${c}"><canvas data-n="${c}"></canvas>${esc(CH[c].short)}</a>`).join('')}</div>` : ''}
      ${breakHtml(rs, bad.length)}${nx ? `<section class="brk"><h2>接下来：${esc(nx.title)}</h2><p>${esc(nx.why)}</p><p class="row"><a class="stamp" href="#${nx.hash}">去看看</a></p></section>` : ''}
      ${bad.length ? `<h2 class="hd">错的 ${bad.length} 道</h2><div class="qrs"></div>` : ''}<p class="row end">${bad.length ? `<button class="box-b" type="button" data-re>错的再做一遍</button>` : ''}${S.key === 're' ? '' : '<button class="box-b" type="button" data-again>再来一组</button>'}<a class="txt" href="#quiz">回题库</a></p></div></div>`);
    barEl({ back: 1, title: S.title }); if (n != null) {
      const a = level(m0[n]), b = level(m1[n]), B = bigBottle($('.big', view), n, live ? a : b), cv = $('.lead', view), W = 96, kai = getComputedStyle(document.documentElement).getPropertyValue('--kai');
      art(cv, () => { const g = Ink.fit(cv, W, B.H), y0 = B.y(a), y1 = B.y(b), same = Math.abs(y0 - y1) < 3; let t1 = y1, t0 = y0; if (Math.abs(t0 - t1) < 22) { const mid = (t0 + t1) / 2, s = y1 <= y0 ? -1 : 1; t1 = mid + s * 12; t0 = mid - s * 12; } const hi = B.H - 12; if (Math.max(t0, t1) > hi) { const d = Math.max(t0, t1) - hi; t0 -= d; t1 -= d; } g.font = `400 15px ${kai}`; g.textBaseline = 'middle'; Ink.line(g, W, B.H, g => { Ink.lead(g, 34, t1, 6, y1); if (!same) Ink.lead(g, 34, t0, 6, y0); }); g.fillStyle = Ink.css(Ink.C.ink); g.fillText(same ? '液面' : '现在', 38, t1); g.fillStyle = Ink.css(Ink.C.ink2); if (!same) g.fillText('做之前', 38, t0); });
      if (live) setTimeout(() => { if ($('.big', view)) run(Math.abs(b - a) > .002 ? 900 + 1200 * Math.min(.5, Math.abs(b - a)) : 0, k => B.set(a + (b - a) * (1 - Math.pow(1 - k, 3)))); }, 260);
    }
    under($('.sc canvas', view), live); $$('.oths canvas', view).forEach(cv => art(cv, () => mini(cv, +cv.dataset.n, level(m1[+cv.dataset.n]), 28, 40)));
    if (bad.length) rows($('.qrs', view), bad, S, id => `${T(L.index[id].n[0]) || '自己拍的题'}${S.a[id][0] === -1 ? '，说了不会' : ''}`); byLine(rs);
    const r = $('[data-re]', view); if (r) r.onclick = () => { save(make('re', '错的再做一遍', shuffle(bad))); App.go('quiz-re'); }; const ag = $('[data-again]', view); if (ag) ag.onclick = () => { drop(S.key); App.go('quiz-' + S.key); };
    scrollTo(0, 0);
  }
  function under(cv, live) { const W = 118, H = 20, d = (cv, k) => { const g = Ink.fit(cv, W, H), f = g => { g.fillStyle = Ink.css(Ink.C.red); [[path().M(4, 7).C(40, 3, 80, 4, 114, 5), 0], [path().M(12, 15).C(44, 11, 80, 12, 104, 13), .5]].forEach(([p, s]) => { const t = Math.min(1, (k - s) * 2); if (t > 0) Ink.pen(g, p.p.slice(0, Math.max(2, Math.ceil(p.p.length * t))), { w: 3, press: [1, 1.2, .8], tip: [2, 6], seed: 4 + s * 4 }); }); }; k < 1 ? f(g) : Ink.line(g, W, H, f); }; arts.push([cv, c => d(c, 1)]); live ? run(520, k => d(cv, k)) : d(cv, 1); }

  /* ---------- 错题本、自己拍的题 ---------- */
  function wrongPage(at) {                                                                                                         // #quiz-wrong 是全部，#quiz-wrong-c7 停在第 7 章
    const ids = wrongs(); if (!ids.length) { blank('错题本是空的', '答错的题会记在这里，连着答对两次才离开。'); barEl({ back: 1, title: '错题本' }); return; }
    const by = {}; ids.forEach(i => { const c = chOf(i); (by[c] = by[c] || []).push(i); }); const cs = Object.keys(by).map(Number).sort((a, b) => by[b].length - by[a].length), go = () => pick > -1 && cs.length > 1 ? `wrong-go-c${pick}` : 'wrong-go', on = () => { const r = load(go()); return r && !r.done && answered(r); }, word = () => on() ? `接着做第 ${on() + 1} 道` : `做 ${Math.min(15, (pick === -9 ? ids : by[pick]).length)} 道`; let pick = by[at] ? at : -9, k = 20;
    page(`<div class="in"><section class="wtop"><h2>${ids.length} 道还没改过来</h2><p>最近两次里错过的题都在这儿。连着答对两次才离开，中间再错，重新数。</p><p class="row"><button class="stamp" type="button" data-go>${word()}</button></p></section><div class="rest">${cs.length > 1 ? `<div class="strip" role="tablist"><button type="button" role="tab" data-c="-9" aria-selected="${pick === -9}">全部</button>${cs.map(c => `<button type="button" role="tab" data-c="${c}" aria-selected="${pick === c}">${c < 0 ? '自己拍的' : esc(CH[c].short)} ${by[c].length}</button>`).join('')}</div>` : ''}<div class="qrs"></div><p class="row"><button class="box-b" type="button" data-more>再看 20 道</button></p></div></div>`);
    barEl({ back: 1, title: '错题本' }); const list = () => { const a = pick === -9 ? ids : by[pick]; rows($('.qrs', view), a.slice(0, k), null, id => `${T(L.index[id].n[0]) || '自己拍的题'}，再连对 ${owe(id)} 次，${when(L.q(id).last)}做的`); $('[data-more]', view).hidden = a.length <= k; }; list();
    $$('[data-c]', view).forEach(b => b.onclick = () => { pick = +b.dataset.c; k = 20; $$('[data-c]', view).forEach(x => x.setAttribute('aria-selected', x === b)); $('[data-go]', view).textContent = word(); list(); }); $('[data-more]', view).onclick = () => { k += 20; list(); }; $('[data-go]', view).onclick = () => { if (!on()) drop(go()); App.go('quiz-' + go()); };
    const tb = $('.strip [aria-selected="true"]', view); if (tb && pick !== -9) tb.parentNode.scrollLeft = tb.offsetLeft - 40;
  }
  function minePage() {
    const ms = App.mine.list(); if (!ms.length) { blank('还没有自己拍的题', '把小测卷或作业上的题拍下来，收进这里，和题库的题一样记分、一样复习。', '', '<a class="stamp" href="#ask-photo">去拍一道</a>'); barEl({ back: 1, title: '自己拍的题' }); return; }
    page(`<div class="in"><section class="wtop"><h2>收了 ${ms.length} 道</h2><p>对错记进学习记录，错的进错题本，隔几天会回来。</p><p class="row"><button class="stamp" type="button" data-go>做一遍</button><a class="box-b" href="#ask-photo">再拍一道</a></p></section><div class="rest">${ms.map(m => { const s = L.q(m.id), n = (m.n || []).filter(x => G.nodes[x]); return `<div class="mr"><a class="qr" href="#quiz-mine-${esc(m.id)}"><span class="t">${plain(m.q) || '（没有题干）'}</span><small>${[n[0] && T(n[0]), s ? `做过 ${s.n} 次，上次${s.good ? '对' : '错'}` : '还没做', m.t ? when(m.t) + '收的' : ''].filter(Boolean).join('，')}</small></a>${App.ib('trash', '删掉这道', `data-del="${esc(m.id)}"`)}</div>`; }).join('')}</div></div>`);
    barEl({ back: 1, title: '自己拍的题' }); $('[data-go]', view).onclick = () => { const r = load('mine-go'); if (r && (r.done || !answered(r) || r.ids.length !== Math.min(20, ms.length))) drop('mine-go'); App.go('quiz-mine-go'); };
    $$('[data-del]', view).forEach(b => b.onclick = () => { const m = App.mine.get(b.dataset.del); if (!m) return; App.mine.del(m.id); minePage(); App.toast('删掉了一道', '恢复', () => { App.mine.add(m); if (App.hash() === 'quiz-mine') minePage(); }); });
  }

  /* ---------- 模拟卷 ---------- */
  const clock = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function startClock(S) {
    if (S.left == null) return; let t = performance.now(), n = 0; const el = $('[data-left]', view), h = setInterval(() => { const u = performance.now(), d = Math.min(1.6, (u - t) / 1000); t = u; if (document.hidden) return; S.left -= d; el.textContent = clock(S.left); el.classList.toggle('red', S.left < 120); if (++n % 5 === 0) keep(S, 'mock'); if (S.left <= 0) { S.left = 0; App.closeAll(); App.toast('时间到，已经交卷'); hand(S); } }, 1000);
    const hide = () => { if (mocks().run) keep(S, 'mock'); }; addEventListener('pagehide', hide); stopFn = () => { clearInterval(h); removeEventListener('pagehide', hide); if (!document.hidden) S.left = Math.max(1, S.left - Math.min(1.6, (performance.now() - t) / 1000)); hide(); };
  }
  function deal(a, b, type, n) {                                                                                                 // 按各节题量分名额，两天内做过的往后放
    const secs = CH.slice(a, b + 1).flatMap(c => c.secs), old = mins() - 2 * DAY, pool = secs.map(s => shuffle(qids(s.id).filter(i => L.index[i].t === type)).sort((x, y) => (seen(x) && seen(x).last > old ? 1 : 0) - (seen(y) && seen(y).last > old ? 1 : 0))), tot = pool.reduce((s, p) => s + p.length, 0); n = Math.min(n, tot);
    const q = pool.map(p => p.length / tot * n), k = q.map(Math.floor); let left = n - k.reduce((x, y) => x + y, 0); q.map((v, i) => [v - k[i], i]).sort((x, y) => y[0] - x[0]).forEach(([, i]) => { if (left > 0 && k[i] < pool[i].length) { k[i]++; left--; } }); for (let i = 0; left > 0 && i < pool.length; i++) while (left > 0 && k[i] < pool[i].length) { k[i]++; left--; }
    return shuffle(pool.flatMap((p, i) => p.slice(0, k[i])));
  }
  const PRE = [[6, 6, 25, 10], [7, 7, 20, 10]], span = (a, b) => a === b ? `第 ${a} 章` : `第 ${a} 到 ${b} 章`;
  function mockHub() {
    serial++; const M = mocks(), o = Object.assign({ a: 6, b: 7, k: 1, min: 0 }, M.opt), SZ = [[10, 5], [20, 10], [25, 10], [40, 20]], TM = [0, 30, 45, 60], opts = v => CH.slice(1).map(c => `<option value="${c.n}"${c.n === v ? ' selected' : ''}>第 ${c.n} 章 ${esc(c.short)}</option>`).join('');
    page(`<div class="in mock"><section class="mtop"><canvas class="pap" aria-hidden="true"></canvas><h2>照小测的规格来一份</h2>${PRE.map(([a, , c, j], i) => `<button class="pre" type="button" data-p="${i}"><b>第 ${a} 章</b><span>单选 ${c} 道，判断 ${j} 道</span><canvas data-icon="next"></canvas></button>`).join('')}<p class="ps">点一份就开始。要限时，先在下面选好。</p></section>
      <div class="rest"><h2 class="hd">限时</h2><div class="seg" role="radiogroup" aria-label="限时">${TM.map(t => `<button type="button" role="radio" data-t="${t}" aria-checked="${t === o.min}">${t ? t + ' 分' : '不限'}</button>`).join('')}</div><p class="dim">离开这一屏就停表，回来接着走。</p>
      <h2 class="hd">自己选范围</h2><div class="rng"><select class="field" aria-label="从哪一章">${opts(o.a)}</select><span>到</span><select class="field" aria-label="到哪一章">${opts(o.b)}</select></div><div class="seg" role="radiogroup" aria-label="单选加判断">${SZ.map((z, i) => `<button type="button" role="radio" data-z="${i}" aria-checked="${i === o.k}">${z[0]} + ${z[1]}</button>`).join('')}</div><p class="dim">单选加判断的道数。</p><p class="row"><button class="stamp" type="button" data-go>出卷</button></p>
      ${M.last ? li('quiz-mock', '上一份的分析', `${esc(M.last.title)}，${M.last.ids.filter(i => M.last.a[i] && M.last.a[i][1]).length} / ${M.last.ids.length}`).replace('class="li"', 'class="li" data-last') : ''}${(M.hist || []).length > 1 ? `<h2 class="hd">做过的卷子</h2><ul class="hist">${M.hist.slice(0, 10).map(h => `<li><b>${esc(h[1])}</b><span>${when(h[0])}</span><i>${h[2]} / ${h[3]}</i></li>`).join('')}</ul>` : ''}</div></div>`);
    barEl({ back: 1, title: '模拟卷' }); paper($('.mtop', view), 21); const [sa, sb] = $$('select', view), store = () => { const m = mocks(); m.opt = o; put('hx-mock', m); };
    const seg = (k, key) => $$(`[data-${k}]`, view).forEach(b => b.onclick = () => { o[key] = +b.dataset[k]; $$(`[data-${k}]`, view).forEach(x => x.setAttribute('aria-checked', x === b)); store(); }); seg('t', 'min'); seg('z', 'k');
    sa.onchange = () => { o.a = +sa.value; if (o.b < o.a) sb.value = o.b = o.a; store(); }; sb.onchange = () => { o.b = +sb.value; if (o.b < o.a) sa.value = o.a = o.b; store(); };
    const go = (a, b, c, j) => { if (locked()) return; const ids = deal(a, b, 'c', c).concat(deal(a, b, 'j', j)), S = make('mock', `${span(a, b)}小测`, ids, { left: o.min ? o.min * 60 : null, a1: a, b1: b }); keep(S, 'mock'); ask(S, 'mock'); scrollTo(0, 0); };
    $$('[data-p]', view).forEach(b => b.onclick = () => go(...PRE[+b.dataset.p])); $('[data-go]', view).onclick = () => go(o.a, o.b, ...SZ[o.k]); const la = $('[data-last]', view); if (la) la.onclick = e => { e.preventDefault(); report(M.last); };
    lock(200);
  }
  function hand(S) {                                                                                                             // 交卷：先存成交过的，再记学习记录；记到一半断了，下次接着记
    if (S.handed) return; S.handed = 1; S.lg = 0; S.at = mins(); const m = mocks(); delete m.run; m.last = S; m.hist = [[S.at, S.title, S.ids.filter(i => S.a[i] && S.a[i][1]).length, S.ids.length]].concat(m.hist || []).slice(0, 12); put('hx-mock', m); settle(S); report(S, 1);
  }
  function settle(S) { if (S.lg == null || S.lg >= S.ids.length) return; for (; S.lg < S.ids.length; S.lg++) { const id = S.ids[S.lg], a = S.a[id]; if (a && L.index[id]) L.log(id, a[0], !!a[1], S.at); if (S.lg % 8 === 7) { const m = mocks(); m.last = Object.assign({}, S, { lg: S.lg + 1 }); put('hx-mock', m); } } S.m1 = levels(); const m = mocks(); m.last = S; put('hx-mock', m); }
  function report(S, live) {
    serial++; const R = i => S.a[i] && S.a[i][1] ? 1 : 0, ids = S.ids, ok = ids.filter(R).length, bad = ids.filter(i => S.a[i] && !R(i)), no = ids.filter(i => !S.a[i]), rs = roots(bad), secs = {}, st = {}, t = { c: [0, 0], j: [0, 0] };
    ids.forEach(i => { const q = L.index[i]; if (!q) return; (secs[q.sec] = secs[q.sec] || []).push(i); const x = st[q.n[0]] = st[q.n[0]] || [0, 0]; x[1]++; x[0] += R(i); const y = t[q.t] || t.c; y[1]++; y[0] += R(i); }); const sl = Object.keys(secs).sort((a, b) => G.sec[a].idx - G.sec[b].idx), chs = [...new Set(sl.map(s => G.sec[s].line))], low = Object.keys(st).filter(x => st[x][0] < st[x][1]).sort((a, b) => (st[b][1] - st[b][0]) - (st[a][1] - st[a][0]) || App.ord(a) - App.ord(b));
    page(`<div class="in rep"><section class="mtop score"><canvas class="pap" aria-hidden="true"></canvas><h2>${esc(S.title)}</h2><p>单选对 ${t.c[0]} / ${t.c[1]}，判断对 ${t.j[0]} / ${t.j[1]}${no.length ? `，空着 ${no.length} 道` : ''}。</p><p class="sc" aria-label="百分制 ${Math.round(ok / ids.length * 100)} 分"><b>${Math.round(ok / ids.length * 100)}</b><span>分</span><canvas aria-hidden="true"></canvas></p><p>${ids.length} 道对了 ${ok} 道，按每题一样重折成百分制。</p></section>
      <div class="rest">${breakHtml(rs, bad.length)}${chs.map(c => { const cs = sl.filter(s => G.sec[s].line === c), al = cs.flatMap(s => secs[s]); return `<h2 class="hd">${esc(CH[c].full)}<small>${al.filter(R).length} / ${al.length}</small></h2>${cs.map(s => `<div class="sr"><a href="#quiz-${s}">${esc(secName(s))}</a><canvas data-s="${s}" role="img" aria-label="${secs[s].length} 道对了 ${secs[s].filter(R).length} 道"></canvas></div>`).join('')}`; }).join('')}
      ${low.length ? `<h2 class="hd">丢分的站</h2>${low.slice(0, 12).map(x => G.nodes[x] ? `<a class="li" href="#${x}" data-peek="${x}"><b>${T(x)}</b><span>对 ${st[x][0]} / ${st[x][1]}</span><canvas data-icon="next"></canvas></a>` : '').join('')}` : '<p class="say">全对。</p>'}
      ${bad.length ? `<h2 class="hd">错的 ${bad.length} 道</h2><div class="qrs b"></div>` : ''}${no.length ? `<h2 class="hd">没答的 ${no.length} 道</h2><div class="qrs n"></div>` : ''}<p class="row end">${bad.length + no.length ? '<button class="box-b" type="button" data-re>错的再做一遍</button>' : ''}<button class="box-b" type="button" data-hub>再出一份</button></p></div></div>`);
    barEl({ back: 1, title: '卷子分析' }); under($('.sc canvas', view), live); paper($('.mtop', view), 22); $$('.sr canvas', view).forEach(cv => art(cv, () => boxes(cv, Math.min(220, cv.parentElement.clientWidth * .5), secs[cv.dataset.s].map(i => S.a[i] ? R(i) ? 1 : 2 : 0), { s: 15, gap: 5 })));
    if (bad.length) rows($('.qrs.b', view), bad, S); if (no.length) rows($('.qrs.n', view), no, S); byLine(rs); const re = $('[data-re]', view); if (re) re.onclick = () => { save(make('re', '错的再做一遍', shuffle(bad.concat(no)))); App.go('quiz-re'); }; $('[data-hub]', view).onclick = () => { mockHub(); scrollTo(0, 0); }; scrollTo(0, 0);
  }

  /* ---------- 摸底 ----------
     每章从一个承上启下的核心站问起：答对，它上游的站都算会，跳过；答错，挑它的一个上游站再问一层。
     全对的人不到十五题，就在重点章再问一个靠后的站。答案照常进学习记录，会了的站标成读过（可以撤掉）。 */
  const ENTRY = { 1: 'form-bp-fp-shift', 2: 'thm-k-gibbs', 3: 'thm-polarity-geometry', 4: 'form-titration-stoich', 5: 'form-ph-buffer', 6: 'meth-fractional-precipitation', 7: 'thm-nernst', 8: 'def-conditional-stability', 9: 'thm-lambert-beer', 10: 'prop-chromium-redox', 11: 'prop-h2s-group', 12: 'form-extraction-percent' };
  const HIGH = { 5: 'meth-mixed-alkali', 7: 'meth-iodometry', 6: 'meth-mohr', 2: 'prop-catalyst', 8: 'thm-edta-criterion', 3: 'thm-born-haber', 4: 'thm-confidence-interval', 9: 'form-resolution' };
  const above = (id, S = new Set()) => { (G.nodes[id] ? G.nodes[id].d || [] : []).forEach(x => { if (G.nodes[x] && !S.has(x)) { S.add(x); above(x, S); } }); return S; };
  const heavy = id => /core|main/.test(G.nodes[id].tier);
  function mapQ(S, st) { const a = L.of(st).filter(i => L.index[i].n[0] === st && !L.index[i].mine && !S.ids.includes(i)), r = i => (L.index[i].t === 'c' ? 0 : 4) + Math.abs(L.index[i].lv - 2) * 2 + (seen(i) ? 1 : 0); return shuffle(a).sort((x, y) => r(x) - r(y))[0]; }
  function mapDep(S, st) { const c = App.chapOf(st), kn = new Set(S.kn), as = new Set(S.st.map(x => x[1])), f = ids => ids.filter(x => G.nodes[x] && heavy(x) && !kn.has(x) && !as.has(x) && mapQ(S, x)).sort((x, y) => (App.chapOf(y) === c) - (App.chapOf(x) === c) || App.ord(y) - App.ord(x))[0]; const d = G.nodes[st].d || []; return f(d) || f(d.flatMap(x => G.nodes[x] ? G.nodes[x].d || [] : [])); }
  function mapStart() { const S = make('map', '摸底', [], { kn: [], st: [], todo: CH.slice(1).map(c => c.n) }); mapPush(S); if (S.ids.length) ask(S, 'map'); }
  function mapPush(S) {                                                                                                          // 决定下一题；没有了返回 false
    const n = S.ids.length, put1 = (c, st, d) => { const q = st && mapQ(S, st); if (!q) return false; S.ids.push(q); S.st.push([c, st, d]); S.i = S.ids.length - 1; save(S); return true; };
    if (n) { const [c, st, d] = S.st[n - 1], a = S.a[S.ids[n - 1]]; if (a && a[1]) S.kn = [...new Set(S.kn.concat(st, [...above(st)]))]; else if (a && a[0] !== -1 && d < 2 && n + S.todo.length * (d ? 2 : 1) < 20) { if (put1(c, mapDep(S, st), d + 1)) return true; } }
    while (S.todo.length) { const c = S.todo.shift(), kn = new Set(S.kn); let st = ENTRY[c]; if (!G.nodes[st] || kn.has(st)) st = CH[c].secs.flatMap(s => s.nodes).filter(x => G.nodes[x].tier === 'core' && !kn.has(x)).slice(-1)[0] || ENTRY[c]; if (put1(c, st, 0)) return true; }
    if (n < 15) { const as = new Set(S.st.map(x => x[1])); for (const c of [5, 7, 6, 2, 8, 3, 4, 9]) { const k = S.st.findIndex(x => x[0] === c && x[2] === 0); if (k >= 0 && S.a[S.ids[k]] && S.a[S.ids[k]][1] && !as.has(HIGH[c]) && put1(c, HIGH[c], 0)) return true; } for (const [c, st] of S.st.slice()) if (S.st.filter(x => x[0] === c).length < 2 && put1(c, mapDep(S, st), 1)) return true; }
    return false;
  }
  function mapNext(S) { if (mapPush(S)) return ask(S, 'map', 1); mapEnd(S); }
  function mapEnd(S) {
    const bad = new Set(S.st.filter((x, i) => S.a[S.ids[i]] && !S.a[S.ids[i]][1]).map(x => x[1])), kn = new Set(S.kn.filter(x => !bad.has(x))), st = {};
    CH.slice(1).forEach(c => {
      const mine = S.st.map((x, i) => [x[0], x[1], S.a[S.ids[i]] || [-1, 0]]).filter(x => x[0] === c.n), core = c.secs.flatMap(s => s.nodes).filter(x => G.nodes[x].tier === 'core'), head = core[0] || c.secs[0].nodes[0], after = x => core.find(y => !kn.has(y) && App.ord(y) > App.ord(x)) || core.find(y => !kn.has(y)); if (!mine.length) { st[c.n] = [head, 'none']; return; }
      const wrong = mine.filter(x => !x[2][1]), right = mine.filter(x => x[2][1]);
      if (!wrong.length) { const y = after(right[right.length - 1][1]); st[c.n] = y ? [y, 'on'] : [head, 'all']; } else if (wrong.every(x => x[2][0] === -1) && !right.length) st[c.n] = [head, 'new']; else { const w = wrong[wrong.length - 1][1]; st[c.n] = [w, right.length ? 'mid' : wrong.length > 1 ? 'low' : 'one']; }
    });
    const mk = [...kn].filter(x => !App.done.has(x)); if (mk.length) { mk.forEach(x => App.done.add(x)); App.mark(mk[0], true); } const p = { t: mins(), st, mk, n: S.ids.length, ok: S.ids.filter(i => S.a[i] && S.a[i][1]).length }; put('hx-place', p); drop('map'); mapResult(p, 1);
  }
  const SAY = { on: '前面都会了', all: '核心的都会了', mid: '前面会，卡在这里', low: '前一站也没答上', one: '这一站没答上', new: '没学过，从头来', none: '从头来' };
  function mapResult(p, live) {
    serial++; page(`<div class="in map"><section class="shelfs"><canvas></canvas></section><div class="rest"><h2>${p.n} 道对了 ${p.ok} 道，十二章的起点</h2>${CH.slice(1).map(c => { const [id, k] = p.st[c.n] || []; return G.nodes[id] ? `<a class="li st" href="#${id}"><b><small>${c.n} ${esc(c.short)}</small>${T(id)}</b><span>${App.chapOf(id) !== c.n ? `先补${App.chapOf(id) ? `第 ${App.chapOf(id)} 章` : '地基'}` : SAY[k] || ''}</span><canvas data-icon="next"></canvas></a>` : ''; }).join('')}
      <p class="mkd">${p.mk && p.mk.length ? `答对的站和它们前面的站，一共 ${p.mk.length} 站，标成了读过，液面从这里起。<button class="txt" type="button" data-un>撤掉这些标记</button>` : p.ok || Object.values(p.st).some(x => /low|one|mid/.test(x[1])) ? '每道题的对错已经记进学习记录，点了“没学过”的不算。' : '点了“没学过”的不记进学习记录，也不进错题本。'}</p><p class="row end"><a class="stamp" href="#home">去看试剂架</a><button class="box-b" type="button" data-again>重新摸底</button></p></div></div>`);
    barEl({ back: 1, title: '摸底结果' }); const cv = $('.shelfs canvas', view), W = () => $('.shelfs', view).clientWidth, lv = CH.map(c => { const x = L.chap(c.n); return level(x.m); });
    const geo = () => { const w = W(), per = 6, bw = Math.min(58, Math.floor((w - 12) / per) - 8), bh = Math.round(bw * 1.36), row = bh + 40; return { w, per, bw, bh, row, h: row * 2 + 2, gap: (w - 12) / per }; };
    const base = document.createElement('canvas'), one = (g, G1, i, k) => { const { bw, bh, row, gap, per } = G1, x = 6 + (i % per) * gap + (gap - bw) / 2, y = Math.floor(i / per) * row + 4; Glass.bottle(g, x, y, bw, bh, flaskOpt(i + 1, .02 + (lv[i + 1] - .02) * k, { line: 1.3 })); };
    const back = (g, a) => { const kai = getComputedStyle(document.documentElement).getPropertyValue('--kai'); [0, 1].forEach(r => { const y = r * a.row + 4 + a.bh; Ink.shelf(g, 2, a.w - 2, y, r + 3); g.font = `400 13px ${kai}`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = Ink.css(Ink.C.ink); for (let i = 0; i < 6; i++) g.fillText(a.gap < 54 ? r * 6 + i + 1 : CH[r * 6 + i + 1].short, 6 + i * a.gap + a.gap / 2, y + 14); }); };
    const all = k => { const a = geo(), g = Ink.fit(cv, a.w, a.h); back(g, a); for (let i = 0; i < 12; i++) one(g, a, i, k); }; arts.push([cv, () => all(1)]);
    if (live && !still()) { const a = geo(), g = Ink.fit(cv, a.w, a.h); back(g, a); let i = 0; const step = () => { if (i >= 12) return; const j = i++; run(210, k => { const x = 6 + (j % 6) * a.gap, y = Math.floor(j / 6) * a.row; g.clearRect(x, y, a.gap, a.bh + 2.5); one(g, a, j, k); }, () => { if (i === 12) all(1); else step(); }); }; step(); } else all(1);
    const un = $('[data-un]', view); if (un) un.onclick = () => { p.mk.forEach(x => App.done.delete(x)); App.mark(p.mk[0], false); p.mk = []; put('hx-place', p); mapResult(p, 0); }; $('[data-again]', view).onclick = () => { mapStart(); scrollTo(0, 0); }; scrollTo(0, 0);
  }
  function mapPage() {
    const S = load('map'), p = LS.get('hx-place', null); if (S && S.st && S.todo && S.ids.length === S.st.length) { S.i = S.ids.length - 1; if (S.a[S.ids[S.i]] || answered(S)) App.toast('接着上次的摸底'); return ask(S, 'map'); } if (p && p.st) return mapResult(p, 0);
    page(`<div class="in map"><section class="mtop"><canvas class="pap" aria-hidden="true"></canvas><h2>找到十二章各自的起点</h2><p>十五到二十道题，大约十分钟，每章从中间问起。</p><ul><li>答对，这一站前面的内容都跳过。</li><li>答错，再往前查一层，看是哪一站没站稳。</li><li>没学过就点“没学过”，不算错。</li></ul><p>做到一半可以走，回来接着做。</p><p class="act"><button class="stamp" type="button">开始</button></p><canvas class="pencil" aria-hidden="true"></canvas></section></div>`); barEl({ back: 1, title: '摸底' }); paper($('.mtop', view), 31); art($('.pencil', view), cv => pencil(cv)); $('.stamp', view).onclick = () => { if (!locked()) { mapStart(); scrollTo(0, 0); } };
  }

  /* ---------- 进出 ---------- */
  addEventListener('keydown', e => { if (App.cur() !== 'quiz' || !keyFn || e.ctrlKey || e.metaKey || e.altKey || document.documentElement.classList.contains('held') || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return; keyFn(e); });
  App.screen('quiz', {
    mount(root) { view = document.createElement('div'); view.className = 'v'; root.append(view); },
    enter(arg, { back, from, again }) {
      serial++; const look = see || back || from == null; see = 0; let m; lock(150);
      if (!arg) return home(); if ((m = /^wrong(?:-c(\d+))?$/.exec(arg))) return wrongPage(m[1] == null ? -9 : +m[1]); if (arg === 'mine') return minePage(); if (arg === 'map') return mapPage(); if ((m = /^c(\d+)$/.exec(arg)) && CH[+m[1]]) return chapter(+m[1]);
      if (arg === 'mock') { const M = mocks(); if (good(M.run)) { const S = M.run; S.ids = S.ids.filter(i => L.index[i]); S.i = Math.max(0, Math.min(S.i | 0, S.ids.length - 1)); if (answered(S)) App.toast(`接着上次的卷子，第 ${S.i + 1} 题`); return ask(S, 'mock'); } if (M.last) settle(M.last); return look && M.last && !again ? report(M.last) : mockHub(); }
      let S = arg === 'today' ? null : load(arg); if (arg === 'today') { const t = load('today'); S = t && t.d === new Date().toDateString() ? t : todayS(1); }
      if (S && S.done && !look) { drop(arg); S = arg === 'today' ? todayS(1) : null; } if (S && S.done) return result(S, 0);
      if (S) { const k = S.ids.findIndex(i => !S.a[i]); if (k < 0) return finish(S); return ask(S, 'drill'); }
      const src = source(arg); if (!src) { blank('没有这个地址', '可能是旧链接。题都在题库里，按章找得到。'); barEl({ back: 1, title: '刷题' }); return; }
      if (src.none) { blank(esc(src.none[0]), esc(src.none[1]), src.none[2], arg === 'mine-go' ? '<a class="stamp" href="#ask-photo">去拍一道</a>' : ''); barEl({ back: 1, title: src.title }); return; }
      S = make(arg, src.title, src.ids); save(S); return ask(S, 'drill');
    },
    leave() { serial++; halt(); if (stopFn) { stopFn(); stopFn = null; } keyFn = null; },
    ink() { arts = arts.filter(x => x[0].isConnected); const t = arts.slice(), my = serial; (function next() { if (my !== serial) return; const t0 = performance.now(); while (t.length && performance.now() - t0 < 9) { const x = t.shift(); if (arts.includes(x)) try { x[1](x[0]); } catch (e) { console.error(e); } } if (t.length) requestAnimationFrame(next); })(); if ($('.m', view)) { $$('.katex', view).forEach(k => { k.style.fontSize = ''; }); fit(view); } }
  });
})();
