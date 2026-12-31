/* ink.js：墨线画的界面零件，夜里换成粉笔。依赖 glass.js。
   Ink.dark / Ink.C            现在是不是黑板；这一套主题的颜色（[r,g,b]）
   Ink.fit(cv, w, h)           给画布定尺寸，返回按 CSS 像素画图的 ctx
   Ink.line(g, w, h, fn)       线条层：fn(g2) 里画，夜里自动磨出粉笔颗粒
   Ink.icon(cv)                把 <canvas data-icon="find"> 画成图标，尺寸取自 CSS
   Ink.paper(cv, w, h, seed)   一张撕下来的横格纸
   Ink.bench / Ink.shelf       台面、搁板
   Ink.lead(g, x0, y0, x1, y1) 图注的引线，末端带点
   Ink.axes(g, o) → {x, y}     坐标轴；Ink.curve(g, pts, o) 曲线
   主题变了会在 window 上派发 'ink' 事件，画布要自己重画。 */
(function () {
  'use strict';
  const { pen, path, area, css, lerp, clamp, noise, rng, mix } = Glass, TAU = Math.PI * 2;
  const root = document.documentElement, mq = matchMedia('(prefers-color-scheme: dark)');
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const Ink = { dark: false, C: {}, hex, css, get still() { return calm.matches ? calm : false; } };   // 系统要求少动画时为真；写 Ink.still 或 Ink.still.matches 都行

  /* ---------- 主题 ---------- */
  function theme() {
    const t = root.dataset.theme, dark = t ? t === 'dark' : mq.matches; Ink.dark = dark; root.classList.toggle('dark', dark);
    const s = getComputedStyle(root), v = n => hex(s.getPropertyValue(n).trim());
    Ink.C = { paper: v('--paper'), ink: v('--ink'), ink2: v('--ink-2'), rule: v('--rule'), slab: v('--slab'), on: v('--on-slab'), note: v('--note'), noteInk: v('--note-ink'), stamp: v('--stamp'), onStamp: v('--on-stamp'), red: v('--red'), blue: v('--blue'), green: v('--green') };
    Object.assign(Glass.THEME[dark ? 'dark' : 'light'], { ink: Ink.C.ink, paper: Ink.C.paper });
    board(); slices();
  }
  let was = null;
  function retheme() { const t = root.dataset.theme, d = t ? t === 'dark' : mq.matches; if (d === was) return; was = d; theme(); icons(); dispatchEvent(new CustomEvent('ink', { detail: { dark: d } })); }

  /* ---------- 画布 ---------- */
  Ink.fit = (cv, w, h) => { const g = Glass.fit(cv, w, h); cv.style.width = w + 'px'; cv.style.height = h + 'px'; return g; };
  Ink.line = (g, w, h, fn, x = 0, y = 0) => { g.fillStyle = css(Ink.C.ink); Glass.layer(g, { x, y, w, h }, Ink.dark && 'line', q => { q.fillStyle = css(Ink.C.ink); fn(q); }); };
  Ink.rub = (g, w, h, fn, x = 0, y = 0) => Glass.layer(g, { x, y, w, h }, Ink.dark && 'rub', fn);
  Ink.pen = (g, p, o) => pen(g, p, Object.assign({ chalk: Ink.dark }, o));

  /* ---------- 可以拉伸的手画边框（CSS border-image 用） ----------
     --sl-box 单线框  --sl-box2 双线框  --sl-stamp 实心章  --sl-on 选中的实心块  --sl-pill 浅底  --sl-hr 横线 */
  const S = 160, D = 3; let made = {};
  function slices() {
    const key = Ink.dark ? 'd' : 'l'; root.style.setProperty('--br', Ink.dark ? 'round' : 'stretch');
    if (!made[key]) {
      const C = Ink.C, o = made[key] = {}, c = { chalk: Ink.dark, wob: .12, tip: [0, 0] };
      const box = a => path().M(a, a).L(S - a, a).L(S - a, S - a).L(a, S - a).L(a, a);
      const make = fn => { const cv = document.createElement('canvas'); cv.width = cv.height = S * D; const g = cv.getContext('2d'); g.setTransform(D, 0, 0, D, 0, 0); fn(g); return `url(${cv.toDataURL()})`; };
      const ln = (g, fn) => Glass.layer(g, { x: 0, y: 0, w: S, h: S }, Ink.dark && 'line', fn);
      o.box = make(g => ln(g, g => { g.fillStyle = css(C.ink); pen(g, box(3), { ...c, w: 1.7, press: [.8, .9, 1.2, 1.2, .8], seed: 3 }); }));
      o.box2 = make(g => ln(g, g => { g.fillStyle = css(C.ink); pen(g, box(2.4), { ...c, w: 1.8, press: [.8, .9, 1.2, 1.2, .8], seed: 4 }); pen(g, box(6.4), { ...c, w: .8, seed: 5 }); }));
      o.stamp = make(g => { ln(g, g => { g.fillStyle = css(C.stamp); if (Ink.dark) g.globalAlpha = .93; area(g, box(2.4)); g.fill(); g.globalAlpha = 1; pen(g, box(2.4), { ...c, w: 2, wob: .25, seed: 6 }); }); g.fillStyle = css(C.onStamp); pen(g, box(6.4), { w: 1.05, press: [1, .75, 1.1, .8, 1], tip: [0, 0], wob: .12, seed: 7 }); });
      o.on = make(g => ln(g, g => { g.fillStyle = css(C.stamp); if (Ink.dark) g.globalAlpha = .93; area(g, box(2)); g.fill(); g.globalAlpha = 1; pen(g, box(2), { ...c, w: 1.6, wob: .2, seed: 8 }); }));
      o.thin = make(g => ln(g, g => { g.fillStyle = css(C.ink2); pen(g, box(3), { ...c, w: Ink.dark ? 1 : .9, seed: 9 }); }));
      o.hr = make(g => ln(g, g => { g.fillStyle = css(C.ink); pen(g, path().M(0, 5).L(S, 5), { ...c, w: 1.4, seed: 10 }); }));
    }
    for (const k in made[key]) root.style.setProperty('--sl-' + k, made[key][k]);
  }

  /* 黑板底：擦过没擦净的粉笔灰；--chalk 是给大字用的颗粒蒙版 */
  function board() {
    if (!Ink.dark || root.style.getPropertyValue('--board')) return;
    const m = Glass.toothMask(2), mk = document.createElement('canvas'), q = mk.getContext('2d'); mk.width = m.width; mk.height = m.height; q.drawImage(m, 0, 0); q.fillStyle = 'rgba(0,0,0,.45)'; q.fillRect(0, 0, mk.width, mk.height);   // 颗粒最淡也留四成半，笔画不断
    root.style.setProperty('--chalk', `url(${mk.toDataURL()})`);
    const W = 210, H = 320, cv = document.createElement('canvas'), r = rng(31); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * H, l = 40 + r() * 90, a = -.5 + r() * .5; g.strokeStyle = `rgba(226,236,226,${.006 + r() * .014})`; g.lineWidth = 8 + r() * 26; for (const [dx, dy] of [[0, 0], [W, 0], [-W, 0], [0, H], [0, -H]]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + l * .5, y + dy + a * l - 12, x + dx + l, y + dy + a * l); g.stroke(); } }
    root.style.setProperty('--board', `url(${cv.toDataURL()})`);
  }

  /* ---------- 图标：26×26 的格子里画 ---------- */
  const dot = (g, x, y, r) => { area(g, path().E(x, y, r, r, 0, TAU)); g.fill(); };
  const ICON = {
    find: (g, p) => { p(path().E(11, 11, 7, 7, -Math.PI * .8, Math.PI * 1.25), 1.9, [.7, 1, 1.3, 1]); p(path().M(16.4, 16.6).L(22.6, 23), 3.2, [.8, 1.2]); },
    shelf: (g, p) => { p(path().M(10, 4.5).L(10, 8).C(10, 10, 6, 9.6, 6, 13).L(6, 20.5).L(18, 20.5).L(18, 13).C(18, 9.6, 14, 10, 14, 8).L(14, 4.5), 1.6, [.8, .9, 1.2, 1.3, 1]); p(path().M(8.8, 4.2).L(15.2, 4.2), 2.6); p(path().M(3, 23.4).L(21, 23.4), 2.4); area(g, path().M(7, 14.6).L(17, 14.6).L(17, 19.6).L(7, 19.6)); g.fill(); },
    cup: (g, p) => { p(path().M(3.6, 4.4).C(5.4, 5, 5.6, 6, 5.6, 8).L(5.6, 20).C(5.6, 22, 6.4, 23, 8.4, 23).L(17, 23).C(19, 23, 19.8, 22, 19.8, 20).L(19.8, 4.4), 1.6, [.8, .8, 1, 1.4, 1.2]); p(path().M(3.6, 4.4).L(20.6, 4.4), 1.5); area(g, path().M(6.6, 13).L(18.8, 13).L(18.8, 20).C(18.8, 21.6, 18, 22, 17, 22).L(8.4, 22).C(7.2, 22, 6.6, 21.4, 6.6, 20)); g.fill(); },
    book: (g, p) => { p(path().M(12.5, 7).C(9.6, 4.6, 6, 4.4, 2.6, 5).L(2.6, 20.6).C(6, 20, 9.6, 20.2, 12.5, 22.6).C(15.4, 20.2, 19, 20, 22.4, 20.6).L(22.4, 5).C(19, 4.4, 15.4, 4.6, 12.5, 7).L(12.5, 22), 1.6, [.9, .8, 1.2, 1.2, .9, 1]); for (const y of [9.6, 13, 16.4]) { p(path().M(5.2, y).C(7, y - .2, 8.6, y + .2, 10, y + 1), .9); p(path().M(15, y + 1).C(16.4, y + .2, 18, y - .2, 19.8, y), .9); } },
    pen: (g, p) => { p(path().M(4, 21.6).L(5.6, 15.6).L(17.4, 3.8).L(21.8, 8.2).L(10, 20).L(4, 21.6), 1.6, [1, .9, 1, 1.3, 1.2]); p(path().M(14.8, 6.4).L(19.2, 10.8), 1.2); area(g, path().M(4, 21.6).L(4.9, 18.2).L(7.4, 20.7)); g.fill(); p(path().M(13, 23).L(22, 23), 1.6); },
    ask: (g, p) => { p(path().M(8.4, 19).L(6.4, 23.4).L(12.4, 19.6).C(19, 20, 22.4, 16.4, 22.4, 11.6).C(22.4, 6.6, 18.4, 3.4, 12.5, 3.4).C(6.6, 3.4, 2.6, 6.6, 2.6, 11.4).C(2.6, 15, 4.8, 17.8, 8.4, 19), 1.6, [1, 1, 1.3, 1.2, .8, .8, 1]); p(path().M(9.6, 9.2).C(9.6, 6.4, 15.4, 6.4, 15.4, 9.4).C(15.4, 11.4, 12.5, 11.4, 12.5, 13.6), 1.7); dot(g, 12.5, 16.2, 1.1); },
    undo: (g, p) => { p(path().M(7, 9).C(12, 6.4, 21, 7.4, 21, 14.4).C(21, 19.6, 16.6, 21.4, 11, 21), 1.8, [.8, 1, 1.3, 1]); p(path().M(11.6, 4).L(6, 9.4).L(12, 14), 1.8); },
    dump: (g, p) => { p(path().M(3.4, 10.4).L(12.6, 3.6).L(21.4, 14).C(22.2, 15, 22, 16, 21, 16.8).L(15, 21.2).C(14, 22, 13, 21.8, 12.2, 20.8).L(3.4, 10.4), 1.6, [.8, .9, 1.3, 1.2, .9]); area(g, path().M(4.6, 10.6).L(15.4, 9.4).L(20.4, 15).L(14.2, 20)); g.fill(); p(path().M(3.6, 14).L(3.4, 22.6), 1.5); },
    back: (g, p) => { p(path().M(16.6, 4.4).L(8, 13).L(16.6, 21.6), 2.4, [.8, 1.2, .9]); },
    next: (g, p) => { p(path().M(9.4, 4.4).L(18, 13).L(9.4, 21.6), 2.4, [.8, 1.2, .9]); },
    down: (g, p) => { p(path().M(4.4, 9.4).L(13, 18).L(21.6, 9.4), 2.4, [.8, 1.2, .9]); },
    close: (g, p) => { p(path().M(5.4, 5.6).L(20.8, 20.6), 2.2, [.9, 1.2]); p(path().M(20.4, 5.4).L(5.6, 20.8), 2.2, [1.1, .8]); },
    menu: (g, p) => { for (const y of [6.4, 13, 19.6]) { p(path().M(8.6, y).L(22.6, y), 1.9, [.9, 1.1, .8]); dot(g, 4.2, y, 1.5); } },
    more: g => { for (const x of [5.4, 13, 20.6]) dot(g, x, 13, 1.9); },
    check: (g, p) => { p(path().M(4.4, 13.6).L(10.4, 20.2).L(21.8, 5.6), 2.8, [.8, 1.3, .9]); },
    cross: (g, p) => { p(path().M(5.8, 6).L(20.4, 20.4), 2.8, [.9, 1.2]); p(path().M(20, 5.8).L(6, 20.6), 2.8, [1.1, .8]); },
    star: (g, p) => { const q = path(); for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * TAU * 2 / 5; i ? q.L(13 + 10.4 * Math.cos(a), 13.6 + 10.4 * Math.sin(a)) : q.M(13 + 10.4 * Math.cos(a), 13.6 + 10.4 * Math.sin(a)); } p(q, 1.5); },
    cam: (g, p) => { p(path().M(3, 8).L(8, 8).L(10, 4.8).L(16.4, 4.8).L(18.4, 8).L(23.4, 8).L(23.4, 21).L(3, 21).L(3, 8), 1.7, [.8, .8, .9, 1, 1, 1.3, 1.2, .9]); p(path().E(13.2, 14, 4.4, 4.4, 0, TAU), 1.6, [1.2, .8, 1]); dot(g, 13.2, 14, 1.4); },
    photo: (g, p) => { p(path().M(3, 4.6).L(23.2, 4.6).L(23.2, 21.4).L(3, 21.4).L(3, 4.6), 1.7, [.8, .9, 1.3, 1.2, .9]); p(path().M(4.6, 19.4).L(10.4, 12.4).L(14.6, 17.2).L(17.6, 14).L(21.8, 19.2), 1.5); dot(g, 17.4, 9.2, 1.7); },
    send: (g, p) => { p(path().M(13, 21.8).L(13, 5.4), 2.4, [.9, 1.2]); p(path().M(5.6, 12.4).L(13, 4.6).L(20.4, 12.4), 2.4, [.9, 1.2, .9]); },
    stop: g => { area(g, path().M(7, 7).L(19, 7.2).L(18.8, 19).L(7.2, 18.8)); g.fill(); },
    heat: (g, p) => { p(path().M(13, 3).C(14.6, 7.6, 20.4, 10, 20.4, 16).C(20.4, 20.6, 17, 23.4, 13, 23.4).C(9, 23.4, 5.6, 20.6, 5.6, 16.4).C(5.6, 12.8, 8.4, 11.4, 9, 8).C(10.4, 9, 11, 10, 11.2, 11.4).C(12.6, 9, 13.2, 6, 13, 3), 1.6, [.9, 1, 1.3, 1.2, .9, .9]); p(path().M(13, 22).C(10.4, 22, 9.6, 19.8, 10, 18.2).C(10.6, 16.4, 12.6, 16, 13, 13.6).C(15, 15.4, 16.2, 17, 16, 19).C(15.8, 21, 14.6, 22, 13, 22), 1.1); },
    clock: (g, p) => { p(path().E(13, 13.4, 9.6, 9.6, -1.2, TAU - 1.3), 1.7, [.9, 1.2, 1, .8]); p(path().M(13, 7.4).L(13, 13.8).L(17.4, 16), 1.7); },
    air: (g, p) => { for (const [y, x, l] of [[8, 3, 13], [13.4, 5, 16], [18.8, 3, 11]]) p(path().M(x, y).L(x + l, y).C(x + l + 4.4, y, x + l + 4, y - 5, x + l + .6, y - 4.4), 1.6, [.7, 1, 1.2, .8]); },
    swap: (g, p) => { p(path().M(4, 9).L(21, 9), 1.9); p(path().M(16.4, 4.4).L(21.4, 9).L(16.4, 13.4), 1.9); p(path().M(22, 17.4).L(5, 17.4), 1.9); p(path().M(9.6, 13).L(4.6, 17.4).L(9.6, 22), 1.9); },
    gear: (g, p) => { p(path().E(13, 13, 3.4, 3.4, 0, TAU), 1.5); const q = path(); for (let i = 0; i <= 32; i++) { const a = i / 32 * TAU, r = i % 4 < 2 ? 10.2 : 7.4; i ? q.L(13 + r * Math.cos(a), 13 + r * Math.sin(a)) : q.M(13 + r * Math.cos(a), 13 + r * Math.sin(a)); } p(q, 1.5); },
    link: (g, p) => { p(path().M(11, 8).L(14, 5).C(17, 2.4, 22.6, 7.6, 20, 11).L(16.6, 14.2).C(15, 15.6, 12.4, 15.2, 11, 13.6), 1.8); p(path().M(15, 18).L(12, 21).C(9, 23.6, 3.4, 18.4, 6, 15).L(9.4, 11.8).C(11, 10.4, 13.6, 10.8, 15, 12.4), 1.8); },
    copy: (g, p) => { p(path().M(8.6, 8).L(21.6, 8).L(21.6, 22.6).L(8.6, 22.6).L(8.6, 8), 1.6); p(path().M(17, 4.4).L(4.6, 4.4).L(4.6, 18.4), 1.5); },
    lock: (g, p) => { p(path().M(5.6, 12).L(20.4, 12).L(20.4, 22.4).L(5.6, 22.4).L(5.6, 12), 1.7); p(path().M(8.6, 12).L(8.6, 8.6).C(8.6, 2.4, 17.4, 2.4, 17.4, 8.6).L(17.4, 12), 1.7); dot(g, 13, 16.6, 1.5); },
    play: g => { area(g, path().M(8, 5).L(21, 13).L(8, 21)); g.fill(); },
    pause: g => { area(g, path().M(7, 5.4).L(11, 5.4).L(11, 20.6).L(7, 20.6)); g.fill(); area(g, path().M(15, 5.4).L(19, 5.4).L(19, 20.6).L(15, 20.6)); g.fill(); },
    trash: (g, p) => { p(path().M(4.4, 7).L(21.6, 7), 1.9); p(path().M(10, 6.6).L(10.4, 4).L(15.6, 4).L(16, 6.6), 1.4); p(path().M(6.4, 7.4).L(7.6, 22.6).L(18.4, 22.6).L(19.6, 7.4), 1.7, [.8, 1, 1.3, 1]); for (const x of [10.6, 13, 15.4]) p(path().M(x, 11).L(x, 19), 1); },
    flag: (g, p) => { p(path().M(6, 23.4).L(6, 3.6), 1.9); p(path().M(6, 4.4).C(10, 2.4, 15, 7.4, 21, 4.6).L(21, 14).C(15, 16.6, 10, 11.8, 6, 14), 1.6); }
  };
  Ink.ICON = ICON;
  Ink.icon = (cv, color) => {
    const fn = ICON[cv.dataset.icon]; if (!fn) return; const s = parseFloat(getComputedStyle(cv).width) || 26, g = Ink.fit(cv, s, s), host = cv.closest('a,button') || cv.parentElement, m = /rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/.exec(getComputedStyle(host || root).color), col = color || (m ? [+m[1], +m[2], +m[3]] : Ink.C.ink);
    g.scale(s / 26, s / 26);
    Glass.layer(g, { x: 0, y: 0, w: 26, h: 26 }, Ink.dark && 'soft', g => { g.fillStyle = css(col); fn(g, (q, w, press) => pen(g, q, { w, press: press || [1], tip: [1, 1], seed: 7, wob: .15 })); });
  };
  // 书的正文没露面的段落不排版，量里面按钮的宽窄会逼浏览器把整节排一遍。整屏来要图标时跳过正文，各段露面时自己要；换深浅色才全画
  function icons(r) { (r || document).querySelectorAll('canvas[data-icon]').forEach(c => { const d = r && c.closest('#s-book .doc'); if ((!d || d.contains(r)) && c.offsetWidth) Ink.icon(c); }); }
  Ink.icons = icons;

  /* ---------- 纸条：从横格本上撕下来的 ---------- */
  Ink.paper = (cv, w, h, seed = 12, o = {}) => {
    const g = Ink.fit(cv, w + 16, h + 16), r = rng(seed), C = Ink.C, dark = Ink.dark, top = path().M(8, 12); let x = 8; while (x < w + 8) { x = Math.min(w + 8, x + 3 + r() * 6); top.L(x, 9 + r() * 4.5); }
    const all = path(); all.p = top.p.slice(); all.x = w + 8; all.y = 12; all.L(w + 7, h + 7).L(9, h + 8).L(8, 12);
    g.fillStyle = css(C.note); area(g, all); g.fill(); if (dark) Ink.rub(g, w + 16, h + 16, g => { g.fillStyle = css(C.ink, .1); area(g, all); g.fill(); });
    if (!o.plain) { g.fillStyle = css(C.noteInk, dark ? .16 : .2); for (let y = 42; y < h - 4; y += 25) pen(g, path().M(9, y).L(w + 6.5, y), { w: .8, tip: [0, 0], wob: .1, seed: y }); }
    Ink.line(g, w + 16, h + 16, g => { g.fillStyle = css(C.noteInk); pen(g, all, { chalk: dark, w: dark ? 1.5 : 1.2, press: [.8, 1, 1.4, 1.2, .8], tip: [0, 0], seed: 9 }); });
  };

  /* ---------- 台面：整块画布都是台面（夜里两道粉笔线） ---------- */
  Ink.bench = (g, W, H, y0 = 0, edge = 13) => {
    const C = Ink.C, e = H - edge;
    if (Ink.dark) { g.fillStyle = css(C.slab, .82); g.fillRect(0, y0, W, H - y0); Ink.line(g, W, H, g => { pen(g, path().M(-4, y0 + 1.6).L(W + 4, y0 + 1.6), { chalk: true, w: 2.4, seed: 3 }); if (edge) { pen(g, path().M(-4, e).L(W + 4, e), { chalk: true, w: 1.6, seed: 4 }); pen(g, path().M(-4, H - 1.6).L(W + 4, H - 1.6), { chalk: true, w: 2.8, seed: 5 }); } }); return; }
    g.fillStyle = css(C.slab); g.fillRect(0, y0 + .8, W, H - y0); pen(g, path().M(-4, y0 + 1.2).L(W + 4, y0 + 1.2), { w: 2.2, seed: 3, wob: .5 });
    if (edge) { g.fillStyle = css(C.on); pen(g, path().M(-4, e).L(W + 4, e), { w: 1, press: [1, .8, 1.1, .7, 1], cut: [[.31, .33], [.74, .75]], seed: 4 }); }
  };
  /* 一条搁板，y 是上沿，厚 8 */
  Ink.shelf = (g, x0, x1, y, seed = 1) => {
    const C = Ink.C, t = y, b = y + 8, edge = path().M(x0, t).L(x1, t).L(x1, b).L(x0, b).L(x0, t);
    if (Ink.dark) { Ink.rub(g, x1 - x0 + 8, 16, g => { g.fillStyle = css(C.ink, .42); g.fillRect(x0, t, x1 - x0, 8); }, x0 - 4, t - 4); Ink.line(g, x1 - x0 + 8, 20, g => { pen(g, path().M(x0, t).L(x1, t), { chalk: true, w: 1.5, tip: [1, 1], seed: seed + 20 }); pen(g, path().M(x0, b + .6).L(x1, b + .6), { chalk: true, w: 2, tip: [1, 1], seed: seed + 30 }); }, x0 - 4, t - 6); return; }
    g.fillStyle = css(C.ink); area(g, edge); g.fill(); pen(g, path().M(x0, t).L(x1, t), { w: 1.6, tip: [0, 0], seed: seed + 20 }); pen(g, path().M(x0, b).L(x1, b), { w: 2, tip: [0, 0], seed: seed + 30 });
    g.fillStyle = css(C.paper); pen(g, path().M(x0 + 8, t + 2.8).L(x1 - 14, t + 2.8), { w: .7, press: [.6, 1, .7, 1, .5], cut: [[.13, .15], [.52, .6], [.83, .84]], tip: [8, 14, 6], seed: seed + 40 });
  };

  /* ---------- 图注 ---------- */
  Ink.lead = (g, x0, y0, x1, y1, o = {}) => {
    const C = Ink.C, ink = o.ink || C.ink, bg = o.paper || C.paper; g.fillStyle = css(ink); pen(g, path().M(x0, y0).L(x1, y1), { w: 1, tip: [0, 0], seed: 8, wob: .15, chalk: Ink.dark });
    g.fillStyle = css(bg); g.beginPath(); g.arc(x1, y1, 3.3, 0, TAU); g.fill(); g.fillStyle = css(ink); g.beginPath(); g.arc(x1, y1, 2.1, 0, TAU); g.fill();
  };

  /* ---------- 坐标图 ----------
     axes(g, {x, y, w, h, xr:[a,b], yr:[a,b], xs:步长, ys:步长, xl:'V / mL', yl:'pH', fmtx, fmty, grid})
     x,y,w,h 是坐标系内框（左上角和大小），刻度字画在外面，左边留 34、下边留 34。返回换算函数。 */
  Ink.axes = (g, o) => {
    const { x, y, w, h, xr, yr } = o, C = Ink.C, X = v => x + (v - xr[0]) / (xr[1] - xr[0]) * w, Y = v => y + h - (v - yr[0]) / (yr[1] - yr[0]) * h, fam = getComputedStyle(root).getPropertyValue('--kai');
    const steps = (r, s) => { const a = []; for (let v = Math.ceil(r[0] / s - 1e-9) * s; v <= r[1] + s * 1e-6; v += s) a.push(+v.toFixed(10)); return a; }, xs = o.xs ? steps(xr, o.xs) : [], ys = o.ys ? steps(yr, o.ys) : [];
    if (o.grid) { g.fillStyle = css(C.rule, Ink.dark ? .45 : .6); for (const v of ys) pen(g, path().M(x, Y(v)).L(x + w, Y(v)), { w: .6, tip: [0, 0], wob: .1, seed: 40 + v }); }
    Ink.line(g, w + 60, h + 60, g => {
      Ink.pen(g, path().M(x, y - 8).L(x, y + h).L(x + w + 8, y + h), { w: 1.7, press: [.8, 1, 1.2, 1.1, .9], tip: [1, 1], seed: 2 });
      Ink.pen(g, path().M(x - 3.4, y - 3).L(x, y - 9.4).L(x + 3.4, y - 3), { w: 1.5, tip: [1, 1], seed: 3 }); Ink.pen(g, path().M(x + w + 3, y + h - 3.4).L(x + w + 9.4, y + h).L(x + w + 3, y + h + 3.4), { w: 1.5, tip: [1, 1], seed: 4 });
      for (const v of xs) if (X(v) > x + 2) Ink.pen(g, path().M(X(v), y + h).L(X(v), y + h - 4.4), { w: 1.1, tip: [0, 0], seed: 5 }); for (const v of ys) if (Y(v) < y + h - 2) Ink.pen(g, path().M(x, Y(v)).L(x + 4.4, Y(v)), { w: 1.1, tip: [0, 0], seed: 6 });
    }, x - 40, y - 20);
    g.fillStyle = css(C.ink); g.font = `400 13px ${fam}`; g.textBaseline = 'top'; g.textAlign = 'center'; const fx = o.fmtx || (v => String(v)), fy = o.fmty || (v => String(v));
    for (const v of xs) g.fillText(fx(v), X(v), y + h + 5); g.textAlign = 'right'; g.textBaseline = 'middle'; for (const v of ys) g.fillText(fy(v), x - 6, Y(v));
    if (o.xl) { g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(o.xl, x + w + 8, y + h + 20); } if (o.yl) { g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText(o.yl, x + 8, y - 2); }
    return { x: X, y: Y, ix: p => xr[0] + (p - x) / w * (xr[1] - xr[0]), iy: p => yr[0] + (y + h - p) / h * (yr[1] - yr[0]) };
  };
  // pts：[[x,y],…]，已经换算成像素。o: {w, color:[r,g,b], dash}
  Ink.curve = (g, pts, o = {}) => {
    if (pts.length < 2) return; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
    const draw = g => { g.fillStyle = css(o.color || Ink.C.ink); const n = o.dash ? Math.max(3, Math.round(((c - a) + (d - b)) / 16)) : 0, cut = []; for (let i = 0; i < n; i++) cut.push([(i + .62) / n, (i + 1) / n]); pen(g, pts, { w: o.w || 2.4, press: o.press || [1, 1.1, .95, 1.1, 1], tip: o.dash ? [0, 0, 1] : [1, 1], cut: cut.slice(0, -1), wob: .08, seed: o.seed || 12, chalk: Ink.dark }); };
    if (Ink.dark && o.live) return draw(g); Glass.layer(g, { x: a - 6, y: b - 6, w: c - a + 12, h: d - b + 12 }, Ink.dark && (o.live ? 'soft' : 'line'), draw);
  };

  Ink.start = () => { retheme(); mq.addEventListener('change', retheme); new MutationObserver(retheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] }); };
  window.Ink = Ink;
})();
