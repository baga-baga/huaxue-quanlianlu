/* app.js：把 glass.js 画的器皿摆成一张实验台。静态的画一次存着，只有正在动的才重画。 */
(function () {
  'use strict';
  const { pen, path, area, css, lerp, clamp, smooth, noise, rng } = Glass, TAU = Math.PI * 2, PI = Math.PI;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)');
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  let dark = false, C = {};

  function theme() {
    const t = root.dataset.theme; dark = t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.classList.toggle('dark', dark);
    const s = getComputedStyle(root), v = n => hex(s.getPropertyValue(n).trim());
    C = { paper: v('--paper'), ink: v('--ink'), slab: v('--slab'), on: v('--on-slab'), note: v('--note'), noteInk: v('--note-ink'), stamp: v('--stamp'), onStamp: v('--on-stamp') };
    Object.assign(Glass.THEME[dark ? 'dark' : 'light'], { ink: C.ink, paper: C.paper });
  }

  /* ---------- 数据 ---------- */
  const LV = m => .3 + .7 * m;                          // 没学也有三成，学满到瓶颈
  const CH = [
    ['聚集状态', 'Fe(OH)<sub>3</sub> 溶胶', '#8a2f14', .9, { stopper: 'disc' }],
    ['反应原理', 'NO<sub>2</sub> ⇌ N<sub>2</sub>O<sub>4</sub>', '#b5651d', .7, { stopper: 'plate', gas: true }],
    ['物质结构', 'I<sub>2</sub> 的 CCl<sub>4</sub>', '#a0287a', .45, { stopper: 'hex', amber: true }],
    ['定量分析', 'K<sub>2</sub>Cr<sub>2</sub>O<sub>7</sub>', '#f07f13', .6, { stopper: 'disc' }],
    ['酸碱滴定', '酚酞 pH 9', '#e6358b', .82, { stopper: 'drop' }],
    ['沉淀滴定', 'PbI<sub>2</sub>↓', '#eef6fa', .5, { stopper: 'wide', clear: true, ppt: { rgb: hex('#f2b705'), amount: .5, settle: .8, shape: 'flake' } }],
    ['氧化还原', 'KMnO<sub>4</sub>', '#6b0f6b', .35, { stopper: 'disc', amber: true }],
    ['配位滴定', '[Cu(NH<sub>3</sub>)<sub>4</sub>]<sup>2+</sup>', '#1f2fa8', .2, { stopper: 'ball' }],
    ['仪器分析', '[Fe(phen)<sub>3</sub>]<sup>2+</sup>', '#d9381e', .1, { stopper: 'drop' }],
    ['重要元素', 'NiSO<sub>4</sub>', '#1fa66a', .3, { stopper: 'wide' }],
    ['定性分析', '[Fe(SCN)]<sup>2+</sup>', '#a3101a', 0, { stopper: 'drop' }],
    ['分离方法', 'CuSO<sub>4</sub> / I<sub>2</sub>', '#6cc3ec', 0, { stopper: 'ball', layers: [{ rgb: hex('#8c2f9b'), a: 1, h: 1 }, { rgb: hex('#6cc3ec'), a: 1, h: 1 }] }]
  ];
  const TOOLS = ['拍题', '解题机', '周期表', '公式', '立体模型', '追问到底'];

  /* ---------- 试剂架 ---------- */
  const shelf = $('.shelf');
  const bots = CH.map(([name, f, col, m, o], i) => {
    const li = document.createElement('li');
    li.innerHTML = `<a class="bot" href="#ch${i + 1}"><canvas></canvas><span class="lab"><b>${name}</b><i>${f}</i></span></a>`;
    shelf.append(li);
    const { clear, ...rest } = o;
    return { el: li.firstChild, cv: $('canvas', li), lab: $('.lab', li), f: $('.lab i', li), opt: { ...rest, liquid: { rgb: hex(col), a: clear ? 0 : 1, level: LV(m) }, label: true, seed: i * 7 + 3 }, tilt: 0, v: 0, t: 0 };
  });

  function layoutRack() {
    const cell = shelf.clientWidth / +getComputedStyle(shelf).gridTemplateColumns.split(' ').length, bw = Math.min(cell - 8, 150);
    const n = Math.round(shelf.clientWidth / cell), body = bw * 1.34, head = b => Glass.HEAD[b.opt.stopper] / 100 * bw;
    for (const b of bots) {
      const r = bots.indexOf(b) / n | 0, H = Math.round(body + 4 + Math.max(...bots.slice(r * n, r * n + n).map(head))), h = body + head(b), pad = 8; b.el.style.height = H + 'px';
      b.g = { w: bw, h, pad, x: (cell - bw) / 2, y: H - h };
      b.cv.style.cssText = `left:${b.g.x - pad}px;top:${b.g.y - pad}px;width:${bw + 2 * pad}px;height:${h + 2 * pad}px`;
      const fs = clamp(bw * .155, 13, 20); b.lab.style.setProperty('--fs-label', fs.toFixed(1) + 'px'); const lh = Math.max(40, bw * .4, fs * 2.6), q = Glass.labelBox(b.g.x, b.g.y, bw, h, b.opt = { ...b.opt, labelH: lh, labelAt: 0 });
      Object.assign(b.lab.style, { left: q.x + 'px', top: q.y + q.sag * .5 + 'px', width: q.w + 'px', height: q.h + 'px' });
      b.f.style.transform = ''; const over = b.f.offsetWidth / (q.w - 5); if (over > 1) b.f.style.transform = `scaleX(${(1 / over).toFixed(3)})`;
      b.lines = null; drawBot(b);
    }
  }
  function drawBot(b, live) {
    const { w, h, pad } = b.g, g = Glass.fit(b.cv, w + 2 * pad, h + 2 * pad), o = { ...b.opt, dark };
    if (!live) { Glass.bottle(g, pad, pad, w, h, o); return; }
    if (!b.lines) { b.lines = document.createElement('canvas'); Glass.bottle(Glass.fit(b.lines, w + 2 * pad, h + 2 * pad), pad, pad, w, h, { ...o, parts: 'line' }); }
    Glass.bottle(g, pad, pad, w, h, { ...o, parts: 'liquid', solo: true, tilt: b.tilt, wave: { a: b.v * 1.2, p: b.t * 9 }, t: b.t, ppt: o.ppt && { ...o.ppt, t: b.t } });
    g.drawImage(b.lines, 0, 0, w + 2 * pad, h + 2 * pad);
  }

  /* 架子：两根立柱，几层搁板 */
  function paintRack() {
    const host = $('.rack'), cv = $('.art', host), W = host.clientWidth, H = host.clientHeight, g = Glass.fit(cv, W, H); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const pl = parseFloat(getComputedStyle(host).paddingLeft), rows = [...new Set(bots.map(b => Math.round(b.el.offsetTop + b.el.offsetHeight + shelf.offsetTop)))], c = { chalk: dark }, x0 = pl - 7, x1 = W - pl + 7;
    if (dark) Glass.layer(g, { x: 0, y: 0, w: W, h: H }, 'rub', g => { g.fillStyle = css(C.ink, .42); for (const y of rows) g.fillRect(x0 - 5, y - 1, x1 - x0 + 10, 8); });
    Glass.layer(g, { x: 0, y: 0, w: W, h: H }, dark && 'line', g => {
      g.fillStyle = css(C.ink);
      const post = (x, s) => { pen(g, path().M(x - 2.6, rows[0] - 118).L(x - 2.6, H), { ...c, w: 1.1, tip: [2, 0], seed: 5 + s }); pen(g, path().M(x + 2.6, rows[0] - 118).L(x + 2.6, H), { ...c, w: 1.9, tip: [2, 0], seed: 6 + s }); pen(g, path().M(x - 4.4, rows[0] - 118).L(x + 4.4, rows[0] - 118), { ...c, w: 2.6, tip: [1, 1], seed: 7 + s }); };
      post(x0, 1); post(x1, 2);
      rows.forEach((y, r) => {
        g.fillStyle = css(C.ink); const L = x0 - 5, R = x1 + 5, t = y - 1, b = y + 7;
        // 搁板后沿，只在瓶子之间露出来
        const cols = bots.filter(q => Math.round(q.el.offsetTop + q.el.offsetHeight + shelf.offsetTop) === y).map(q => q.el.offsetLeft + shelf.offsetLeft + q.g.x + q.g.w / 2).sort((a, b) => a - b), hw = bots[0].g.w / 2;
        let a = x0 + 3; for (const m of [...cols, 1e4]) { const e = Math.min(x1 - 3, m - hw - 1.5); if (e - a > 1.5) pen(g, path().M(a, y - 11).L(e, y - 11), { ...c, w: .9, tip: [0, 0], seed: r * 9 + a, wob: .1 }); a = m + hw + 2.5; if (a > x1) break; }
        const edge = path().M(L, t).L(R, t).L(R, b).L(L, b).L(L, t);
        if (dark) { area(g, edge); Glass.erase(g); g.fillStyle = css(C.ink); pen(g, path().M(L, t).L(R, t), { ...c, w: 1.5, tip: [1, 1], seed: r + 20 }); pen(g, path().M(L, b + .6).L(R, b + .6), { ...c, w: 2, tip: [1, 1], seed: r + 30 }); }
        else { Glass.area(g, edge); g.fill(); pen(g, path().M(L, t).L(R, t), { w: 1.6, tip: [0, 0], seed: r + 20 }); pen(g, path().M(L, b).L(R, b), { w: 2, tip: [0, 0], seed: r + 30 }); g.fillStyle = css(C.paper); pen(g, path().M(L + 8, t + 2.8).L(R - 14, t + 2.8), { w: .7, press: [.6, 1, .7, 1, .5], cut: [[.13, .15], [.52, .6], [.83, .84]], tip: [8, 14, 6], seed: r + 40 }); }
      });
    });
  }

  /* ---------- 台面 ---------- */
  function paintBench() {
    const host = $('.bench'), cv = $('.art', host), W = host.clientWidth, H = host.clientHeight, g = Glass.fit(cv, W, H); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const e = H - 13;
    if (dark) {
      g.fillStyle = css(C.slab, .82); g.fillRect(0, 0, W, H);
      Glass.layer(g, { x: 0, y: 0, w: W, h: H }, 'line', g => { g.fillStyle = css(C.ink); pen(g, path().M(-4, 1.6).L(W + 4, 1.6), { chalk: true, w: 2.4, seed: 3 }); pen(g, path().M(-4, e).L(W + 4, e), { chalk: true, w: 1.6, seed: 4 }); pen(g, path().M(-4, H - 1.6).L(W + 4, H - 1.6), { chalk: true, w: 2.8, seed: 5 }); g.globalAlpha = .22; g.fillRect(0, e, W, H - e); });
    } else {
      g.fillStyle = css(C.slab); area(g, path().M(-4, .8).L(W + 4, .8).L(W + 4, H).L(-4, H).L(-4, .8)); g.fill(); pen(g, path().M(-4, 1.2).L(W + 4, 1.2), { w: 2.2, seed: 3, wob: .5 });
      g.fillStyle = css(C.on); pen(g, path().M(-4, e).L(W + 4, e), { w: 1, press: [1, .8, 1.1, .7, 1], cut: [[.31, .33], [.74, .75]], seed: 4 });
    }
    // 台面有点亮：东西脚下几道倒影
    Glass.layer(g, { x: 0, y: 0, w: W, h: H }, dark && 'line', g => {
      g.fillStyle = css(C.on); $$('.obj', host).filter(vis).forEach((el, k) => {
        const b = el.offsetTop + el.offsetHeight + 4, room = Math.min(22, e - b - 3); if (room < 6) return; const wash = el.classList.contains('wash'), x0 = el.offsetLeft + el.offsetWidth * (wash ? .06 : .1), x1 = el.offsetLeft + el.offsetWidth * (wash ? .74 : .92), n = Math.round((x1 - x0) / 7);
        for (let i = 0; i <= n; i++) { const u = i / n, l = room * (.25 + .75 * Math.abs(noise(i * .9 + k * 5, 6))) * (1 - .5 * Math.abs(u * 2 - 1)); pen(g, path().M(lerp(x0, x1, u), b + 2 * Math.sin(u * PI)).L(lerp(x0, x1, u), b + 2 * Math.sin(u * PI) + l), { chalk: dark, w: .8, press: [.9, .6, .3], tip: [1, l * .6], seed: i + 3 }); }
      });
    });
  }
  // 站在台面上的东西：背后是墙就用墨线，背后是黑台面就换白线，压着纸条的地方再换回墨线
  function onBench(el, draw, over) {
    const cv = $('canvas', el), pad = 10, w = el.clientWidth, h = el.clientHeight, W = w + 2 * pad, H = h + 2 * pad, g = Glass.fit(cv, W, H), edge = clamp(-el.offsetTop + pad, 0, H);
    cv.style.cssText = `left:${-pad}px;top:${-pad}px;width:${W}px;height:${H}px`;
    const go = (pal, clip) => { g.save(); g.beginPath(); clip(); g.clip(); draw(g, pad, pad, w, h, { dark, pal }); g.restore(); };
    if (dark) return go(undefined, () => g.rect(0, 0, W, H));
    const n = $('.note'), nx = n.offsetLeft - el.offsetLeft + pad, ny = n.offsetTop - el.offsetTop + pad, nw = n.offsetWidth, nh = n.offsetHeight, a = -.8 * PI / 180, cx = nx + nw / 2, cy = ny + nh / 2;
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const X = i * nw / 2, Y = j * nh / 2; return [cx + X * Math.cos(a) - Y * Math.sin(a), cy + X * Math.sin(a) + Y * Math.cos(a)]; });
    const sheet = () => { g.moveTo(...q[0]); q.slice(1).forEach(p => g.lineTo(...p)); g.closePath(); };
    if (edge > 0) go(undefined, () => g.rect(0, 0, W, edge));
    if (edge < H) { g.save(); g.beginPath(); if (over) { g.rect(0, 0, W, H); sheet(); g.clip('evenodd'); } go({ ink: C.on, paper: C.slab }, () => g.rect(0, edge, W, H - edge)); g.restore(); }
    if (over) go(undefined, sheet);
  }
  const vis = el => el.offsetWidth > 0;
  function paintObjs() {
    const wash = $('.wash'), w = wash.clientWidth, h = wash.clientHeight, lh = Math.max(40, w * .4), up = 24;
    onBench(wash, (g, x, y, w, h, o) => Glass.wash(g, x, y, w, h, { ...o, liquid: { rgb: [235, 243, 246], a: 0, level: .8 }, seed: 2 }));
    const g = $('canvas', wash).getContext('2d'), q = Glass.washLabel(10, 10, w, h, { labelH: lh, labelUp: up }), t = $('.tag', wash); sticker(g, q, w / 100); t.style.setProperty('--fs-label', clamp(w * .135, 13, 18).toFixed(1) + 'px');
    Object.assign(t.style, { left: q.x - 10 + 'px', top: q.y - 10 + q.sag * .7 + 'px', width: q.w + 'px', height: q.h + 'px' });
    paintCup(); if (vis($('.titr'))) paintTitr();
  }
  const cup = { lv: .56, ring: -1, drop: null, still: null };
  function paintCup(live) {
    const el = $('.cup'), o = { liquid: { rgb: hex('#6cc3ec'), a: 1, level: cup.lv }, seed: 5 };
    if (live && cup.ring >= 0) Object.assign(o, { wave: { a: 1.7 * Math.exp(-cup.ring * 2.6), p: cup.ring * 13 }, tilt: Math.sin(cup.ring * 9) * .03 * Math.exp(-cup.ring * 2) });
    onBench(el, (g, x, y, w, h, q) => Glass.beaker(g, x, y, w, h, { ...q, ...o }), true);
  }
  function titrGeo(x, y, w, h) { const bw = clamp(w * .26, 30, 60), ax = x + w * .62, fw = w * .56, fh = fw * 1.24; return { bw, ax, fw, fh, by: y, bh: h * .955 - fh - h * .05 + 6, fy: y + h - h * .05 - fh, fx: ax - fw / 2 }; }
  function paintTitr() {
    onBench($('.titr'), (g, x, y, w, h, o) => {
      const G = titrGeo(x, y, w, h); Glass.stand(g, x, y + 4, w, h - 4, { ...o, rod: .16, arm: G.ax - x - w * .16, hold: .2, grip: G.bw * .2, seed: 4 });
      Glass.flask(g, G.fx, G.fy, G.fw, G.fh, { ...o, liquid: { rgb: hex('#e85aa5'), a: .3, level: .4 }, seed: 9 });
      Glass.burette(g, G.ax - G.bw / 2, G.by, G.bw, G.bh, { ...o, liquid: { rgb: hex('#6b0f6b'), a: 1, level: .74 }, seed: 6 }); Glass.claw(g, G.ax, y + 4 + (h - 4) * .2, G.bw * .2, o);
    });
  }
  function sticker(g, q, u) {                           // 贴在深色东西上的白标签
    g.save(); g.fillStyle = css(C.note); Glass.labelPath(g, q, 0); g.fill(); g.restore();
    Glass.layer(g, { x: q.x - 4, y: q.y - 4, w: q.w + 8, h: q.h + q.sag * 2 + 8 }, dark && 'line', g => { g.fillStyle = css(C.noteInk); Glass.labelFrame(g, q, 2, dark, u); });
  }

  /* 纸条：从横格本上撕下来的 */
  function paintNote() {
    const n = $('.note'), cv = $('.paper', n), w = n.clientWidth, h = n.clientHeight, g = Glass.fit(cv, w + 16, h + 16), r = rng(12); cv.style.width = w + 16 + 'px'; cv.style.height = h + 16 + 'px';
    const top = path().M(8, 12); let x = 8; while (x < w + 8) { x = Math.min(w + 8, x + 3 + r() * 6); top.L(x, 9 + r() * 4.5); }
    const all = path(); all.p = top.p.slice(); all.x = w + 8; all.y = 12; all.L(w + 7, h + 7).L(9, h + 8).L(8, 12);
    g.fillStyle = css(C.note); area(g, all); g.fill();
    if (dark) Glass.layer(g, { x: 0, y: 0, w: w + 16, h: h + 16 }, 'rub', g => { g.fillStyle = css(C.ink, .1); area(g, all); g.fill(); });
    g.fillStyle = css(C.noteInk, dark ? .16 : .2); for (let y = 42; y < h - 4; y += 25) pen(g, path().M(9, y).L(w + 6.5, y), { w: .8, tip: [0, 0], wob: .1, seed: y });
    Glass.layer(g, { x: 0, y: 0, w: w + 16, h: h + 16 }, dark && 'line', g => { g.fillStyle = css(C.noteInk); const c = { chalk: dark }; pen(g, all, { ...c, w: dark ? 1.5 : 1.2, press: [.8, 1, 1.4, 1.2, .8], tip: [0, 0], seed: 9 }); });
  }

  /* ---------- 抽屉 ---------- */
  const chest = $('.chest'); chest.innerHTML = TOOLS.map(t => `<a class="drawer" href="#"><canvas></canvas><b>${t}</b></a>`).join('');
  const drawers = $$('.drawer');
  function paintDrawers() {
    drawers.forEach((d, i) => {
      const w = d.clientWidth, h = d.clientHeight, g = Glass.fit($('canvas', d), w, h), c = { chalk: dark }, cx = w / 2; Object.assign($('canvas', d).style, { width: w + 'px', height: h + 'px' });
      Glass.layer(g, { x: 0, y: 0, w, h }, dark && 'line', g => {
        g.fillStyle = css(C.ink); const box = (a, wt, s) => { pen(g, path().M(a, a * .8).L(a, h - a * .8).L(w - a, h - a * .8), { ...c, w: wt * 1.25, press: [.7, .9, 1.2, 1.2, 1.1], tip: [1, 1], seed: s }); pen(g, path().M(a, a * .8).L(w - a, a * .8).L(w - a, h - a * .8), { ...c, w: wt * .85, press: [.8, .7, .8, 1.1], tip: [1, 1], seed: s + 1 }); };
        box(4, 1.7, i * 5 + 3); box(8.5, .8, i * 5 + 4);
        const cw = Math.max(92, 17 * TOOLS[i].length + 34), x = cx - cw / 2, y = h / 2 - 28, hh = 34;
        pen(g, path().M(x, y).L(x + cw, y).L(x + cw, y + hh).L(x, y + hh).L(x, y), { ...c, w: 2, press: [.8, 1, 1.2, 1.2, .9], tip: [0, 0], seed: i + 40 }); pen(g, path().M(x + 4, y + 4).L(x + cw - 4, y + 4).L(x + cw - 4, y + hh - 4).L(x + 4, y + hh - 4).L(x + 4, y + 4), { ...c, w: .7, tip: [0, 0], seed: i + 50 });
        const pull = path().M(cx - 24, y + hh + 1).C(cx - 24, y + hh + 15, cx - 12, y + hh + 19, cx, y + hh + 19).C(cx + 12, y + hh + 19, cx + 24, y + hh + 15, cx + 24, y + hh + 1).L(cx - 24, y + hh + 1);
        area(g, pull); if (dark) { g.globalAlpha = .35; g.fill(); g.globalAlpha = 1; } else g.fill(); pen(g, pull, { ...c, w: 1.4, tip: [0, 0], seed: i + 60 });
        if (!dark) { g.fillStyle = css(C.paper); pen(g, path().M(cx - 17, y + hh + 9).C(cx - 12, y + hh + 14, cx - 6, y + hh + 15, cx + 2, y + hh + 15.4), { w: 1, tip: [4, 6], seed: 3 }); }
      });
    });
  }

  /* ---------- 图标 ---------- */
  const ICON = {
    find: (g, p) => { p(path().E(11, 11, 7, 7, -PI * .8, PI * 1.25), 1.9, [.7, 1, 1.3, 1]); p(path().M(16.4, 16.6).L(22.6, 23), 3.2, [.8, 1.2]); },
    shelf: (g, p) => { p(path().M(10, 4.5).L(10, 8).C(10, 10, 6, 9.6, 6, 13).L(6, 20.5).L(18, 20.5).L(18, 13).C(18, 9.6, 14, 10, 14, 8).L(14, 4.5), 1.6, [.8, .9, 1.2, 1.3, 1]); p(path().M(8.8, 4.2).L(15.2, 4.2), 2.6); p(path().M(3, 23.4).L(21, 23.4), 2.4); area(g, path().M(7, 14.6).L(17, 14.6).L(17, 19.6).L(7, 19.6)); g.fill(); },
    cup: (g, p) => { p(path().M(3.6, 4.4).C(5.4, 5, 5.6, 6, 5.6, 8).L(5.6, 20).C(5.6, 22, 6.4, 23, 8.4, 23).L(17, 23).C(19, 23, 19.8, 22, 19.8, 20).L(19.8, 4.4), 1.6, [.8, .8, 1, 1.4, 1.2]); p(path().M(3.6, 4.4).L(20.6, 4.4), 1.5); area(g, path().M(6.6, 13).L(18.8, 13).L(18.8, 20).C(18.8, 21.6, 18, 22, 17, 22).L(8.4, 22).C(7.2, 22, 6.6, 21.4, 6.6, 20)); g.fill(); },
    book: (g, p) => { p(path().M(12.5, 7).C(9.6, 4.6, 6, 4.4, 2.6, 5).L(2.6, 20.6).C(6, 20, 9.6, 20.2, 12.5, 22.6).C(15.4, 20.2, 19, 20, 22.4, 20.6).L(22.4, 5).C(19, 4.4, 15.4, 4.6, 12.5, 7).L(12.5, 22), 1.6, [.9, .8, 1.2, 1.2, .9, 1]); for (const y of [9.6, 13, 16.4]) { p(path().M(5.2, y).C(7, y - .2, 8.6, y + .2, 10, y + 1), .9); p(path().M(15, y + 1).C(16.4, y + .2, 18, y - .2, 19.8, y), .9); } },
    pen: (g, p) => { p(path().M(4, 21.6).L(5.6, 15.6).L(17.4, 3.8).L(21.8, 8.2).L(10, 20).L(4, 21.6), 1.6, [1, .9, 1, 1.3, 1.2]); p(path().M(14.8, 6.4).L(19.2, 10.8), 1.2); area(g, path().M(4, 21.6).L(4.9, 18.2).L(7.4, 20.7)); g.fill(); p(path().M(13, 23).L(22, 23), 1.6); },
    undo: (g, p) => { p(path().M(7, 9).C(12, 6.4, 21, 7.4, 21, 14.4).C(21, 19.6, 16.6, 21.4, 11, 21), 1.8, [.8, 1, 1.3, 1]); p(path().M(11.6, 4).L(6, 9.4).L(12, 14), 1.8); },
    dump: (g, p) => { p(path().M(3.4, 10.4).L(12.6, 3.6).L(21.4, 14).C(22.2, 15, 22, 16, 21, 16.8).L(15, 21.2).C(14, 22, 13, 21.8, 12.2, 20.8).L(3.4, 10.4), 1.6, [.8, .9, 1.3, 1.2, .9]); area(g, path().M(4.6, 10.6).L(15.4, 9.4).L(20.4, 15).L(14.2, 20)); g.fill(); p(path().M(3.6, 14).L(3.4, 22.6), 1.5); },
    ask: (g, p) => { p(path().M(8.4, 19).L(6.4, 23.4).L(12.4, 19.6).C(19, 20, 22.4, 16.4, 22.4, 11.6).C(22.4, 6.6, 18.4, 3.4, 12.5, 3.4).C(6.6, 3.4, 2.6, 6.6, 2.6, 11.4).C(2.6, 15, 4.8, 17.8, 8.4, 19), 1.6, [1, 1, 1.3, 1.2, .8, .8, 1]); p(path().M(9.6, 9.2).C(9.6, 6.4, 15.4, 6.4, 15.4, 9.4).C(15.4, 11.4, 12.5, 11.4, 12.5, 13.6), 1.7); area(g, path().E(12.5, 16.2, 1.1, 1.1, 0, TAU)); g.fill(); }
  };
  function paintIcons() {
    $$('canvas[data-icon]').forEach((cv, k) => {
      const g = Glass.fit(cv, 26, 26), a = cv.closest('a'); cv.style.width = cv.style.height = '26px'; const col = css(a && !a.hasAttribute('aria-current') ? Glass.mix(C.ink, C.paper, .28) : C.ink);
      Glass.layer(g, { x: 0, y: 0, w: 26, h: 26 }, dark && 'soft', g => { g.fillStyle = col; ICON[cv.dataset.icon](g, (q, w, press) => pen(g, q, { w, press, tip: [1, 1], seed: k * 9 + 1, wob: .15 })); });
    });
  }

  /* 黑板底：擦过没擦净的粉笔灰 */
  function board() {
    if (!dark || root.style.getPropertyValue('--board')) return;
    const tt = Glass.toothMask(2); root.style.setProperty('--chalk', `url(${tt.toDataURL()})`);
    const W = 210, H = 320, cv = document.createElement('canvas'), r = rng(31); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * H, l = 40 + r() * 90, a = -.5 + r() * .5; g.strokeStyle = `rgba(226,236,226,${.006 + r() * .014})`; g.lineWidth = 8 + r() * 26; for (const [dx, dy] of [[0, 0], [W, 0], [-W, 0], [0, H], [0, -H]]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + l * .5, y + dy + a * l - 12, x + dx + l, y + dy + a * l); g.stroke(); } }
    root.style.setProperty('--board', `url(${cv.toDataURL()})`);
  }

  /* ---------- 动 ----------
     碰一下瓶子，液面晃；NO₂ 翻卷、碘化铅下金雨用低帧率（手绘动画一拍三）；洗瓶隔一会儿滴一滴 */
  const live = new Set(); let raf = 0, last = 0, slow = 0, turn = 0, wait = 2.2;
  const seen = new Set(), io = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); wake(); }); [...bots.map(b => b.el), $('.cup')].forEach(e => io.observe(e));
  function kick(b, v) { if (still.matches) return; b.v = clamp(b.v + v, -2.4, 2.4); live.add(b); wake(); }
  function wake() { if (!raf && !still.matches && !document.hidden && !$('#home').hidden) { last = 0; raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0; if (document.hidden || $('#home').hidden) return; const dt = last ? Math.min(.04, (now - last) / 1000) : .016; last = now; slow += dt; turn ^= 1; let k = 0;
    for (const b of live) {
      b.v += (-b.tilt * 210 - b.v * 2.9) * dt; b.tilt += b.v * dt; b.t += dt;
      if (Math.abs(b.v) < .012 && Math.abs(b.tilt) < .002) { b.v = b.tilt = 0; live.delete(b); drawBot(b); } else if (live.size < 7 || (k++ & 1) === turn) drawBot(b, true);
    }
    if (slow > .11) { for (const i of [1, 5]) { const b = bots[i]; if (!live.has(b) && seen.has(b.el)) { b.t += slow; drawBot(b, true); } } slow = 0; }
    if (seen.has($('.cup'))) { if (!cup.drop && cup.ring < 0 && (wait -= dt) < 0) cup.drop = { t: 0, y: 0, v: 0 }; if (cup.drop || cup.ring >= 0) drip(dt); }
    raf = requestAnimationFrame(tick);
  }
  function drip(dt) {
    const cv = $('.drip'), wash = $('.wash'), el = $('.cup'), u = wash.clientWidth / 100, x = wash.offsetLeft + wash.clientWidth * .4 + 57 * u, y = wash.offsetTop + 28 * u, bed = el.offsetTop + el.clientHeight * .5, W = 24, H = bed - y + 14, g = Glass.fit(cv, W, H);
    Object.assign(cv.style, { left: x - 12 + 'px', top: y - 4 + 'px', width: W + 'px', height: H + 'px' }); const d = cup.drop;
    if (d) {
      d.t += dt; const grow = smooth(d.t / .5); if (d.t > .55) { d.v += 1500 * dt; d.y += d.v * dt; } const s = 2.9 * grow, X = 12, Y = 6 + d.y + s;
      if (y - 4 + Y > bed) { cup.drop = null; cup.ring = 0; g.clearRect(0, 0, W, H); } else { g.fillStyle = css(dark ? C.ink : y + Y > 4 ? C.on : C.ink); area(g, path().M(X, Y - s * 2).C(X + s * .4, Y - s, X + s, Y - s * .4, X + s, Y + s * .2).C(X + s, Y + s * 1.3, X - s, Y + s * 1.3, X - s, Y + s * .2).C(X - s, Y - s * .4, X - s * .4, Y - s, X, Y - s * 2)); g.fill(); }
    }
    if (cup.ring >= 0) { cup.ring += dt; if (cup.ring > 1.5) { cup.ring = -1; wait = 5.5; paintCup(); } else paintCup(true); }
  }
  shelf.addEventListener('pointerdown', e => { const b = bots.find(b => b.el.contains(e.target)); if (b) kick(b, e.offsetX > b.el.clientWidth / 2 ? -1.7 : 1.7); });
  shelf.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const b = bots.find(b => b.el.contains(e.target)); if (b && !live.has(b)) kick(b, e.movementX < 0 ? -1.1 : 1.1); });
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('click', e => { const l = e.target.closest('a'); if (l && !['#home', '#lab'].includes(l.hash)) e.preventDefault(); });

  /* 手画的框：按钮、分段选择都用它，不用 CSS 描边 */
  function frames() {
    $$('.stamp, .dose, .tabs').forEach((el, i) => {
      if (!vis(el)) return; let cv = $(':scope > .frame', el); if (!cv) { cv = document.createElement('canvas'); cv.className = 'frame'; el.prepend(cv); }
      const w = el.offsetWidth, h = el.offsetHeight, g = Glass.fit(cv, w + 8, h + 8), box = (a, b) => path().M(4 + a, 4 + a).L(w + 4 - a, 4 + a).L(w + 4 - a, h + 4 - a).L(4 + a, h + 4 - a).L(4 + a, 4 + a), on = (k, fn) => Glass.layer(g, { x: 0, y: 0, w: w + 8, h: h + 8 }, dark && k, fn); cv.style.width = w + 8 + 'px'; cv.style.height = h + 8 + 'px';
      if (el.matches('.stamp')) { on('line', g => { g.fillStyle = css(C.stamp); if (dark) g.globalAlpha = .93; area(g, box(1)); g.fill(); g.globalAlpha = 1; pen(g, box(1), { w: 2, tip: [0, 0], seed: i + 2, chalk: dark, wob: .3 }); }); g.fillStyle = css(C.onStamp); pen(g, box(4.6), { w: 1.1, press: [1, .7, 1.1, .8, 1], tip: [0, 0], seed: i + 5 }); }
      else if (el.matches('.dose')) { const n = 3; on('line', g => { g.fillStyle = css(C.ink); pen(g, box(.5), { w: 1.9, press: [.7, .8, 1.2, 1.2, .8], tip: [0, 0], seed: 5, chalk: dark }); for (let k = 1; k < n; k++) pen(g, path().M(4 + w * k / n, 5).L(4 + w * k / n, h + 3), { w: 1.1, tip: [1, 1], seed: 6 + k, chalk: dark }); const k = $$('button', el).findIndex(b => b.getAttribute('aria-checked') === 'true'); g.fillStyle = css(C.stamp); if (dark) g.globalAlpha = .93; area(g, path().M(4 + w * k / n + 1, 5).L(4 + w * (k + 1) / n - .5, 5).L(4 + w * (k + 1) / n - .5, h + 3).L(4 + w * k / n + 1, h + 3)); g.fill(); g.globalAlpha = 1; }); }
      else on('line', g => { g.fillStyle = css(C.ink); pen(g, path().M(-6, 5.2).L(w + 14, 5.2), { w: 2.6, seed: 3, chalk: dark, wob: .3 }); pen(g, path().M(-6, 8.6).L(w + 14, 8.6), { w: 1, seed: 4, chalk: dark }); const a = $('[aria-current]', el); if (a) { area(g, path().M(4 + a.offsetLeft + a.offsetWidth / 2 - 17, 4).L(4 + a.offsetLeft + a.offsetWidth / 2 + 17, 4).L(4 + a.offsetLeft + a.offsetWidth / 2 + 16.4, 11.5).L(4 + a.offsetLeft + a.offsetWidth / 2 - 16.6, 11.3)); g.fill(); } });
    });
  }

  /* ---------- 切屏、重画 ---------- */
  function route() {
    const id = location.hash === '#lab' ? 'lab' : 'home';
    $$('.view').forEach(v => { v.hidden = v.id !== id; }); $$('.tabs a').forEach(a => a.hash === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    scrollTo(0, 0); paint();
  }
  function paint() {
    theme(); board(); paintIcons();
    if (!$('#home').hidden) { layoutRack(); paintRack(); paintBench(); paintObjs(); paintNote(); paintDrawers(); }
    frames(); wake();
    dispatchEvent(new CustomEvent('scene', { detail: { dark, C, lab: !$('#lab').hidden } }));
  }
  addEventListener('hashchange', route);
  let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(paint, 60); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  document.fonts && document.fonts.ready.then(() => { if (!$('#home').hidden) { layoutRack(); paintBench(); paintObjs(); paintNote(); } frames(); });
  window.Scene = { hex, still, frames, get dark() { return dark; }, get C() { return C; }, paint };
  addEventListener('DOMContentLoaded', () => { route(); bots.forEach((b, i) => setTimeout(() => kick(b, (i & 1 ? -1 : 1) * (.9 + (i * 7 % 5) * .12)), 420 + (i % 6) * 70)); });
})();
