/* why.js：追问到底。一口往下打的井：井口是要追问的结论，每一样依据是一级台阶，踩下去就到那一站，直到岩床。
   地址 #why-<站>；#why-up-<站> 从这一站往上看它撑起了多少；#why-wire、#why-wire-<站> 接链；别的（#why-pick）是入口页。
   高度 el：定律、定义、借来的结论、经验规则是 0，其余是它依据里最高的一样加 1，也就是“最多还要问几次”。
   hx-why：{t 来路 [站], g 猜过的 {站:[猜中, 该有几样, 错选几样, 分钟数]}, c 正在猜的 {id, opts, pick, y}, w 正在接的链, p 入口页选中的章}。
   接链的成绩接着记在旧键 hx-quiz、hx-quiz-scope 里；“先猜”开关是 App.set.guess，和书、设置共用一个，旧键 hx-chal 跟着写。 */
(function () {
  'use strict';
  const { $, $$, esc, G, LS, KIND } = App, N = G.nodes, P = Glass.path, TAU = Math.PI * 2;

  /* ---------- 图谱上的几样算法 ---------- */
  const BED = { law: 1, def: 1, bor: 1, emp: 1 }, EL = Object.create(null);
  const el = id => { if (EL[id] != null) return EL[id]; EL[id] = 0; return EL[id] = BED[N[id].k] ? 0 : 1 + Math.max(-1, ...deps(id).map(el)); };
  const deps = id => (N[id].d || []).filter(x => N[x]);
  const walk = f => { const memo = Object.create(null); return id => { if (memo[id]) return memo[id]; const s = new Set(), q = [id]; while (q.length) for (const y of f(q.pop())) if (!s.has(y)) { s.add(y); q.push(y); } return memo[id] = s; }; };
  const under = walk(deps), over = walk(id => G.rev[id] || []);
  const inOrder = s => [...s].sort((a, b) => App.ord(a) - App.ord(b)), isLaw = x => N[x].k === 'law';
  const chain = id => { const all = inOrder(new Set([...under(id), id])); return { all, laws: all.filter(isLaw) }; };
  const T = id => App.f(N[id].t);
  const short = (id, n = 11) => { const t = N[id].t; let s = t.split(/[：（；，]| = /)[0]; if (s.length < 3) s = t; if (s.length > n) s = s.slice(0, n - 1) + '…'; return App.f(s); };
  const rnd = n => Math.floor(Math.random() * n), mixUp = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const now = () => Math.floor(Date.now() / 60000);

  const STOP = {
    law: ['实验定律', '这是实验里看出来的，换人、换样品重做，结果都对得上。再往下问，只能去做实验。'],
    def: ['定义', '这是大家约定好的：一个词指什么，一个量怎么算。约定没有对错可证，照着用就行。'],
    bor: ['借来的结论', '它的来历在物理、数学或后面的课里，这本书直接拿结论来用。'],
    emp: ['经验规则', '这是从许多例子里归纳的，会有例外。记住它管到哪里，就可以停。']
  };

  /* ---------- 记录 ---------- */
  const S = {}; function recall() {
  Object.keys(S).forEach(k => delete S[k]); Object.assign(S, { t: [], g: {}, c: null, w: null, p: 7 }, LS.get('hx-why', {}));
  if (!Array.isArray(S.t)) S.t = []; S.t = S.t.filter(x => N[x]); if (!S.g || typeof S.g !== 'object') S.g = {}; Object.keys(S.g).forEach(k => { if (!N[k] || !Array.isArray(S.g[k])) delete S.g[k]; });
  if (S.c && !(N[S.c.id] && [S.c.opts, S.c.pick].every(a => Array.isArray(a) && a.every(x => N[x])))) S.c = null;
  }
  recall(); addEventListener('restore', recall);                // 首页恢复了备份，手里这份跟着换
  const save = () => LS.set('hx-why', S);
  const guessing = () => !!App.set.guess, setGuess = v => { LS.set('hx-chal', v); App.put('guess', v ? 1 : 0); };

  /* ---------- 公式：KaTeX 没取到时退成普通上下标 ---------- */
  const GREEK = { zeta: 'ζ', xi: 'ξ', Delta: 'Δ', cdot: '·', Omega: 'Ω', Pi: 'Π', nu: 'ν', pi: 'π', propto: '∝', lambda: 'λ', cdots: '⋯', alpha: 'α', theta: 'θ', varepsilon: 'ε', delta: 'δ', sigma: 'σ', mu: 'μ', times: '×', gg: '≫', pm: '±', sim: '~', beta: 'β', ge: '≥', le: '≤', lt: '<', gt: '>', gamma: 'γ', phi: 'φ', varphi: 'φ', Psi: 'Ψ', psi: 'ψ', circ: '°', ominus: '⊖', rightleftharpoons: '⇌', to: '→', approx: '≈', infty: '∞', leq: '≤', geq: '≥', d: 'd', e: 'e', ph: 'φ', st: '⊖', Ks: 'K⊖', ps: 'p⊖', cs: 'c⊖', nuB: 'ν_B', rH: 'ΔrHm', rS: 'ΔrSm', rG: 'ΔrGm', rHs: 'ΔrHm⊖', rSs: 'ΔrSm⊖', rGs: 'ΔrGm⊖', fHs: 'ΔfHm⊖', fGs: 'ΔfGm⊖', Ea: 'E_a' };
  function untex(s) {
    let t = s, k = 0; const A = '\\{((?:[^{}]|\\{[^{}]*\\})*)\\}';
    while (k++ < 5) t = t.replace(new RegExp('\\\\(?:mathrm|mathbf|text|ch|bar|operatorname)\\s*(?:' + A + '|\\s([A-Za-z]))', 'g'), (_, a, b) => a || b).replace(new RegExp('\\\\unit' + A, 'g'), ' $1').replace(new RegExp('\\\\[dt]?frac' + A + A, 'g'), (_, a, b) => { const c = x => /^[^+\-−\s]*$/.test(x) ? x : `(${x})`; return c(a) + '/' + c(b); }).replace(new RegExp('\\\\sqrt' + A, 'g'), '√($1)');
    return App.f(t.replace(/\\(?:qquad|quad|left|right|displaystyle|limits|big)(?![a-zA-Z])/g, ' ').replace(/\\([A-Za-z]+)/g, (_, w) => GREEK[w] || w).replace(/\\[,;! ]/g, ' ').replace(/\\/g, '').replace(/([_^])\{([^{}]*)\{([^{}]*)\}([^{}]*)\}/g, '$1{$2$3$4}').replace(/_⊖/g, '⊖')).replace(/[{}^]/g, '');
  }
  const txt = s => window.renderMathInElement ? esc(s) : esc(s).split('$').map((x, i) => i % 2 ? untex(x.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"')) : x).join('');
  const html = s => window.renderMathInElement ? s : s.replace(/\$\$([^$]*)\$\$|\$([^$]*)\$/g, (_, a, b) => (a ? '<br>' : '') + untex((a || b).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) + (a ? '<br>' : ''));

  /* ---------- 画：地层、钻孔、岩床 ---------- */
  const tiles = Object.create(null);
  // 七种岩性花纹，照地质柱状图的习惯：砂岩点、页岩短横、灰岩砌砖、砾岩圈、斜纹、细横线、凝灰岩 v
  function lith(g, k) {
    k = ((k % 7) + 7) % 7; const d = Math.min(3, Math.max(1, g.getTransform().a)), key = k + (Ink.dark ? 'd' : 'l') + d;
    if (!tiles[key]) {
      const W = 60, H = 48, cv = document.createElement('canvas'), r = Glass.rng(k + 11); cv.width = W * d; cv.height = H * d; const q = cv.getContext('2d'); q.scale(d, d); q.strokeStyle = q.fillStyle = Ink.css(Ink.C.ink, Ink.dark ? .62 : .8); q.lineWidth = Ink.dark ? 1.1 : .9; q.lineCap = 'round';
      const ln = (x, y, X, Y) => { q.beginPath(); q.moveTo(x, y + (r() - .5) * .6); q.lineTo(X, Y + (r() - .5) * .6); q.stroke(); }, dot = (x, y, s) => { q.beginPath(); q.arc(x, y, s, 0, TAU); q.fill(); };
      if (k === 0) for (let y = 4; y < H; y += 8) for (let x = 3 + (y % 16 ? 5 : 0); x < W; x += 10) dot(x + r() * 2, y + r() * 2, .7 + r() * .4);
      if (k === 1) for (let y = 3; y < H; y += 6) for (let x = y % 12 === 3 ? 2 : 12; x < W; x += 20) ln(x, y, Math.min(W, x + 11), y);
      if (k === 2) for (let y = 0; y < H; y += 12) { ln(0, y + .6, W, y + .6); for (let x = y % 24 ? 5 : 15; x < W; x += 20) ln(x, y + 1, x, y + 12); }
      if (k === 3) for (let y = 6; y < H; y += 12) for (let x = y % 24 === 6 ? 7 : 14; x < W; x += 15) { q.beginPath(); q.ellipse(x, y, 3.4 + r(), 2.2 + r(), r() * 3, 0, TAU); q.stroke(); }
      if (k === 4) for (let x = -H; x < W; x += 12) { q.beginPath(); q.moveTo(x, H); q.lineTo(x + H, 0); q.stroke(); }
      if (k === 5) for (let y = 2; y < H; y += 4.8) ln(0, y, W, y);
      if (k === 6) for (let y = 4; y < H; y += 12) for (let x = y % 24 === 4 ? 4 : 11; x < W; x += 14) { q.beginPath(); q.moveTo(x, y); q.lineTo(x + 2.6, y + 5); q.lineTo(x + 5.2, y); q.stroke(); }
      tiles[key] = cv;
    }
    const p = g.createPattern(tiles[key], 'repeat'); p.setTransform(new DOMMatrix().scale(1 / d)); return p;
  }
  /* 一列岩层。a = [[y, 高度], …] 从上往下，中间的层界线性插出来；x0..x1 是这一列的范围。每一整层一种花纹，数层界就知道还有几层 */
  function strata(g, x0, x1, a, o = {}) {
    const Y = [], w = x1 - x0; for (let i = 0; i + 1 < a.length; i++) { const [y0, e0] = a[i], [y1, e1] = a[i + 1]; for (let e = e0; e > e1; e--) Y.push([y0 + (y1 - y0) * (e0 - e) / (e0 - e1), e]); }
    if (!Y.length) return Y; const last = a[a.length - 1]; Y.push(last);
    const wave = (y, e, x) => y + (e > 0 ? Glass.noise(x / 34 + e * 7, 5) * (o.wave == null ? 2.2 : o.wave) : 0);
    for (let i = 0; i + 1 < Y.length; i++) { const [y, e] = Y[i], y1 = Y[i + 1][0], e1 = Y[i + 1][1]; g.beginPath(); g.moveTo(x0, wave(y, e, x0)); for (let x = x0; x <= x1; x += 6) g.lineTo(x, wave(y, e, x)); g.lineTo(x1, wave(y1, e1, x1)); for (let x = x1; x >= x0; x -= 6) g.lineTo(x, wave(y1, e1, x)); g.closePath(); g.fillStyle = lith(g, e); g.globalAlpha = o.a || 1; g.fill(); g.globalAlpha = 1; }
    g.fillStyle = Ink.css(Ink.C.ink); for (const [y, e] of Y) { if (e === last[1] || (o.top !== 1 && e === a[0][1])) continue; const p = P().M(x0, wave(y, e, x0)); for (let x = x0 + 6; x <= x1; x += 6) p.L(x, wave(y, e, x)); Ink.pen(g, p, { w: 1.5, tip: [0, 0], seed: 20 + e, wob: .15 }); }
    return Y;
  }
  // 钻杆和钻头。井壁两条线，孔里是空的；头一次开钻时上面是井架
  function rig(g, w, h, first, bedY) {
    const C = Ink.C, x = w * .5, r = Math.min(13, w * .15), tip = h - 4;
    g.fillStyle = Ink.css(C.paper);
    if (first) {
      const y0 = h - 20, top = Math.max(16, y0 - Math.min(150, h - 60)), sp = Math.min(w * .36, 34);
      Ink.line(g, w, h, g => {
        Ink.pen(g, P().M(x - sp, y0).L(x - 3, top), { w: 2.2, seed: 3 }); Ink.pen(g, P().M(x + sp, y0).L(x + 3, top), { w: 2.2, seed: 4 });
        const n = 4; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, L = t => x - sp + (sp - 3) * t, R = t => x + sp - (sp - 3) * t, Y = t => y0 + (top - y0) * t; Ink.pen(g, P().M(L(b), Y(b)).L(R(b), Y(b)), { w: 1.1, seed: 9 + i }); Ink.pen(g, i % 2 ? P().M(L(a), Y(a)).L(R(b), Y(b)) : P().M(R(a), Y(a)).L(L(b), Y(b)), { w: .9, seed: 19 + i }); }
        Glass.area(g, P().E(x, top - 5, 5, 5, 0, TAU)); g.fill(); Ink.pen(g, P().M(-3, y0).L(w + 3, y0), { w: 2.4, seed: 7, tip: [0, 0] });
      });
      Ink.pen(g, P().M(x, top).L(x, tip - 12), { w: 2, seed: 6, tip: [0, 0] });
    } else {
      g.fillRect(x - r, 0, r * 2, h - 9); Ink.line(g, w, h, g => { Ink.pen(g, P().M(x - r, -4).L(x - r, h - 10), { w: 1.8, seed: 5, tip: [0, 1], wob: .5 }); Ink.pen(g, P().M(x + r, -4).L(x + r, h - 10), { w: 1.8, seed: 6, tip: [0, 1], wob: .5 }); });
      g.fillStyle = Ink.css(C.ink); Ink.pen(g, P().M(x - 2.2, -4).L(x - 2.2, tip - 12), { w: 1.2, seed: 8, tip: [0, 0] }); Ink.pen(g, P().M(x + 2.2, -4).L(x + 2.2, tip - 12), { w: 1.2, seed: 9, tip: [0, 0] });
      for (let y = tip - 58; y > 0; y -= 52) g.fillRect(x - 4, y, 8, 5);
    }
    g.fillStyle = Ink.css(C.paper); Glass.area(g, P().M(x - r + 1, tip - 16).L(x + r - 1, tip - 16).L(x + r - 1, tip - 7).L(x, tip + 1).L(x - r + 1, tip - 7)); g.fill();
    g.fillStyle = Ink.css(C.ink); Glass.area(g, P().M(x - r + 2.4, tip - 15).L(x + r - 2.4, tip - 15).L(x + r - 2.4, tip - 7).L(x, tip).L(x - r + 2.4, tip - 7)); g.fill();
    g.fillStyle = Ink.css(C.paper); for (const s of [-1, 0, 1]) { g.beginPath(); g.moveTo(x + s * 5 - 2, tip - 14); g.lineTo(x + s * 5 + 1, tip - 14); g.lineTo(x + s * 3.4, tip - 6); g.closePath(); g.fill(); }
  }
  // 岩床：上沿一道粗线，下面全黑，撒几个花岗岩的十字
  function bed(cv, w, h, col) {
    const g = Ink.fit(cv, w, h), r = Glass.rng(5); Ink.bench(g, w, h, 0, 0); g.strokeStyle = Ink.css(Ink.C.on, .5); g.lineWidth = 1.1;
    for (let y = 16; y < h - 4; y += 21) for (let x = 10 + (y % 42 === 16 ? 0 : 12); x < col - 4; x += 24) { const a = x + r() * 5, b = y + r() * 5; g.beginPath(); g.moveTo(a - 3.6, b); g.lineTo(a + 3.6, b); g.moveTo(a, b - 3.6); g.lineTo(a, b + 3.6); g.stroke(); }
  }
  const mark = (cv, k) => { cv.dataset.icon = k; Ink.icon(cv, Ink.C.red); cv.removeAttribute('data-icon'); };
  const marks = r => $$('canvas[data-mk]', r).forEach(c => mark(c, c.dataset.mk));

  /* ---------- 这一屏 ---------- */
  let root, body, view = '', cur = null, W = null, ST = null, at = 0, anims = [], ro, off = false; const ys = Object.create(null); const trails = Object.create(null);
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stopAll = () => { anims.forEach(a => { try { a.finish(); } catch (e) { } }); anims = []; };
  const play = (e, kf, o) => { if (still() || !e.animate) return null; const a = e.animate(kf, Object.assign({ duration: 230, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'none' }, o)); anims.push(a); return a; };

  App.screen('why', {
    mount(r) {
      if (LS.get('hx-set', {}).guess == null && LS.get('hx-chal', false)) App.put('guess', 1);
      root = r; r.append(App.bar({ back: 1, title: '追问到底', right: ['<button class="gs" type="button" role="switch" data-gs>先猜</button>'] }));
      body = document.createElement('div'); body.className = 'wb'; r.append(body); r.addEventListener('click', click);
      ro = window.ResizeObserver ? new ResizeObserver(() => { if (view === 'well' && cur) draw(cur); }) : null;
      addEventListener('online', () => { if (App.cur() === 'why' && view === 'well' && !W) fill(); });
    },
    enter(arg, { back, from }) {
      stopAll(); at = performance.now(); const m = /^(up|wire)(?:-(.+))?$/.exec(arg), was = view;
      $('[data-gs]', root).hidden = !N[arg];
      if (m && m[1] === 'up') { view = 'up'; cur = null; up(N[m[2]] ? m[2] : null); return; }
      if (m) { view = 'wire'; cur = null; wire(N[m[2]] ? m[2] : null); return; }
      if (!N[arg]) { view = 'pick'; cur = null; pick(arg && !/^(pick|0)$/.test(arg)); return; }
      const t = S.t, last = t[t.length - 1], i = t.lastIndexOf(arg), n0 = t.length; let dir = 1;
      if (back && trails[arg]) { S.t = trails[arg].slice(); dir = -1; }
      else if (i >= 0 && (from === 'why' || !from || i === n0 - 1)) { t.length = i + 1; if (i < n0 - 1) dir = -1; }
      else if (from === 'why' && was === 'well' && last && deps(last).includes(arg)) t.push(arg);
      else S.t = [arg];
      trails[arg] = S.t.slice(); save(); view = 'well'; well(arg, was === 'well' && from === 'why' ? dir : 0, back ? ys[arg] || 0 : 0); return true;
    },
    leave() { stopAll(); if (ro) ro.disconnect(); },
    ink() { if (view === 'well' && cur) { draw(cur); marks(cur); } else if (view === 'up') drawUp(); else if (view === 'wire') drawWire(); else if (view === 'pick') drawPick(); }
  });

  function click(e) {
    const q = s => e.target.closest(s); let a; if (view === 'well' && cur) ys[cur.dataset.id] = scrollY;   // 退回来时停在原来的地方
    // 换层的那一下连点两次，第二下会落在新一层的台阶上，这里挡掉
    if ((a = q('a[data-id], [data-to]')) && performance.now() - at < 280) { e.preventDefault(); return; }
    if ((a = q('[data-to]'))) return App.go('why-' + a.dataset.to, false);
    if (q('[data-gs]')) { setGuess(!guessing()); S.c = null; save(); well(S.t[S.t.length - 1], 0); return; }
    if (q('[data-say]')) return say(q('[data-say]'));
    if (q('[data-laws]')) return base(q('[data-laws]').dataset.laws);
    if ((a = q('[data-pick]'))) return toggle(a);
    if (q('[data-open]')) return reveal();
    if (q('[data-skip]')) { S.c = Object.assign({ opts: [], pick: [] }, S.c, { id: S.t[S.t.length - 1], shown: 1 }); save(); return well(S.t[S.t.length - 1], 0); }
    if (q('[data-again]')) { const id = S.t[S.t.length - 1]; delete S.g[id]; S.c = null; save(); if (!guessing()) setGuess(true); return well(id, 0); }
    if (q('[data-retry]')) return fill();
    if ((a = q('[data-ch]'))) return many(a.dataset.of, +a.dataset.ch);
    if (view === 'wire') wireClick(q); if (view === 'pick') pickClick(q);
  }

  /* ---------- 井 ---------- */
  const data = async () => { if (W) return true; try { W = await App.data('why'); off = false; } catch (e) { off = true; } return !!W; };
  const y = id => W && W[id] || {};
  const drop = (a, b) => { const d = el(a) - el(b); return el(b) ? `下 ${d} 层` : STOP[N[b].k][0]; };
  const marked = id => guessing() && S.g[id] && S.c && S.c.id === id && S.c.ok ? S.c : null;
  const mustGuess = id => guessing() && el(id) > 0 && !S.g[id] && !(S.c && S.c.id === id && S.c.shown);

  function options(id) {
    if (S.c && S.c.id === id && S.c.opts) return S.c;
    const d = deps(id), anc = under(id), des = over(id), ad = N[id].ad || [], c = App.chapOf(id), yes = mixUp(d).slice(0, 4);
    const ring = (G.rev[id] || []).filter(x => N[x].k !== 'def' && App.chapOf(x) === c);
    const near = k => G.order.filter(x => x !== id && !anc.has(x) && !des.has(x) && !ad.includes(x) && !(N[x].ad || []).includes(id) && N[x].tier !== 'extra' && Math.abs(App.chapOf(x) - c) <= k && App.ord(x) < App.ord(id) + 12);
    const no = mixUp(ring).slice(0, 1), want = Math.max(2, Math.min(3, 7 - yes.length)); let pool = near(0); if (pool.length < want) pool = pool.concat(near(1), near(3));
    const sameSec = pool.filter(x => N[x].s === N[id].s), rest = pool.filter(x => N[x].s !== N[id].s);
    for (const x of mixUp(sameSec).slice(0, 2).concat(mixUp(rest), sameSec)) { if (no.length >= want) break; if (!no.includes(x)) no.push(x); }
    S.c = { id, opts: mixUp(yes.concat(no)), pick: [], y: yes.length }; save(); return S.c;
  }

  const trailHtml = () => S.t.length < 2 ? '' : `<nav class="trail" aria-label="来路"><span>来路</span>${S.t.map((x, i) => i === S.t.length - 1 ? `<b aria-current="step">${short(x)}</b>` : `<button type="button" data-to="${x}">${short(x)}</button><i aria-hidden="true">${el(S.t[i + 1]) < el(x) ? '↓' : '→'}</i>`).join('')}</nav>`;

  function stage(id) {
    const s = document.createElement('section'), n = N[id], h = el(id), g = mustGuess(id), first = S.t.length < 2 || el(S.t[S.t.length - 2]) <= h, top = S.t[0], c = chain(top), Y = y(id);
    s.className = 'stage'; s.dataset.id = id; s.dataset.e = h; if (first) s.dataset.first = 1;
    let m = `<canvas class="col" aria-hidden="true"></canvas><canvas class="rig" aria-hidden="true"></canvas><header class="hd"><p class="k">${KIND[n.k]}，${esc(G.sec[n.s].short || App.title(n.s))}</p><h2 tabindex="-1">${T(id)}</h2>`;
    if (!W) m += off ? '<p class="w">理由没有取到，可能断网了。台阶还能照样往下踩。</p><p><button class="txt" type="button" data-retry>再取一次</button></p>' : '<p class="w dim">正在取理由……</p>';
    else { m += `<p class="ask">${txt(Y.ask || '凭什么这样说？')}</p>`; if (!g) m += `<p class="w">${txt(Y.w || n.note || '')}</p>`; }
    m += `<p class="tools">${g ? '' : '<button class="txt" type="button" data-say aria-expanded="false">看原文</button>'}<a class="txt" href="#${id}">翻到书里</a></p><div class="say prose" hidden></div>`;
    if (h && !g) m += `<p class="dist"><b>${h}</b> 层到地基，点一样往下问</p>`;
    if (g) m += `<p class="dist"><b>${h}</b> 层到地基。先猜它靠什么</p>`;
    m += '</header>';
    if (g) {
      const c = options(id); m += `<div class="guess" role="group" aria-label="你觉得它靠什么"><p class="k">下面有 ${c.y} 样是它直接用到的</p>${c.opts.map(x => `<button class="opt" type="button" data-pick="${x}" aria-pressed="${c.pick.includes(x)}">${T(x)}</button>`).join('')}<p class="row"><button class="stamp" type="button" data-open${c.pick.length ? '' : ' disabled'}>揭开</button><button class="txt" type="button" data-skip>不猜了，直接看</button></p></div>`;
    } else if (h) {
      const d = deps(id).slice().sort((a, b) => el(b) - el(a)), M = marked(id), hit = M ? new Set(M.pick) : null; if (M) m += verdict(id, M); else if (guessing() && S.g[id]) m += `<div class="ver"><p>上次 ${S.g[id][1]} 样猜中 ${S.g[id][0]} 样<button class="txt" type="button" data-again>再猜一次</button></p></div>`;
      m += `<ol class="steps">${d.map((x, i) => { const prev = i ? el(d[i - 1]) : h, D = prev - el(x), lone = i + 1 < d.length && el(d[i + 1]) === el(x); return `<li style="--d:${D}"${lone ? ' class="lone"' : ''} data-e="${el(x)}"><a class="ledge" href="#why-${x}" data-id="${x}">${hit && hit.has(x) ? '<canvas class="mk" data-mk="check" role="img" aria-label="猜中"></canvas>' : ''}<span class="t">${T(x)}${hit && M.opts.includes(x) && !hit.has(x) ? '<i class="red">漏了</i>' : ''}</span><span class="r">${y(id).by && y(id).by[x] ? txt(y(id).by[x]) : ''}</span><em>${drop(id, x)}</em></a></li>`; }).join('')}</ol><div class="gap" style="--d:${el(d[d.length - 1])}"></div>`;
    }
    if (h) m += `<footer class="bed"><canvas aria-hidden="true"></canvas><button type="button" data-laws="${top}">${lawLine(top, c)}</button></footer>`;
    else {
      const [name, why] = STOP[n.k], d = deps(id), sup = over(id).size;
      m += `<div class="bed land"><canvas aria-hidden="true"></canvas><div><p class="hit">到地基了：${name}</p><p>${why}</p><p class="row">${sup ? `<button class="inv" type="button" data-to="up-${id}">往上看它撑起的 ${sup} 站</button>` : '<span class="dim">书里暂时没有别的结论靠它。</span>'}${S.t.length > 1 ? `<button class="txt" type="button" data-to="${S.t[S.t.length - 2]}">退回上一层</button>` : ''}</p>${S.t.length > 1 ? `<button type="button" class="ln" data-laws="${top}">${lawLine(top, c)}</button>` : ''}</div></div>`;
      if (d.length) m += `<div class="more"><h3>${n.k === 'def' ? '定义里还用到这几样' : '它的说法里还用到这几样'}</h3><ol>${d.map(x => `<li><a class="ledge" href="#why-${x}" data-id="${x}"><span class="t">${T(x)}</span><span class="r">${y(id).by && y(id).by[x] ? txt(y(id).by[x]) : ''}</span><em>${el(x) ? `往下 ${el(x)} 层` : STOP[N[x].k][0]}</em></a></li>`).join('')}</ol></div>`;
    }
    m += `<p class="foot"><a class="txt" href="#why-up-${id}">往上看</a>${h > 1 ? `<a class="txt" href="#why-wire-${id}">拿它接链</a>` : '<a class="txt" href="#why-wire">接一条链</a>'}<a class="txt" href="#why-pick">换一个结论</a></p>`;
    s.innerHTML = m; return s;
  }
  const lawLine = (top, c) => `从${S.t.length > 1 ? `“${short(top)}”` : '这里'}问到底（连定义用到的）共 ${c.all.length} 站，${c.laws.length ? `含 <b>${c.laws.length}</b> 条实验定律` : '没有用到实验定律，靠的是定义、模型和规则'}`;
  function verdict(id, c) {
    const d = deps(id), hit = c.pick.filter(x => d.includes(x)).length, bad = c.pick.filter(x => !d.includes(x));
    return `<div class="ver"><p><b>${c.y} 样猜中 ${hit} 样${bad.length ? `，选错 ${bad.length} 样` : ''}</b></p>${bad.map(x => `<p class="bad"><canvas class="mk" data-mk="cross" aria-hidden="true"></canvas><span><b>${T(x)}</b> ${over(id).has(x) ? '它反过来要靠这一站，拿它当理由就绕回来了' : '整条链上都用不到它'}</span></p>`).join('')}<button class="txt" type="button" data-again>再猜一次</button></div>`;
  }

  async function well(id, dir, Y) {
    const s = await put(id, dir, 0, Y); if (!W && s === cur) { await data(); if (s === cur && view === 'well') put(id, 0); }
    if (!window.renderMathInElement) App.katex().then(() => { if (s.dataset.id === (cur || {}).dataset?.id && view === 'well') put(id, 0, 1); }, () => { });
  }
  async function fill() { off = false; if (cur) { const id = cur.dataset.id; await well(id, 0); } }
  async function put(id, dir, keep, Y = 0) {
    const old = dir && cur && cur.isConnected ? cur : null, y0 = scrollY, gs = $('[data-gs]', root); gs.hidden = false; gs.setAttribute('aria-checked', guessing());
    let host = $('.well', body); if (!host || !old) { if (keep) y0; body.innerHTML = '<div class="trailbox"></div><div class="well"></div><aside class="side"></aside>'; host = $('.well', body); }
    $('.trailbox', body).innerHTML = trailHtml(); const tr = $('.trail', body); if (tr) tr.scrollLeft = 1e5;
    const top = S.t[0], c = chain(top); $('.side', body).innerHTML = c.laws.length ? `<h3>${short(top, 16)}用到的实验定律</h3><ul>${c.laws.map(x => `<li><a class="txt" href="#why-up-${x}">${T(x)}</a></li>`).join('')}</ul><p class="dim">点一条，看它往上还撑着什么</p>` : '';
    let off0 = 0; if (old) { const l = $(`[data-id="${CSS.escape(id)}"]`, old); off0 = l && dir > 0 ? l.closest('li').offsetTop + l.closest('li').offsetHeight : 0; }
    const s = stage(id); $$('.stage', host).forEach(x => { if (x !== old) x.remove(); }); host.append(s); if (window.renderMathInElement) App.texNow(s);
    cur = s; if (ro) { ro.disconnect(); ro.observe(s); } draw(s); marks(s); Ink.icons(s);
    if (old) {
      old.classList.add('old'); old.inert = true; scrollTo(0, Y); Y = scrollY;
      const by = $('.hd', s).offsetHeight, d = dir > 0 ? Math.max(120, Math.min(innerHeight, (off0 || by + 200) - y0 - by)) : -Math.min(260, innerHeight * .4);
      play(old, [{ transform: `translateY(${Y - y0}px)`, opacity: 1 }, { opacity: 0, offset: .7 }, { transform: `translateY(${Y - y0 - d}px)`, opacity: 0 }]);
      play(s, [{ transform: `translateY(${d}px)`, opacity: .2 }, { opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }]);
      play($('.rig', s), [{ transform: `translateY(${-d}px)` }, { transform: 'none' }]);
      const gone = () => old.remove(); const a = anims[0]; if (a) a.onfinish = gone; else gone();
      if (dir > 0 && !el(id)) { play($('.land > div', s), [{ transform: 'none' }, { transform: 'translateY(5px)', offset: .3 }, { transform: 'translateY(-2px)', offset: .65 }, { transform: 'none' }], { duration: 190, delay: 210 }); play($('.hit', s), [{ transform: 'scale(1.35)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, delay: 150, fill: 'backwards' }); if (navigator.vibrate && !still()) try { navigator.vibrate(18); } catch (e) { } }
      const h = $('h2', s); try { h.focus({ preventScroll: true }); } catch (e) { }
    } else if (!keep) scrollTo(0, Y);
    return s;
  }

  function draw(s) {
    const w = s.clientWidth; if (!w) return; const hd = $('.hd', s), col = hd.offsetLeft, yb = hd.offsetTop + hd.offsetHeight, E = +s.dataset.e, first = !!s.dataset.first, H = s.offsetHeight;
    const bd = $('.bed', s), bedY = bd ? bd.offsetTop : H, cv = $('.col', s), g = Ink.fit(cv, col, bedY + 2);
    const a = []; if (!first) { const top = E + Math.ceil(yb / 52); a.push([yb - (top - E) * 52, top]); } a.push([yb, E]);
    $$('.steps > li', s).forEach(li => { const e = +li.dataset.e, b = li.offsetTop + li.offsetHeight; if (a[a.length - 1][1] === e) a[a.length - 1][0] = b; else a.push([b, e]); });
    if (a[a.length - 1][1] > 0) a.push([bedY, 0]); else if (E) a[a.length - 1][0] = bedY;
    Ink.line(g, col, bedY, g => {
      strata(g, 0, col - 3, a, { top: first ? 0 : 1 });
      const y0 = first ? yb : 0; Ink.pen(g, P().M(col - 2.5, y0).L(col - 2.5, bedY + 2), { w: 2, seed: 12, tip: [0, 0], wob: .5 });
      if (!first) Ink.pen(g, P().M(0, yb).L(col - 2, yb), { w: 1.5, seed: 14, tip: [0, 0] });
      $$('.steps > li', s).forEach((li, i) => { const b = li.offsetTop + li.offsetHeight - 5; Ink.pen(g, P().M(li.classList.contains('lone') ? col - 9 : col - 20, b + 1).L(col, b), { w: 2.4, seed: 30 + i, tip: [3, 0] }); });
    });
    const rg = $('.rig', s), rh = yb + (E ? 12 : 4); rig(Ink.fit(rg, col, rh), col, rh, first);
    if (bd) bed($('canvas', bd), w, bd.offsetHeight, col);
  }

  async function say(b) {
    const box = $('.say', cur), id = cur.dataset.id, on = box.hidden; b.setAttribute('aria-expanded', on); b.textContent = on ? '收起原文' : '看原文'; box.hidden = !on; if (!on || box.dataset.ok) return;
    box.innerHTML = '<p class="dim">正在翻……</p>'; try { ST = ST || await App.data('st'); box.innerHTML = html(ST[id] || esc(N[id].note || '')); box.dataset.ok = 1; if (window.renderMathInElement) App.texNow(box); } catch (e) { box.innerHTML = `<p>原文没有取到。书里的摘要是：${esc(N[id].note || '')}</p>`; }
  }

  /* 先猜 */
  function toggle(b) { const c = S.c, x = b.dataset.pick, i = c.pick.indexOf(x); i < 0 ? c.pick.push(x) : c.pick.splice(i, 1); b.setAttribute('aria-pressed', i < 0); $('[data-open]', cur).disabled = !c.pick.length; save(); }
  function reveal() { const c = S.c; if (!c || c.ok || !c.pick.length) return; const d = deps(c.id), hit = c.pick.filter(x => d.includes(x)).length; c.ok = 1; S.g[c.id] = [hit, c.y, c.pick.length - hit, now()]; save(); const Y0 = scrollY; put(c.id, 0, 1).then(s => { scrollTo(0, Math.min(Y0, 0)); play(s, [{ transform: 'translateY(14px)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 180 }); }); }

  /* 整条链：用到的定律，和从地基读到它的路线 */
  function base(id) {
    const c = chain(id), secs = []; c.all.forEach(x => { const q = secs[secs.length - 1]; q && q[0] === N[x].s ? q[1].push(x) : secs.push([N[x].s, [x]]); }); const rd = c.all.filter(x => App.done.has(x)).length;
    const s = App.sheet({ title: `“${App.plain(N[id].t)}”的整条链`, titleHtml: short(id, 14) + '的整条链', cls: 'whysheet', body: `${c.laws.length ? `<h3>用到的实验定律，${c.laws.length} 条</h3><ul class="list">${c.laws.map(x => `<li><a href="#why-up-${x}"><b>${T(x)}</b><span>往上撑着 ${over(x).size} 站</span></a></li>`).join('')}</ul>` : '<p>这条链没有用到实验定律，它靠的是定义、模型、借来的结论或经验规则。</p>'}<h3>从地基读到它，${c.all.length} 站</h3><p class="dim">照这个次序读，每一站只用到前面的站。你读过 ${rd} 站。</p>${secs.map(([q, a]) => `<h4>${esc(App.title(q).replace(/^0 /, ''))}</h4><p class="way">${a.map(x => `<a href="#${x}"${App.done.has(x) ? ' class="rd"' : ''}>${T(x)}${App.done.has(x) ? '<i>读过</i>' : ''}</a>`).join('')}</p>`).join('')}` });
    s.body.addEventListener('click', e => { if (e.target.closest('a')) s.close(); });
  }

  /* ---------- 往上看：一站撑起了多少 ---------- */
  let upId = null;
  function up(id) {
    const laws = G.order.filter(isLaw).sort((a, b) => over(b).size - over(a).size); if (!id) id = laws[0]; upId = id;
    const all = over(id), dir = new Set(G.rev[id] || []), pct = all.size / G.order.length * 100, rows = App.CH.map(c => ({ c, a: inOrder(all).filter(x => App.chapOf(x) === c.n) })).filter(r => r.a.length).reverse();
    body.innerHTML = `${isLaw(id) ? `<nav class="strip laws" aria-label="实验定律">${laws.map(x => `<a href="#why-up-${x}"${x === id ? ' aria-current="true"' : ''}>${N[x].t.startsWith('与氧') ? 's 区金属与氧' : short(x)}</a>`).join('')}</nav>` : ''}<section class="up"><p class="k">${all.size ? `一块砖是一站，实心的直接用到它` : '书里没有别的站靠它，它自己就是这条链的顶。'}</p><div class="wall"><canvas aria-hidden="true"></canvas>${rows.map(r => `<button type="button" class="crs" data-ch="${r.c.n}" data-of="${id}"><b>${r.c.short}</b><span>${r.a.length} 站</span></button>`).join('')}</div><footer class="bed"><canvas aria-hidden="true"></canvas><div><p class="k2">${KIND[N[id].k]}</p><h2>${T(id)}</h2><p>${all.size ? `撑起 <b>${all.size}</b> 站，占全书 ${pct < 1 ? '不到 1' : Math.round(pct)}%。拆掉它，这些站的理由都要重找。` : '往下问，看它自己站在什么上面。'}</p><p class="row"><a class="inv" href="#why-${id}">往下问它凭什么</a></p></div></footer></section>`;
    const s = $('.laws [aria-current]', body); if (s) s.parentElement.scrollLeft = s.offsetLeft - 40; $('.up', body)._rows = rows.map(r => r.a.map(x => dir.has(x) ? 1 : 0).sort((a, b) => b - a)); drawUp();
    const cv = $('.wall > canvas', body); play(cv, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0)' }], { duration: 240 });
  }
  function drawUp() {
    const u = $('.up', body); if (!u) return; const wl = $('.wall', u), w = wl.clientWidth, h = wl.clientHeight, R = u._rows, bd = $('.bed', u); if (!w) return; bed($('canvas', bd), bd.clientWidth, bd.offsetHeight, parseFloat(getComputedStyle($('div', bd)).paddingLeft) - 14); if (!R.length) return;
    const x0 = 84, x1 = w - 62, max = Math.max(...R.map(r => Math.ceil(r.length / 2))), bw = Math.min(26, (x1 - x0) / (max + .5)), B = $$('.crs', u), g = Ink.fit($('canvas', wl), w, h), rg = Glass.rng(9), bh = 13;
    Ink.line(g, w, h, g => { g.fillStyle = g.strokeStyle = Ink.css(Ink.C.ink); g.lineWidth = bw < 6 ? .8 : 1.1; R.forEach((r, i) => { const y = B[i].offsetTop + B[i].offsetHeight - 3, n = Math.ceil(r.length / 2); r.forEach((d, k) => { const lo = k < n, x = x0 + (lo ? k : k - n + .5) * bw + (rg() - .5) * .5, Y = y - (lo ? bh : bh * 2 + 1), q = Math.max(1.4, bw - 1.8); d ? g.fillRect(x, Y, q, bh - 1.4) : g.strokeRect(x + .5, Y + .5, Math.max(.8, q - 1), bh - 2.4); }); Ink.pen(g, P().M(8, y + 1.4).L(w - 8, y + 1.4), { w: .8, seed: i + 3 }); }); });
  }
  function many(id, c) {
    const a = inOrder(over(id)).filter(x => App.chapOf(x) === c), dir = new Set(G.rev[id] || []), li = x => `<li><a href="#why-${x}"><b>${T(x)}</b><span>${dir.has(x) ? '直接用到它' : el(x) ? `往下 ${el(x)} 层` : STOP[N[x].k][0]}</span></a></li>`, d = a.filter(x => dir.has(x)), r = a.filter(x => !dir.has(x));
    const s = App.sheet({ title: `${App.CH[c].short}里靠它的 ${a.length} 站`, cls: 'whysheet', body: `${d.length ? `<ul class="list">${d.map(li).join('')}</ul>` : ''}${r.length ? `<h3>隔了几层的</h3><ul class="list">${r.map(li).join('')}</ul>` : ''}` }); s.body.addEventListener('click', e => { if (e.target.closest('a')) s.close(); });
  }

  /* ---------- 接链 ---------- */
  const stat = () => Object.assign({ r: 0, t: 0, s: 0, b: 0 }, LS.get('hx-quiz', {})), SC = [['core', '主干站'], ['done', '我读过的'], ['all', '全书']], scope = () => { const v = LS.get('hx-quiz-scope', 'core'); return SC.some(x => x[0] === v) ? v : 'core'; };
  const pool = k => G.order.filter(x => el(x) >= 2 && (k === 'core' ? N[x].tier === 'core' : k === 'done' ? App.done.has(x) : true));
  function make(top) {
    const from = top ? [top] : pool(scope()); if (!from.length) return null; let best = null;
    for (let t = 0; t < 160; t++) {
      const c = [from[rnd(from.length)]]; while (el(c[c.length - 1]) && c.length < 7) { const d = deps(c[c.length - 1]); c.push(d[rnd(d.length)]); }
      if (el(c[c.length - 1]) || c.length < 3) continue; if (c.length >= 4 && c.length <= 5) { best = c; break; } if (!best || Math.abs(c.length - 4.5) < Math.abs(best.length - 4.5)) best = c;
    }
    if (!best) return null; const t = best[0], a = best.slice(1).reverse(), all = under(t), k = App.chapOf(t);
    // 多放一站混进来：同一章里、和这条链上哪一站都没有直接关系的
    const odd = r => G.order.filter(x => !best.includes(x) && !all.has(x) && !over(t).has(x) && N[x].tier !== 'extra' && Math.abs(App.chapOf(x) - k) <= r && !best.some(y => deps(y).includes(x) || deps(x).includes(y))), o = odd(0).length ? odd(0) : odd(2);
    return { top: t, chain: a, opts: mixUp(a.concat(o.length ? [o[rnd(o.length)]] : [])), pick: a.map(() => null), done: 0, cnt: 0 };
  }
  const okW = w => w && N[w.top] && Array.isArray(w.chain) && Array.isArray(w.opts) && Array.isArray(w.pick) && w.pick.length === w.chain.length && w.chain.concat(w.opts).every(x => N[x]) && w.pick.every(x => !x || N[x]);
  const link = (w, i) => { const u = i + 1 < w.pick.length ? w.pick[i + 1] : w.top; return w.pick[i] && u && deps(u).includes(w.pick[i]); };
  let askTop = null;
  function wire(id) {
    askTop = id; let note = ''; const keep = okW(S.w) && (!id || S.w.top === id) && !(S.w.done === 2 && !id && 0);
    if (!keep) { let w = make(id); if (!w && id) { note = `“${App.plain(N[id].t)}”离地基太近，接不成链，换了一条。`; w = make(null); } S.w = w; save(); }
    wirePut(note); if (!W) data().then(() => { if (view === 'wire') wirePut(note, 1); });
  }
  function wirePut(note) {
    const w = S.w, q = stat(), sc = scope(), seg = `<div class="seg" role="radiogroup" aria-label="出题范围">${SC.map(([k, t]) => `<button type="button" role="radio" aria-checked="${k === sc}" data-sc="${k}">${t}</button>`).join('')}</div>`;
    if (!w) { body.innerHTML = `<section class="wire none"><p>你读过的站还接不出一条链。去书里读几站，点“读过了”，或者把范围换成主干站。</p>${seg}</section>`; return; }
    const n = w.pick.length, full = w.pick.every(Boolean), nxt = w.pick.indexOf(null), used = new Set(w.pick), row = i => {
      const x = w.pick[i], u = i + 1 < n ? w.pick[i + 1] : w.top, ok = link(w, i), by = u && x && y(u).by && y(u).by[x];
      return `<li class="${x ? 'on' : i === nxt ? 'nx' : ''}">${x ? `<button type="button" data-off="${i}"${w.done ? ' disabled' : ''}><span class="t">${T(x)}</span>${w.done ? `<span class="r">${ok ? `上面一站靠它${by ? '：' + txt(by) : ''}` : `“${short(u)}”没有直接用到它`}</span>` : ''}</button>${w.done ? `<canvas class="mk" data-mk="${ok ? 'check' : 'cross'}" role="img" aria-label="${ok ? '接对' : '接错'}"></canvas>` : ''}` : `<span class="hole">${i === nxt ? (i ? '接着放上面这一站' : '先放最靠地基的一站') : ''}</span>`}</li>`;
    };
    const good = w.done && w.pick.every((x, i) => link(w, i));
    body.innerHTML = `<section class="wire"><p class="k">${esc(note || '从地基往上接，每一站都要被它上面那一站直接用到。混进了一站用不上的。')}</p><div class="shaft"><canvas class="col" aria-hidden="true"></canvas><header><p class="k">要接到的结论</p><h2>${T(w.top)}</h2></header><ol>${w.pick.map((x, i) => row(n - 1 - i)).join('')}</ol><footer class="bed"><canvas aria-hidden="true"></canvas><p>${w.done ? (good ? '整条都接上了，从地基能一步步走到结论。' : '画叉的地方断了，拆下来重接。') : '地基：定律、定义、借来的结论、经验规则'}</p></footer></div>
      ${w.done ? `<p class="row act">${good ? '<button class="stamp" type="button" data-new>再接一条</button>' : '<button class="stamp" type="button" data-fix>拆掉断的</button><button class="box-b" type="button" data-ans>看答案</button>'}<a class="txt" href="#why-${w.top}">从结论往下问</a></p>` : `<div class="tiles">${w.opts.map(x => `<button type="button" class="opt" data-put="${x}"${used.has(x) ? ' disabled' : ''}>${T(x)}</button>`).join('')}</div><p class="row act"><button class="stamp" type="button" data-check${full ? '' : ' disabled'}>校验</button><button class="txt" type="button" data-new>换一条</button></p>`}
      ${seg}<p class="dim rec">${q.t ? `做过 ${q.t} 题，对 ${q.r} 题，连对 ${q.s} 题，最多连对 ${q.b} 题` : '还没有做过。第一次校验的结果会记下来。'}</p></section>`;
    if (window.renderMathInElement) App.texNow(body); drawWire(); marks(body);
  }
  function drawWire() {
    const s = $('.shaft', body); if (!s) return; const w = s.clientWidth, hd = $('header', s), col = hd.offsetLeft, bd = $('.bed', s), n = S.w.pick.length, bedY = bd.offsetTop, yb = hd.offsetTop + hd.offsetHeight, g = Ink.fit($('.col', s), col, bedY + 2), li = $$('ol > li', s), a = [[yb, n]];
    li.forEach((l, i) => a.push([i === n - 1 ? bedY : l.offsetTop + l.offsetHeight, n - 1 - i])); const x = col * .5;
    Ink.line(g, col, bedY, g => {
      strata(g, 0, col - 3, a, { top: 0 }); g.fillStyle = Ink.css(Ink.C.ink); Ink.pen(g, P().M(0, yb).L(col, yb), { w: 2.4, seed: 7, tip: [0, 0] }); Ink.pen(g, P().M(col - 2.5, yb).L(col - 2.5, bedY + 2), { w: 2, seed: 12, tip: [0, 0], wob: .5 });
      li.forEach((l, i) => { const b = l.offsetTop + l.offsetHeight - 5; Ink.pen(g, P().M(col - 20, b + 1).L(col, b), { w: 2.4, seed: 30 + i, tip: [3, 0] }); });
      // 接上的地方是一截实心的钢管，没接的地方空着；校验后断口画开
      const seg = (y0, y1, ok) => { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(x - 10, y0, 20, y1 - y0); g.restore(); if (ok) { g.fillRect(x - 5, y0, 10, y1 - y0); g.fillRect(x - 8, y0 - 3, 16, 6); g.fillRect(x - 8, y1 - 3, 16, 6); } else { Ink.pen(g, P().M(x - 10, y0).L(x - 10, y1), { w: 1.4, seed: 4, tip: [0, 0] }); Ink.pen(g, P().M(x + 10, y0).L(x + 10, y1), { w: 1.4, seed: 5, tip: [0, 0] }); } };
      li.forEach((l, i) => { const k = n - 1 - i, y0 = i ? a[i][0] : yb; seg(y0, a[i + 1][0], S.w.pick[k] && (!S.w.done || link(S.w, k))); });
      Glass.area(g, P().E(x, yb - 14, 9, 9, 0, TAU)); g.fill(); g.fillRect(x - 2.5, yb - 8, 5, 10);
    }); bed($('canvas', bd), w, bd.offsetHeight, col);
  }
  function wireClick(q) {
    const w = S.w; let a;
    if ((a = q('[data-sc]'))) { LS.set('hx-quiz-scope', a.dataset.sc); S.w = make(null); save(); if (askTop) return App.go('why-wire', false); return wirePut(); }
    if (q('[data-new]')) { S.w = make(null); save(); if (askTop) App.go('why-wire', false); else { wirePut(); scrollTo(0, 0); } return; } if (!w) return;
    if ((a = q('[data-put]'))) { const i = w.pick.indexOf(null); if (i < 0 || w.pick.includes(a.dataset.put)) return; w.pick[i] = a.dataset.put; save(); wirePut(); const l = $$('.shaft li', body)[w.pick.length - 1 - i]; if (l) play(l, [{ transform: 'translateY(40px)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 160 }); return; }
    if ((a = q('[data-off]')) && !w.done) { w.pick[+a.dataset.off] = null; save(); return wirePut(); }
    if (q('[data-check]')) { if (w.done || !w.pick.every(Boolean)) return; w.done = 1; const ok = w.pick.every((x, i) => link(w, i)); if (!w.cnt) { w.cnt = 1; const s = stat(); s.t++; if (ok) { s.r++; s.s++; s.b = Math.max(s.b, s.s); } else s.s = 0; LS.set('hx-quiz', s); } save(); return wirePut(); }
    if (q('[data-fix]')) { w.pick = w.pick.map((x, i) => link(w, i) ? x : null); w.done = 0; save(); return wirePut(); }
    if (q('[data-ans]')) { w.pick = w.chain.slice(); w.done = 2; save(); return wirePut(); }
  }

  /* ---------- 入口：十二章各一口井，井口有多高就要问多少层 ---------- */
  // 每章最值得追的：离地基越远越好，主干站优先，用到的定律多的优先
  let TOP = null; const tops = () => TOP || (TOP = App.CH.filter(c => c.n).map(c => ({ c, a: G.order.filter(x => App.chapOf(x) === c.n && (N[x].tier === 'core' || N[x].tier === 'main') && el(x) > 1).map(x => [x, el(x) * 10 + (N[x].tier === 'core' ? 15 : 0) + chain(x).laws.length]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]) })));
  let alt = 0;
  function pick(bad) {
    const wrong = [], seen = new Set(); for (const q of App.learn.wrong()) { const m = App.learn.index[q], x = m && m.n.find(y => N[y] && el(y)); if (!x || seen.has(x)) continue; seen.add(x); wrong.push(x); if (wrong.length === 3) break; }
    const rd = [...App.done].filter(x => N[x]), last = rd.length ? App.chapOf(rd[rd.length - 1]) : 1, fresh = G.order.filter(x => !App.done.has(x) && !App.learn.node(x) && N[x].tier === 'core' && el(x) >= 2 && !seen.has(x)), un = fresh.filter(x => App.chapOf(x) >= last).concat(fresh).slice(0, 2), t = S.t[S.t.length - 1], gs = Object.values(S.g), q = stat();
    const li = (x, s) => `<li><a class="ledge" href="#why-${x}" data-id="${x}"><span class="t">${T(x)}</span><span class="r">${s}</span><em>${el(x) ? `往下 ${el(x)} 层` : STOP[N[x].k][0]}</em></a></li>`;
    body.innerHTML = `<section class="pick">${bad ? '<p class="k">地址里的那一站书里没有，从下面挑一个。</p>' : ''}<p class="k">选一章，看一个结论。从它往下，一层一层问它靠什么成立，问到实验定律和定义为止。</p><div class="land12" role="slider" tabindex="0" aria-label="挑一章" aria-valuemin="1" aria-valuemax="12"><canvas aria-hidden="true"></canvas><div class="nm" aria-hidden="true">${tops().map(o => `<span>${o.c.short}</span>`).join('')}</div></div><div class="sel"></div>
      ${t && S.t.length > 1 && el(t) ? `<h3>接着上次问</h3><ol>${li(t, `从“${short(S.t[0])}”下来，问了 ${S.t.length - 1} 层`)}</ol>` : ''}<h3>答错过的</h3>${wrong.length ? `<ol>${wrong.map(x => li(x, `${esc(App.title(N[x].s).replace(/^0 /, '').split('：')[0])}，看看是哪一层没踩实`)).join('')}</ol>` : '<p class="dim">还没有答错的题。刷题时错了，那一站会出现在这里。</p>'}${un.length ? `<h3>没读过的</h3><ol>${un.map(x => li(x, esc(App.title(N[x].s).replace(/^0 /, '')))).join('')}</ol>` : ''}
      <h3>换个玩法</h3><ol><li><a class="ledge" href="#why-wire"><span class="t">接链</span><span class="r">给一个结论和打乱的几站，从地基接上去</span><em>${q.t ? `对过 ${q.r} 题` : '还没试过'}</em></a></li><li><a class="ledge" href="#why-up"><span class="t">从定律往上看</span><span class="r">一条实验定律撑起了书里多少结论</span><em>${G.order.filter(isLaw).length} 条</em></a></li></ol>${gs.length ? `<p class="dim">你猜过 ${gs.length} 站的依据，全猜中 ${gs.filter(x => x[0] === x[1] && !x[2]).length} 站。</p>` : ''}</section>`;
    alt = 0; const L = $('.land12', body), aim = e => { const r = L.getBoundingClientRect(); choose(Math.max(1, Math.min(12, 1 + Math.floor((e.clientX - r.left) / r.width * 12)))); };
    let down = 0; L.addEventListener('pointerdown', e => { down = 1; aim(e); }); L.addEventListener('pointermove', e => { if (down && e.buttons) aim(e); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => L.addEventListener(k, () => { down = 0; }));
    L.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); choose(Math.max(1, Math.min(12, S.p + d))); } if (e.key === 'Enter') App.go('why-' + sel()); });
    if (!(S.p >= 1 && S.p <= 12)) S.p = 7; show(); drawPick(); if (!W) data().then(() => { if (view === 'pick') show(); });
  }
  const sel = () => { const a = tops()[S.p - 1].a; return a[alt % a.length]; };
  function choose(n) { if (n === S.p) return; S.p = n; alt = 0; save(); show(); drawPick(); }
  function show() {
    const x = sel(), b = $('.sel', body), L = $('.land12', body); if (!b) return; L.setAttribute('aria-valuenow', S.p); L.setAttribute('aria-valuetext', `${App.CH[S.p].short}，${N[x].t}，往下要问 ${el(x)} 层`);
    b.innerHTML = `<p class="k">第 ${S.p} 章 ${App.CH[S.p].short}，往下要问 ${el(x)} 层</p><h2>${T(x)}</h2><p class="ask">${y(x).ask ? txt(y(x).ask) : ''}</p><p class="row"><a class="stamp" href="#why-${x}">从这里往下问</a>${tops()[S.p - 1].a.length > 1 ? '<button class="txt" type="button" data-alt>这章换一个</button>' : ''}</p>`; if (window.renderMathInElement) App.texNow(b);
  }
  function pickClick(q) { if (q('[data-alt]')) { alt++; show(); drawPick(); } }
  let pj = 0;
  function drawPick() { cancelAnimationFrame(pj); pj = requestAnimationFrame(paintPick); }
  function paintPick() {
    const L = $('.land12', body); if (!L || view !== 'pick') return; const w = L.clientWidth, h = 236, n = 12, cw = w / n, bedY = h - 26, u = Math.min(13.2, (bedY - 38) / 13), g = Ink.fit($('canvas', L), w, h), O = tops().map((o, i) => el(i === S.p - 1 ? sel() : o.a[0])), Y = i => bedY - O[i] * u, s = S.p - 1;
    // 地表：各章井口的高度连成一道山脊
    const land = []; for (let x = 0; x <= w; x += 4) { const p = x / cw - .5, i = Math.max(0, Math.min(n - 1, Math.floor(p))), j = Math.min(n - 1, i + 1), f = Math.max(0, Math.min(1, (p - i - .22) / .56)), t = f * f * (3 - 2 * f); land.push([x, Y(i) + (Y(j) - Y(i)) * t + Glass.noise(x / 13, 3) * 1.1]); }
    Ink.line(g, w, h, g => {
      g.save(); g.beginPath(); g.moveTo(0, bedY); land.forEach(p => g.lineTo(...p)); g.lineTo(w, bedY); g.closePath(); g.clip(); strata(g, 0, w, [[bedY - 14 * u, 14], [bedY, 0]], { wave: 1.6, a: Ink.dark ? .34 : .5 }); g.restore();
      g.fillStyle = Ink.css(Ink.C.ink); Ink.pen(g, land, { w: 2.6, seed: 4, tip: [0, 0] });
      for (let i = 0; i < n; i++) { const x = (i + .5) * cw, y0 = Y(i), r = i === s ? 6 : 3.4; g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(x - r, y0 - 1, r * 2, bedY - y0 + 1); g.restore(); if (i === s) g.fillRect(x - 2.5, y0 - 4, 5, bedY - y0 + 4); Ink.pen(g, P().M(x - r, y0).L(x - r, bedY), { w: i === s ? 1.8 : 1.1, seed: 6 + i, tip: [0, 0] }); Ink.pen(g, P().M(x + r, y0).L(x + r, bedY), { w: i === s ? 1.8 : 1.1, seed: 26 + i, tip: [0, 0] }); }
      const x = (s + .5) * cw, y0 = Y(s), t = y0 - 30; Ink.pen(g, P().M(x - 12, y0).L(x - 1, t), { w: 1.9, seed: 2 }); Ink.pen(g, P().M(x + 12, y0).L(x + 1, t), { w: 1.9, seed: 3 }); Ink.pen(g, P().M(x - 8, y0 - 11).L(x + 8, y0 - 11), { w: 1, seed: 5 }); Ink.pen(g, P().M(x - 4.4, y0 - 20).L(x + 4.4, y0 - 20), { w: 1, seed: 5 });
    });
    g.fillStyle = Ink.css(Ink.C.slab); g.fillRect(0, bedY, w, h - bedY); Ink.line(g, w, h, g => { g.fillStyle = Ink.css(Ink.C.ink); Ink.pen(g, P().M(-3, bedY + 1).L(w + 3, bedY + 1), { w: 2.4, seed: 8, tip: [0, 0] }); });
    g.fillStyle = Ink.css(Ink.C.on); g.font = `400 14px ${getComputedStyle(document.documentElement).getPropertyValue('--kai')}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('地基：实验定律、定义和约定', w / 2, bedY + 14); $$('.nm span', L).forEach((e, i) => e.classList.toggle('on', i === s));
  }
})();
