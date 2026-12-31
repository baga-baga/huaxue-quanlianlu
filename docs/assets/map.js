/* map.js：依赖图。一张贴在墙上的大图，画在画布上；这里只管排版、上墨和手势，页面上的按钮在 refs.js。
   Wall.view(host, {pick(id), move(V)}) 得到一张图：
     fit() fly({x,y,s}) to(id, s) show(ids) chap(n|null) select(id|null) state(V) resize() repaint() stop()
   坐标：世界坐标是图纸上的点；V = {x, y, s}，屏幕上的 (0,0) 对着图纸的 (x,y)，s 是放大倍数。
   拖动和缩放时只挪已经画好的画布（交给合成器），停下来再按新的倍数重画；重画切成小段，不占住手指。 */
(function () {
  'use strict';
  const { G, clamp } = App, ROW = 34, COL = 206, LEFT = 128, RUN = 11, HEAD = 74, TAU = Math.PI * 2;
  const still = () => { const s = Ink.still; return !!(s && (s.matches === undefined ? s : s.matches)); };
  const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  /* ---------- 依赖：每站的来路，和去掉绕远的边以后剩下的直接依赖 ---------- */
  const up = Object.create(null), near = Object.create(null);
  G.order.forEach(id => {
    const d = (G.nodes[id].d || []).filter(a => G.nodes[a]), s = new Set(d); d.forEach(a => up[a] && up[a].forEach(x => s.add(x))); up[id] = s;
    near[id] = d.filter(a => !d.some(b => b !== a && up[b] && up[b].has(a)));   // a 已经在 b 的来路上，就不必再连一条
  });
  const roots = id => { const s = up[id]; return s.size ? [...s].filter(x => !up[x].size) : [id]; };

  /* ---------- 排版 ----------
     一章一条线，从左上角的地基引出来，成束往右走，走到自己那一列拐下去；太长的章分成两股。tall 时排两层 */
  const secH = s => (s.nodes.length + 1.45) * ROW;
  function legs(c) {
    const S = c.secs, tot = S.reduce((a, s) => a + secH(s), 0); if (tot < 46 * ROW) return [S];
    let best = 1, bv = 1e9, a = 0; S.forEach((s, i) => { a += secH(s); const v = Math.max(a, tot - a); if (i < S.length - 1 && v < bv) { bv = v; best = i + 1; } }); return [S.slice(0, best), S.slice(best)];
  }
  const memo = {};
  function layout(tall) {
    const key = tall ? 't' : 'w'; if (memo[key]) return memo[key];
    const tiers = tall ? [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11, 12]] : [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]], P = Object.create(null), lines = [], heads = [], chaps = [], list = [];
    const put = (id, x, y, leg) => { const p = P[id] = { id, x, y, leg, i: list.length, t: App.plain(G.nodes[id].t), core: G.nodes[id].tier === 'core', ch: leg ? leg.n : 0 }; list.push(p); };
    G.sections[0].nodes.forEach((id, i) => put(id, 76, 92 + i * 32, null));
    let y0 = 156, W = 0, cols = [], title = null;
    tiers.forEach((T, k) => {
      const n = T.length, y1 = y0 + n * RUN + HEAD; let c = 0, H = 0;
      T.forEach((ch, i) => {
        const C = App.CH[ch], by = y0 + (n - 1 - i) * RUN; let first = null;
        legs(C).forEach((S, j) => {
          const x = LEFT + c * COL + 40, leg = { n: ch, j, x, y1, secs: S.map(s => s.id) }; let y = y1; cols.push(leg);
          S.forEach(s => { y += ROW * .75; heads.push({ s, x, y: y - 4, leg }); y += ROW * .7; s.nodes.forEach(id => { put(id, x, y, leg); y += ROW; }); }); leg.y2 = y - ROW + 16; H = Math.max(H, y);
          const r = 16 + (n - 1 - i) * 2, p = [];
          if (j) p.push([first - r, by]); else if (k) { const vx = 48 + i * RUN * .8; p.push([vx, 186], [vx, by - r]); corner(p, vx, by - r, vx, by, vx + r, by); } else p.push([104, by]);
          p.push([x - r, by]); corner(p, x - r, by, x, by, x, by + r); p.push([x, leg.y2]); lines.push({ n: ch, leg, p }); if (first == null) first = x; c++;
        });
        chaps.push({ n: ch, x: first, y: y1 - 26, x2: LEFT + (c - 1) * COL + 40, y1 });
      });
      if (!k) title = { x: LEFT + c * COL + 86, y: y1 - 40, c }; W = Math.max(W, c); y0 = H + 70;
    });
    if (title.c >= W) W = title.c + 1; const L = { P, list, lines, heads, chaps, cols, title, tall, W: LEFT + W * COL + 74, H: y0 + 6 };
    lines.forEach((l, i) => { l.path = rough(l.p, i + 3, .5); });
    L.frame = [rough([[14, 14], [L.W - 14, 14], [L.W - 14, L.H - 14], [14, L.H - 14], [14, 14]], 41, .9), rough([[23, 23], [L.W - 23, 23], [L.W - 23, L.H - 23], [23, L.H - 23], [23, 23]], 47, .5)];
    // 横着铺的时候十二条线一起从器皿右壁出去，器皿就高一些
    const b = tall ? 186 : 312; L.pot = rough([[38, 66], [38, b - 10], [44, b], [108, b], [114, b - 10], [114, 66]], 53, .6); L.lip = rough([[31, 66], [121, 66]], 54, .5); L.liq = new Path2D(`M39 78L113 78L113 ${b - 10}L108 ${b - 1}L44 ${b - 1}L39 ${b - 10}Z`);
    L.edges = []; G.order.forEach(b => near[b].forEach(a => { const p = P[a], q = P[b], same = p.leg && p.leg === q.leg; L.edges.push({ a, b, same, path: wire(p, q, same) }); }));
    return memo[key] = L;
  }
  function corner(p, x0, y0, cx, cy, x1, y1) { for (let i = 1; i <= 6; i++) { const t = i / 6, u = 1 - t; p.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]); } }
  // 手画的折线：沿线加一点抖
  function rough(pts, seed, amp) {
    const o = new Path2D(); let s = 0; o.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(d / 9)), nx = -(y1 - y0) / (d || 1), ny = (x1 - x0) / (d || 1); for (let k = 1; k <= n; k++) { const t = k / n, j = k === n && i === pts.length - 1 ? 0 : amp * Glass.noise((s + d * t) / 34, seed); o.lineTo(x0 + (x1 - x0) * t + nx * j, y0 + (y1 - y0) * t + ny * j); } s += d; }
    return o;
  }
  function wire(p, q, same) {
    const o = new Path2D(); o.moveTo(p.x, p.y);
    if (same) { const d = Math.abs(q.y - p.y), b = Math.min(28, 7 + d * .09); o.bezierCurveTo(p.x - b * 1.33, p.y + Math.min(26, d * .3), q.x - b * 1.33, q.y - Math.min(26, d * .3), q.x, q.y); }
    else { const dx = q.x - p.x; Math.abs(dx) < 60 ? o.bezierCurveTo(p.x - 54, p.y + 60, q.x - 54, q.y - 60, q.x, q.y) : o.bezierCurveTo(p.x + dx * .5, p.y, q.x - dx * .5, q.y, q.x, q.y); }
    return o;
  }

  /* ---------- 站的圈：几种手画的样子，画一次反复用 ---------- */
  const ring = (seed, r, w) => { const o = new Path2D(), a = [], b = []; for (let i = 0; i <= 28; i++) { const t = i / 28 * TAU, k = r + .06 * Glass.noise(i / 5, seed) * r, h = w * (1 + .35 * Math.sin(t + seed)); a.push([Math.cos(t) * (k + h), Math.sin(t) * (k + h)]); b.push([Math.cos(t) * (k - h), Math.sin(t) * (k - h)]); } a.forEach((p, i) => i ? o.lineTo(p[0], p[1]) : o.moveTo(p[0], p[1])); o.closePath(); b.reverse().forEach((p, i) => i ? o.lineTo(p[0], p[1]) : o.moveTo(p[0], p[1])); o.closePath(); return o; };
  const disc = seed => { const o = new Path2D(); for (let i = 0; i <= 24; i++) { const t = i / 24 * TAU, k = 1.12 + .07 * Glass.noise(i / 4, seed); i ? o.lineTo(Math.cos(t) * k, Math.sin(t) * k) : o.moveTo(Math.cos(t) * k, Math.sin(t) * k); } o.closePath(); return o; };
  const RING = [1, 2, 3, 4].map(i => ring(i, 1, .15)), DISC = [5, 6, 7].map(disc), RED = [8, 9, 10].map(i => ring(i, 1.78, .16)), BIG = ring(12, 2.1, .13);

  /* ---------- 字 ---------- */
  const wide = c => /[\u2e80-\uffef—…“”]/.test(c) ? 1 : /[A-ZΔΠΩmw%]/.test(c) ? .68 : /[\u2070-\u209f\u00b2\u00b3\u00b9'′.,:|()\[\] il]/.test(c) ? .36 : .54;
  const NOHEAD = /[，。、；：？）」』》”’₀-₉⁰-⁹⁺⁻⊖°²³¹]/, wrapped = new Map();
  function wrap(t, em, n) {
    const k = t + '|' + n + '|' + (em * 2 | 0); let r = wrapped.get(k); if (r) return r; em = (em * 2 | 0) / 2; r = []; const cs = Array.from(t); let i = 0;
    while (i < cs.length && r.length < n) {
      const last = r.length === n - 1; let w = 0, j = i; while (j < cs.length && w + wide(cs[j]) <= em) w += wide(cs[j++]);
      if (j < cs.length && last) { while (j > i + 1 && w > em - 1) w -= wide(cs[--j]); r.push(cs.slice(i, j).join('') + '…'); i = cs.length; break; }
      if (j < cs.length) { let b = j; const word = c => c && /[A-Za-z0-9₀-₉⁰-⁹⁺⁻′'()\[\]−-]/.test(c); while (b > i + 2 && (NOHEAD.test(cs[b]) || word(cs[b]) && word(cs[b - 1]))) b--; if (b > i + em * .45) j = b; }
      r.push(cs.slice(i, Math.max(j, i + 1)).join('').trim()); i = Math.max(j, i + 1);
    }
    if (wrapped.size > 4000) wrapped.clear(); wrapped.set(k, r); return r;
  }
  // 章的颜色照着那瓶溶液；黑板上深色看不见，换成同一种颜色的粉笔
  const tone = n => { let c = Ink.hex(App.CH[n].col); if (!Ink.dark) return c; const lum = c => (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / 255; for (let i = 0; i < 12 && lum(c) < .46; i++) c = c.map(v => v + (255 - v) * .12); return c; };

  /* ---------- 一张图 ---------- */
  function view(host, o) {
    let L, W = 0, H = 0, V = { x: 0, y: 0, s: .2 }, R = null, front = mk(), back = mk(), job = null, raf = 0, sel = null, path = null, chap = null, flag = null, word = '', on = false, soon = 0, fresh = true;
    let stat = Object.create(null);
    function mk() { const c = document.createElement('canvas'); c.className = 'wallcv'; c.setAttribute('aria-hidden', 'true'); c.style.visibility = 'hidden'; host.append(c); return c; }
    const min = () => Math.min((W - 8) / L.W, (H - 8 - (o.foot ? o.foot() : 0)) / L.H), max = 2.6;
    function hold(v) {   // 不让图纸跑出去
      v.s = clamp(v.s, min(), max); const w = W / v.s, h = H / v.s, ox = 56 / v.s, foot = (o.foot ? o.foot() : 0) / v.s;
      v.x = L.W < w - 1 ? (L.W - w) / 2 : clamp(v.x, -ox * .4, L.W - w + ox * .4); v.y = L.H + foot < h ? (L.H + foot - h) / 2 : clamp(v.y, -ox * .4, L.H - h + foot + ox * .4); return v;
    }
    function place() { if (!R) return; const k = V.s / R.s; front.style.transform = `translate(${(R.x - R.mx / R.s - V.x) * V.s}px,${(R.y - R.my / R.s - V.y) * V.s}px) scale(${k})`; o.move && o.move(V); }
    const covered = () => { if (!R) return false; const ax = R.x - R.mx / R.s, ay = R.y - R.my / R.s, bx = ax + R.cw / R.s, by = ay + R.ch / R.s, x0 = Math.max(V.x, 0), y0 = Math.max(V.y, 0), x1 = Math.min(V.x + W / V.s, L.W), y1 = Math.min(V.y + H / V.s, L.H); return x0 >= ax - 1 && y0 >= ay - 1 && x1 <= bx + 1 && y1 <= by + 1; };
    const moved = () => !R || R.stale || Math.abs(R.s / V.s - 1) > .02 || !covered();

    /* 重画：画到背面那张上，画完再换过来 */
    function paint(now) {
      if (!on || !W || !H) return; clearTimeout(soon); soon = 0; const wd = W * H > 5e5, mx = Math.round(W * (wd ? .18 : .34)), my = Math.round(H * (wd ? .18 : .3)), dpr = Math.min(window.devicePixelRatio || 1, wd ? 2 : 2.25);
      const r = { x: V.x, y: V.y, s: V.s, mx, my, cw: W + 2 * mx, ch: H + 2 * my }, pw = Math.round(r.cw * dpr), ph = Math.round(r.ch * dpr); if (back.width !== pw || back.height !== ph) { back.width = pw; back.height = ph; back.style.width = r.cw + 'px'; back.style.height = r.ch + 'px'; }
      const g = back.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, pw, ph); g.setTransform(dpr * r.s, 0, 0, dpr * r.s, (r.mx - r.x * r.s) * dpr, (r.my - r.y * r.s) * dpr);
      job = { r, it: draw(g, r, dpr) }; if (now) run(1e9); else kick();
    }
    function run(ms) { const t = performance.now(), j = job; if (!j) return; let d; do d = j.it.next().done; while (!d && performance.now() - t < ms); if (!d) return; job = null; R = j.r; const c = front; front = back; back = c; front.style.visibility = 'visible'; back.style.visibility = 'hidden'; place(); }
    let mot = null; const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    function tick(t) { raf = 0; if (!on) return; if (mot) mot(t); if (job) run(mot || touch.size ? 6 : 11); if (mot || job) kick(); }
    const later = ms => { clearTimeout(soon); soon = setTimeout(() => { soon = 0; if (moved()) paint(); }, ms); };
    function shift() { hold(V); place(); if (!covered() && !job) paint(); later(110); }

    function* draw(g, r, dpr) {
      const C = Ink.C, s = r.s, ink = css(C.ink), x0 = r.x - r.mx / s, y0 = r.y - r.my / s, x1 = x0 + r.cw / s, y1 = y0 + r.ch / s, seen = (x, y, a = 0, b = 0) => x > x0 - 30 - a && x < x1 + 30 && y > y0 - 30 && y < y1 + 30 + b, lw = clamp(2.3 / s, 6, 10), hair = 1 / s, only = chap, inSel = path;
      const dim = p => only != null && p.ch !== only && !(inSel && inSel.has(p.id)) ? .1 : inSel && !inSel.has(p.id) ? .17 : 1;
      g.lineCap = 'round'; g.lineJoin = 'round';
      // 图纸的边和四角的胶带
      g.strokeStyle = ink; g.lineWidth = Math.max(2, 1.6 * hair); g.stroke(L.frame[0]); g.lineWidth = Math.max(.9, .7 * hair); g.stroke(L.frame[1]);
      for (const [x, y, a] of [[14, 14, -.72], [L.W - 14, 14, .72], [L.W - 14, L.H - 14, -.72], [14, L.H - 14, .72]]) if (seen(x, y, 60, 60)) { g.save(); g.translate(x, y); g.rotate(a); const q = Math.max(1, .5 / s); g.scale(q, q); g.fillStyle = css(C.paper); g.fillRect(-26, -9, 52, 18); g.fillStyle = css(C.ink2, .16); g.fillRect(-26, -9, 52, 18); g.strokeStyle = css(C.ink); g.lineWidth = 1.1; g.beginPath(); g.moveTo(-26, -9); g.lineTo(26, -9); for (let i = 0; i < 6; i++) g.lineTo(26 + (i % 2 ? 0 : 2.4), -6 + i * 3); g.lineTo(26, 9); g.lineTo(-26, 9); for (let i = 0; i < 6; i++) g.lineTo(-26 - (i % 2 ? 0 : 2.4), 6 - i * 3); g.closePath(); g.stroke(); g.restore(); }
      yield;
      // 十二条线
      for (const l of L.lines) { const p = l.p; let ax = 1e9, bx = -1e9, ay = 1e9, by = -1e9; for (const q of p) { ax = Math.min(ax, q[0]); bx = Math.max(bx, q[0]); ay = Math.min(ay, q[1]); by = Math.max(by, q[1]); } if (bx < x0 || ax > x1 || by < y0 || ay > y1) continue; g.globalAlpha = only != null && l.n !== only ? .13 : inSel ? .34 : 1; g.strokeStyle = css(tone(l.n)); g.lineWidth = lw; g.stroke(l.path); }
      g.globalAlpha = 1; yield;
      // 地基是一只盛水的器皿，十二条线都从它引出来
      if (seen(76, 126, 80, 80)) { g.globalAlpha = only ? .3 : 1; g.fillStyle = css(C.paper); g.fill(L.liq); g.fillStyle = css(tone(0), Ink.dark ? .3 : 1); g.fill(L.liq); g.strokeStyle = ink; g.lineWidth = Math.max(2.4, 1.3 * hair); g.stroke(L.pot); g.lineWidth = Math.max(4, 1.8 * hair); g.stroke(L.lip); g.globalAlpha = 1; }
      // 平时只画同一股线里的依赖；选中一站，画它的整条来路
      const rowPx = ROW * s, fs = clamp(14 * s, 13, 25), em = 162 * s / fs, nl = em < 5 ? 0 : rowPx >= 27 ? 2 : rowPx >= 15 ? 1 : 0;
      if (!inSel && nl) { g.strokeStyle = css(C.ink2, .5); g.lineWidth = Math.max(.9, .8 * hair); let k = 0; for (const e of L.edges) { if (!e.same || only != null && L.P[e.a].ch !== only) continue; const p = L.P[e.a], q = L.P[e.b]; if (p.x < x0 || p.x > x1 + 40 || q.y < y0 || p.y > y1) continue; g.stroke(e.path); if (++k % 20 === 0) yield; } }
      if (inSel) { g.strokeStyle = ink; let k = 0; for (const e of L.edges) { if (!inSel.has(e.b) || !inSel.has(e.a)) continue; const p = L.P[e.a], q = L.P[e.b]; if (Math.max(p.x, q.x) + 80 < x0 || Math.min(p.x, q.x) - 80 > x1 || Math.max(p.y, q.y) < y0 || Math.min(p.y, q.y) > y1) continue; g.lineWidth = e.b === sel ? Math.max(3, 2.3 * hair) : Math.max(1.7, 1.25 * hair); g.stroke(e.path); if (++k % 12 === 0) yield; } }
      yield;
      // 站
      const rad = clamp(1.75 / s, 5.6, 8.4); let k = 0;
      for (const p of L.list) {
        if (!seen(p.x, p.y)) continue; const st = stat[p.id] || 0, a = dim(p), q = rad * (p.core ? 1.18 : .95); g.save(); g.translate(p.x, p.y); g.scale(q, q); g.fillStyle = css(C.paper); g.fill(DISC[p.i % 3]); g.globalAlpha = a; g.fillStyle = ink; st & 1 ? g.fill(DISC[p.i % 3]) : g.fill(RING[p.i % 4]);
        if (st & 2) { g.fillStyle = css(C.red); g.fill(RED[p.i % 3]); } if (p.id === sel) { g.globalAlpha = 1; g.fillStyle = ink; g.fill(BIG); } g.restore(); if (++k % 24 === 0) yield;
      }
      g.globalAlpha = 1; yield;
      // 黑板上：线和圈磨出粉笔颗粒，字留着清楚
      if (Ink.dark) { g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0); Glass.layer(g, { x: 0, y: 0, w: r.cw, h: r.ch }, 'soft', () => { }, true); g.restore(); yield; }
      // 字：站名、节名
      g.textBaseline = 'middle'; g.textAlign = 'left'; const F = fs / s, X = 14 + (rad - 5.6);
      const label = (p, bold, box) => {
        const t = !p.leg ? [p.t] : nl ? wrap(p.t, em, nl) : wrap(p.t, 9, 2); g.font = `${bold ? 700 : 400} ${F}px HxKai, "LXGW WenKai", STKaiti, KaiTi, serif`; const lh = F * 1.1, y = p.y - (t.length - 1) * lh / 2; let x = p.x + X + (p.leg ? 0 : 34);
        if (box) { const w = Math.max(...t.map(u => g.measureText(u).width)), h = t.length * lh + F * .3; g.fillStyle = ink; g.fillRect(x - F * .28, p.y - h / 2, w + F * .6, h); g.fillStyle = css(C.paper); }
        else if (inSel && bold) { g.strokeStyle = css(C.paper, .92); g.lineWidth = F * .3; t.forEach((u, i) => g.strokeText(u, x, y + i * lh)); g.fillStyle = ink; } else g.fillStyle = ink;
        t.forEach((u, i) => g.fillText(u, x, y + i * lh));
      };
      if (nl) {
        for (const p of L.list) { if (p.id === sel || !seen(p.x, p.y, 200)) continue; const a = dim(p), hot = inSel && inSel.has(p.id); g.globalAlpha = a < 1 ? a * 1.7 : 1; label(p, hot || !inSel && p.core); if (++k % 8 === 0) yield; }
        const hf = clamp(16 * s, 14, 28) / s, hem = 170 * s / (hf * s); for (const h of L.heads) { if (!seen(h.x, h.y, 200)) continue; g.globalAlpha = only != null && h.leg.n !== only ? .16 : inSel ? .4 : 1; g.font = `700 ${hf}px HxKai, "LXGW WenKai", STKaiti, KaiTi, serif`; g.fillStyle = ink; const t = wrap(h.s.short, hem, 1)[0]; g.fillText(t, h.x + 12, h.y); g.fillRect(h.x - 9, h.y - hair, 18, Math.max(2, 1.6 * hair)); g.fillRect(h.x + 12, h.y + hf * .68, g.measureText(t).width, Math.max(1.2, hair)); if (++k % 5 === 0) yield; }
      }
      g.globalAlpha = 1; yield;
      // 章名：远看竖着写，近看横着写
      for (const c of L.chaps) {
        if (!seen(c.x, c.y1, 300, 1700)) continue; const C1 = App.CH[c.n]; g.globalAlpha = only != null && c.n !== only ? .2 : inSel ? .45 : 1; g.fillStyle = ink;
        if (nl) { const f = clamp(24 * s, 16, 40) / s; g.font = `700 ${f}px HxKai, "LXGW WenKai", STKaiti, KaiTi, serif`; g.fillText(`${c.n} ${C1.short}`, c.x + 14, c.y); if (c.x2 !== c.x) g.fillText(`${c.n} 续`, c.x2 + 14, c.y); }
        else { const f = clamp(COL * s * .36, 14, 26) / s, x = c.x2 !== c.x ? (c.x + c.x2) / 2 : c.x + f * .95 + 6, hs = Array.from(C1.short); g.font = `700 ${f}px HxKai, "LXGW WenKai", STKaiti, KaiTi, serif`; g.textAlign = 'center'; const top = c.y1 + f * .5; g.strokeStyle = css(C.paper); g.lineWidth = f * .25; [String(c.n), ...hs].forEach((h, i) => { g.strokeText(h, x, top + i * f * 1.08); g.fillText(h, x, top + i * f * 1.08); }); g.textAlign = 'left'; }
      }
      // 图纸的题目，竖排在右上角
      { const t = L.title, f = 92; if (seen(t.x, t.y, 200, 1200)) { g.globalAlpha = inSel || only != null ? .3 : 1; g.fillStyle = ink; g.textAlign = 'center'; g.font = `700 ${f}px HxKai, "LXGW WenKai", STKaiti, KaiTi, serif`; Array.from('无机及分析化学').forEach((h, i) => g.fillText(h, t.x + 6, t.y + 40 + i * f * 1.12)); if (34 * s >= 12) { g.font = '400 34px HxKai, "LXGW WenKai", STKaiti, KaiTi, serif'; Array.from(`${G.order.length} 站，每站从哪来`.replace(/ /g, '')).forEach((h, i) => g.fillText(h, t.x - 72, t.y + 26 + i * 38)); } g.textAlign = 'left'; } }
      g.globalAlpha = 1;
      if (sel) { const p = L.P[sel]; if (seen(p.x, p.y, 200)) label(p, 1, 1); }
      // 下一步要去的站插一面小旗，word 是旗上的字
      if (flag && L.P[flag] && seen(L.P[flag].x, L.P[flag].y, 0, 60)) { const p = L.P[flag], u = 1 / s, fw = 18 + 14 * word.length, w = (p.leg && !p.leg.j ? fw : -fw) * u, d = Math.sign(w), h = 22 * u; let y = p.y - rad - 27 * u; if (s < .45 && p.leg && y < p.leg.y1 - 26 + 110 * u) y = p.leg.y1 - 34 - h; y = Math.max(y, 14 + 4 * u); g.globalAlpha = inSel && !inSel.has(flag) ? .4 : 1; g.fillStyle = ink; g.fillRect(p.x - .9 * u, y, 1.8 * u, p.y - rad - y); g.beginPath(); g.moveTo(p.x, y); g.lineTo(p.x - w, y + u); g.lineTo(p.x - w + 7 * u * d, y + h / 2); g.lineTo(p.x - w, y + h - u); g.lineTo(p.x, y + h); g.closePath(); g.fill(); g.strokeStyle = css(C.paper); g.lineWidth = u; g.stroke(); g.fillStyle = css(C.paper); g.font = `700 ${14 * u}px HxKai, "LXGW WenKai", STKaiti, KaiTi, serif`; g.textAlign = 'center'; g.fillText(word, p.x - w / 2 + 3 * u * d, y + h / 2 + u * .5); g.textAlign = 'left'; g.globalAlpha = 1; }
    }

    /* ---------- 移动 ---------- */
    function fly(v, ms = 380) {
      v = hold({ x: v.x, y: v.y, s: v.s }); mot = null; if (still() || !R || !on) { V = v; paint(true); o.settle && o.settle(V); return; }
      const a = { ...V }, ac = [a.x + W / 2 / a.s, a.y + H / 2 / a.s], bc = [v.x + W / 2 / v.s, v.y + H / 2 / v.s]; let t0 = 0;
      mot = t => { if (!t0) t0 = t; const q = clamp((t - t0) / ms), e = q < .5 ? 4 * q * q * q : 1 - Math.pow(2 - 2 * q, 3) / 2, s = a.s * Math.pow(v.s / a.s, e), m = Math.abs(v.s / a.s - 1) < .01 ? e : (1 / s - 1 / a.s) / (1 / v.s - 1 / a.s); const cx = ac[0] + (bc[0] - ac[0]) * m, cy = ac[1] + (bc[1] - ac[1]) * m; V = { s, x: cx - W / 2 / s, y: cy - H / 2 / s }; if (q >= 1) { V = v; mot = null; place(); if (moved()) paint(); o.settle && o.settle(V); } else place(); }; kick();
    }
    const centre = (x, y, s) => { const f = o.foot ? o.foot() : 0; return { s, x: x - W / 2 / s, y: y - (H - f) / 2 / s }; };
    function zoom(k, px = W / 2, py = H / 2, ms) { const s = clamp(V.s * k, min(), max), wx = V.x + px / V.s, wy = V.y + py / V.s, v = { s, x: wx - px / s, y: wy - py / s }; if (ms) fly(v, ms); else { V = v; shift(); } }

    /* ---------- 手势：一指拖，两指捏，轻点选站，松手带一点惯性 ---------- */
    const touch = new Map(); let g0 = null, tap = null, vel = [0, 0], lastT = 0, tapT = 0, tapP = null; const at = e => { const b = host.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const base = () => { const p = [...touch.values()]; if (!p.length) { g0 = null; return; } const c = p.length > 1 ? [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2] : p[0]; g0 = { c, d: p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1 : 0, wx: V.x + c[0] / V.s, wy: V.y + c[1] / V.s, s: V.s }; };
    host.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button,a,.foot')) return; mot = null; const p = at(e); touch.set(e.pointerId, p); try { host.setPointerCapture(e.pointerId); } catch (x) { } tap = touch.size === 1 ? { p, t: e.timeStamp } : null; vel = [0, 0]; lastT = e.timeStamp; base(); });
    host.addEventListener('pointermove', e => {
      if (!touch.has(e.pointerId)) return; const p = at(e), was = touch.get(e.pointerId); touch.set(e.pointerId, p); if (tap && Math.hypot(p[0] - tap.p[0], p[1] - tap.p[1]) > 8) tap = null; if (tap) return;
      const q = [...touch.values()], c = q.length > 1 ? [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2] : p; let s = V.s; if (q.length > 1 && g0.d) s = clamp(g0.s * Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) / g0.d, min(), max);
      const dt = Math.max(1, e.timeStamp - lastT); if (q.length === 1) { const f = clamp(dt / 40, .15, .7); vel = [vel[0] + ((p[0] - was[0]) / dt - vel[0]) * f, vel[1] + ((p[1] - was[1]) / dt - vel[1]) * f]; } lastT = e.timeStamp; V = { s, x: g0.wx - c[0] / s, y: g0.wy - c[1] / s }; shift();
    });
    const lift = e => {
      if (!touch.has(e.pointerId)) return; touch.delete(e.pointerId); base(); if (touch.size) { vel = [0, 0]; tap = null; return; }
      if (e.type === 'pointerup' && tap && e.timeStamp - tap.t < 600) { const p = tap.p, dbl = e.timeStamp - tapT < 320 && tapP && Math.hypot(p[0] - tapP[0], p[1] - tapP[1]) < 28; tapT = dbl ? 0 : e.timeStamp; tapP = p; tap = null; const id = hit(p); if (V.s < .6 && !(id && V.s > .5)) return zoom(1 / V.s, p[0], p[1], 340); if (id) return o.pick(id); if (dbl) return zoom(V.s > 1.5 ? .5 : 1.7, p[0], p[1], 260); return o.pick(null); }
      tap = null; if (e.type === 'pointercancel' || e.timeStamp - lastT > 70 || Math.hypot(...vel) < .12 || still()) { later(30); o.settle && o.settle(V); return; }
      let t0 = 0, v = vel.map(x => clamp(x, -4, 4)); mot = t => { const dt = t0 ? Math.min(40, t - t0) : 16; t0 = t; const x = V.x, y = V.y; V = { s: V.s, x: V.x - v[0] * dt / V.s, y: V.y - v[1] * dt / V.s }; shift(); const k = Math.pow(.9955, dt); v = [V.x === x ? 0 : v[0] * k, V.y === y ? 0 : v[1] * k]; if (Math.hypot(...v) < .03) { mot = null; later(20); o.settle && o.settle(V); } }; kick();
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(k => host.addEventListener(k, lift));
    host.addEventListener('wheel', e => { e.preventDefault(); mot = null; const p = at(e); if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { V = { s: V.s, x: V.x + (e.deltaX || e.deltaY) / V.s, y: V.y + (e.shiftKey ? 0 : e.deltaY / V.s) }; shift(); } else zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * (e.ctrlKey ? .01 : .0022)), p[0], p[1]); clearTimeout(host._w); host._w = setTimeout(() => o.settle && o.settle(V), 200); }, { passive: false });
    host.addEventListener('mousemove', e => { if (!touch.size) host.style.cursor = V.s > .5 && hit(at(e)) ? 'pointer' : 'grab'; });
    function hit([px, py]) { const x = V.x + px / V.s, y = V.y + py / V.s; let best = null, bd = 1e9; for (const p of L.list) { const dy = Math.abs(p.y - y); if (dy > ROW * .56 || x < p.x - 26 || x > p.x + (p.leg ? 172 : 190)) continue; if (dy < bd) { bd = dy; best = p.id; } } return best; }

    const api = {
      get V() { return V; }, get sel() { return sel; }, get chapter() { return chap; }, get size() { return [W, H]; }, up, roots, stat: () => stat,
      resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return false; const tall = h > w * .95, n = layout(tall), c = L && W ? { x: V.x + W / 2 / V.s, y: V.y + H / 2 / V.s } : null, same = n === L; if (same && w === W && h === H) return true; const full = !L || V.s <= min() * 1.02; L = n; W = w; H = h; R && (R.stale = 1); if (full || !same) V = hold({ x: 0, y: 0, s: 0 }); else V = hold(centre(c.x, c.y, V.s)); return true; },
      status(m, f, t) { stat = m; flag = f; word = t || '下一站'; if (R) R.stale = 1; }, on() { on = true; paint(true); }, repaint() { if (R) R.stale = 1; paint(); }, stop() { on = false; mot = null; job = null; touch.clear(); clearTimeout(soon); clearTimeout(host._w); cancelAnimationFrame(raf); raf = 0; },
      state(v) { V = hold({ x: +v.x || 0, y: +v.y || 0, s: +v.s || 0 }); if (R) R.stale = 1; }, tall: () => L === memo.t,
      fit() { fly({ x: 0, y: 0, s: 0 }); }, zoom: k => zoom(k, W / 2, H / 2, 200), at: id => L.P[id],
      to(id, s) { const p = L.P[id]; if (p) fly(centre(p.x + 60, p.y, s || Math.max(1, V.s))); },
      show(ids) { const p = ids.map(i => L.P[i]).filter(Boolean); if (!p.length) return; const x0 = Math.min(...p.map(q => q.x)) - 50, x1 = Math.max(...p.map(q => q.x)) + 190, y0 = Math.min(...p.map(q => q.y)) - 50, y1 = Math.max(...p.map(q => q.y)) + 40, f = o.foot ? o.foot() : 0; fly(centre((x0 + x1) / 2, (y0 + y1) / 2, clamp(Math.min(W / (x1 - x0), (H - f - 48) / (y1 - y0)), 0, 1.3))); },
      chap(n) { chap = n; if (R) R.stale = 1; if (n == null) return paint(); const cs = L.cols.filter(c => c.n === n); if (!cs.length) return fly({ x: 0, y: 20, s: Math.min(1, W / 390) }); const x0 = cs[0].x - 42, x1 = cs[cs.length - 1].x + 176, y0 = cs[0].y1 - 88, s = clamp(W / (x1 - x0), .5, 1.15); fly({ x: (x0 + x1) / 2 - W / 2 / s, y: y0, s }); },
      select(id) { sel = id; path = id ? new Set([...up[id], id]) : null; if (R) R.stale = 1; paint(); },
      where() { if (V.s < .46) return null; const x = V.x + W / 2 / V.s, y = V.y + Math.min(H * .4, 260) / V.s; let c = null, d = 1e9; for (const l of L.cols) { const q = Math.abs(l.x + 80 - x) + (y < l.y1 - 150 || y > l.y2 + 60 ? 2000 : 0); if (q < d) { d = q; c = l; } } if (!c || d > 2000) return null; let h = null; for (const k of L.heads) if (k.leg === c && k.y <= y + 20) h = k.s; return { n: c.n, s: h }; }
    };
    return api;
  }
  window.Wall = { view, up, near, roots };
})();
