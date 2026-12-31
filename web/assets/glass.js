/* glass.js：玻璃器皿的画法，挂在 window.Glass。
   所有器皿都是“教材装置图”的线描：亮色是墨线，暗色是粉笔线，只有溶液填颜色。
   Glass.bottle / beaker / tube / flask / burette (ctx, x, y, w, h, opt)
   坐标是 CSS 像素，ctx 先按 devicePixelRatio 缩放好（Glass.fit 可以代劳）。 */
(function () {
  'use strict';

  /* ---------- 小工具 ---------- */
  const PI = Math.PI, TAU = PI * 2, K = .17;            // K：俯视角，椭圆的扁度
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };

  function rng(seed) {
    let a = (seed * 2654435761) >>> 0 || 1;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const TAB = (() => { const r = rng(77), a = new Float32Array(1024); for (let i = 0; i < 1024; i++) a[i] = r() * 2 - 1; return a; })();
  // 一维平滑噪声，-1..1。同一个 seed 每次一样，线条不会乱跳
  function noise(x, seed) {
    const i = Math.floor(x), f = x - i, k = seed * 131;
    return lerp(TAB[(i + k) & 1023], TAB[(i + 1 + k) & 1023], f * f * (3 - 2 * f));
  }

  /* ---------- 颜色（OKLCH，调深浅不串色） ---------- */
  const s2l = c => { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
  const l2s = c => Math.round(255 * clamp(c <= .0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - .055));
  function toLch([r, g, b]) {
    r = s2l(r); g = s2l(g); b = s2l(b);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b),
      m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b),
      s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const L = .2104542553 * l + .793617785 * m - .0040720468 * s,
      A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s,
      B = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return [L, Math.hypot(A, B), Math.atan2(B, A)];
  }
  function fromLch([L, C, h]) {
    const A = C * Math.cos(h), B = C * Math.sin(h);
    const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
    return [l2s(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), l2s(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), l2s(-.0041960863 * l - .7034186147 * m + 1.707614701 * s)];
  }
  const mix = (a, b, t) => [0, 1, 2].map(i => Math.round(lerp(a[i], b[i], t)));
  const css = (c, a = 1) => a >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  const colorOf = (g, opt) => opt.dark && opt.solo ? (c, a) => dust(g, c, a) : css;

  const THEME = {
    light: { ink: [20, 21, 24], paper: [253, 253, 252] },
    dark: { ink: [238, 240, 232], paper: [28, 37, 33] }
  };
  const pal = opt => opt.pal || THEME[opt.dark ? 'dark' : 'light'];

  // 一种溶液要用到的几个色：平涂、暗面、液面、虚线
  function tones(liq, opt) {
    const P = pal(opt), a = liq.a == null ? 1 : liq.a, clear = a < .06;
    if (opt.dark) {                                     // 彩色粉笔：提亮、收一点饱和
      const [L, C, h] = toLch(liq.rgb);
      const full = fromLch([lerp(.6, .86, clamp((L - .3) / .55)), Math.min(C * 1.02, .17), h]);
      return { base: full, shade: full, top: mix(full, P.ink, .35), dash: clear ? P.ink : mix(full, P.ink, .75), line: mix(full, P.ink, .6), alpha: clear ? 0 : .25 + .75 * a, clear };
    }
    const base = mix(P.paper, liq.rgb, a), [L, C, h] = toLch(base);
    return {
      base, shade: fromLch([L - .03 - .07 * a, C * 1.05 + .003, h]), top: mix(base, P.paper, .5),
      dash: clear ? P.ink : fromLch([Math.max(.13, L - .24), C * .9, h]), line: mix(fromLch([L * .55, C, h]), P.ink, .35), alpha: 1, clear
    };
  }

  /* ---------- 路径 ----------
     取成密点，方便笔去改粗细。path(ox, oy, u, side)：用单位坐标写，side=-1 是左右镜像 */
  class Path {
    constructor(ox = 0, oy = 0, u = 1, side = 1) { this.p = []; this.o = [ox, oy, u, side]; }
    _(x, y) { const [ox, oy, u, s] = this.o; this.p.push([ox + x * u * s, oy + y * u]); this.x = x; this.y = y; }
    M(x, y) { this._(x, y); return this; }
    L(x, y) {
      const { x: a, y: b } = this, n = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) * this.o[2] / 2.2));
      for (let i = 1; i <= n; i++) this._(lerp(a, x, i / n), lerp(b, y, i / n));
      return this;
    }
    C(x1, y1, x2, y2, x, y) {
      const { x: a, y: b } = this;
      const n = Math.max(6, Math.ceil((Math.hypot(x1 - a, y1 - b) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x - x2, y - y2)) * this.o[2] / 2.2));
      for (let i = 1; i <= n; i++) {
        const t = i / n, s = 1 - t, A = s * s * s, B = 3 * s * s * t, D = 3 * s * t * t, E = t * t * t;
        this._(A * a + B * x1 + D * x2 + E * x, A * b + B * y1 + D * y2 + E * y);
      }
      return this;
    }
    E(cx, cy, rx, ry, a0, a1) {
      const n = Math.max(8, Math.ceil(Math.abs(a1 - a0) * Math.max(rx, ry) * this.o[2] / 2));
      for (let i = this.p.length ? 1 : 0; i <= n; i++) { const t = lerp(a0, a1, i / n); this._(cx + rx * Math.cos(t), cy + ry * Math.sin(t)); }
      return this;
    }
  }
  const path = (ox, oy, u, side) => new Path(ox, oy, u, side);
  function trace(ctx, src, move = true) { (src.p || src).forEach((p, i) => i || !move ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); }
  function area(ctx, ...srcs) { ctx.beginPath(); srcs.forEach((s, i) => trace(ctx, s, i === 0)); ctx.closePath(); }

  /* ---------- 笔 ----------
     w 线宽；press 沿线的压力，几个控制值均匀分布；cut 断口 [[起,止],…]（占全长的比例）；
     tip [起笔, 收笔, 断口] 收尖的长度；chalk 粉笔 */
  function pen(ctx, src, o = {}) {
    const pts = src.p || src;
    if (pts.length < 2) return;
    const { w = 1.6, press = [1], cut = [], tip = [5, 7, 6], seed = 1, wob = .2, chalk = false } = o;
    const n = pts.length, S = new Float32Array(n);
    for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const len = S[n - 1]; if (!len) return;
    const segs = []; let a = 0;
    for (const c of cut) { segs.push([a, c[0] * len]); a = c[1] * len; }
    segs.push([a, len]);
    const P = t => { if (press.length < 2) return press[0]; const q = clamp(t) * (press.length - 1), i = Math.min(press.length - 2, Math.floor(q)); return lerp(press[i], press[i + 1], smooth(q - i)); };
    const at = s => { let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; S[m] <= s ? lo = m : hi = m; } const f = (s - S[lo]) / (S[hi] - S[lo] || 1); return [lerp(pts[lo][0], pts[hi][0], f), lerp(pts[lo][1], pts[hi][1], f), pts[hi][0] - pts[lo][0], pts[hi][1] - pts[lo][1]]; };
    const wb = (chalk ? wob * 1.7 + .1 : wob) * (Glass.boil ? 1.5 : 1), bo = (Glass.boil || 0) * 29, tn = i => tip[i] == null ? [5, 7, 6][i] : tip[i];
    segs.forEach(([s0, s1], k) => {
      const d = s1 - s0; if (d < .6) return;
      const m = Math.max(2, Math.ceil(d / 1.8)), C = [], hw = [];
      const t0 = Math.min(d * .5, k ? tn(2) : tn(0)), t1 = Math.min(d * .5, k < segs.length - 1 ? tn(2) : tn(1));
      for (let i = 0; i <= m; i++) {
        const s = s0 + d * i / m, [x, y, dx, dy] = at(s), q = Math.hypot(dx, dy) || 1, nx = -dy / q, ny = dx / q;
        const j = wb * (noise(s / 42, seed + bo) * .85 + noise(s / 13, seed + 5 + bo) * .15);
        let r = chalk ? (w * .46 + .3) * (.5 + .5 * P(s / len)) * (1 + .16 * noise(s / 12, seed + 9)) : w * .5 * P(s / len) * (1 + .07 * noise(s / 16, seed + 9));
        if (t0 > .1) r *= .2 + .8 * smooth((s - s0) / t0);
        if (t1 > .1) r *= .14 + .86 * smooth((s1 - s) / t1);
        C.push([x + nx * j, y + ny * j, nx, ny]); hw.push(r);
      }
      const ribbon = (f, e) => { const l = [], r = []; C.forEach((c, i) => { const q = hw[i] * f + e; l.push([c[0] + c[2] * q, c[1] + c[3] * q]); r.push([c[0] - c[2] * q, c[1] - c[3] * q]); }); area(ctx, l, r.reverse()); ctx.fill(); };
      if (!chalk) return ribbon(1, 0);
      const ga = ctx.globalAlpha;                       // 中间压得实，两边虚，交给颗粒去断
      ctx.globalAlpha = ga * .2; ribbon(1.25, .45); ctx.globalAlpha = ga * .42; ribbon(1, .05); ctx.globalAlpha = ga * .66; ribbon(.7, 0); ctx.globalAlpha = ga;
    });
  }

  /* ---------- 粉笔颗粒 ----------
     黑板有粗糙的纹理，粉笔只留在凸起处。
     tooth()：线条用的板面纹理，数值均匀分布在 0..255，线越实留下的越多；
     rub()：侧锋大面积涂抹用的贴图，带方向，直接当蒙版 */
  const TILE = 256, RUB = 2, teeth = {}; let _rub;
  function field(seed) {                                // 首尾相接的噪声场，贴图能无缝平铺
    const N = TILE, r = rng(seed);
    const raw = () => { const a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
    const pass = (a, R, step, row) => {                 // 滑动求和的方框模糊，跟半径无关
      const b = new Float32Array(N * N);
      for (let k = 0; k < N; k++) {
        const o = k * row; let s = 0;
        for (let i = -R; i <= R; i++) s += a[o + ((i + N) % N) * step];
        for (let i = 0; i < N; i++) { b[o + i * step] = s; s += a[o + ((i + R + 1) % N) * step] - a[o + ((i - R + N) % N) * step]; }
      }
      return b;
    };
    const blur = (a, rx, ry) => { if (rx) a = pass(a, rx, 1, N); if (ry) a = pass(a, ry, N, 1); return a; };
    const norm = a => { let m = 0, v = 0; for (let i = 0; i < a.length; i++) m += a[i]; m /= a.length; for (let i = 0; i < a.length; i++) v += (a[i] - m) ** 2; v = Math.sqrt(v / a.length); for (let i = 0; i < a.length; i++) a[i] = (a[i] - m) / v; return a; };
    return { N, raw, blur, norm };
  }
  function tooth(s) {                                   // s：每个 CSS 像素几个设备像素
    const k = Math.max(1, Math.round(s)); if (teeth[k]) return teeth[k];
    const { N, raw, blur, norm } = field(9), a = k > 1 ? 1 : 0, f = norm(blur(raw(), a, a)), w = norm(raw()), c = norm(blur(blur(raw(), k, k), k, k));
    const v = new Float32Array(N * N), B = 2048, his = new Uint32Array(B), bin = x => clamp((x + 5) * .1 * B | 0, 0, B - 1);
    for (let i = 0; i < v.length; i++) { v[i] = f[i] * .75 + w[i] * .25 + c[i] * .4; his[bin(v[i])]++; }
    for (let i = 1; i < B; i++) his[i] += his[i - 1];
    const t = new Uint8Array(N * N); for (let i = 0; i < v.length; i++) t[i] = his[bin(v[i])] / v.length * 255;
    return teeth[k] = t;
  }
  function rub() {
    if (_rub) return _rub;
    const { N, raw, blur, norm } = field(5), f = norm(blur(raw(), 1, 1)), c = norm(blur(blur(raw(), 2, 2), 1, 1)), s = norm(blur(raw(), 24, 1)), b = norm(blur(blur(raw(), 11, 11), 8, 8));
    const cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'), im = g.createImageData(N, N);
    for (let i = 0; i < N * N; i++) im.data[i * 4 + 3] = 255 * (.08 + .92 * smooth((f[i] * .7 + c[i] * .3 + s[i] * .5 + b[i] * .28 + 1.5) / 1.75));
    g.putImageData(im, 0, 0);
    return _rub = cv;
  }
  let _soft = {};
  function soft(s) {                                    // 会动的线每帧都要画，颗粒改用贴图近似
    const k = Math.max(1, Math.round(s)); if (_soft[k]) return _soft[k];
    const t = tooth(s), cv = document.createElement('canvas'); cv.width = cv.height = TILE;
    const g = cv.getContext('2d'), im = g.createImageData(TILE, TILE); for (let i = 0; i < t.length; i++) im.data[i * 4 + 3] = 255 * clamp((262 - t[i]) / 120); g.putImageData(im, 0, 0); return _soft[k] = cv;
  }
  function grain(g, kind, s, W, H, ox = 0, oy = 0) {
    if (kind === 'rub' || kind === 'soft') {
      const p = g.createPattern(kind === 'rub' ? rub() : soft(s), 'repeat'), m = new DOMMatrix().translate(ox, oy); p.setTransform(kind === 'rub' ? m.rotate(-27).scale(s / RUB) : m);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.fillStyle = p; g.fillRect(ox, oy, W, H); g.globalCompositeOperation = 'source-over';
      return;
    }
    const im = g.getImageData(0, 0, W, H), d = im.data, T = tooth(s);
    for (let y = 0, i = 3; y < H; y++) {
      const ty = (y % TILE) * TILE;
      for (let x = 0; x < W; x++, i += 4) {
        const a = d[i]; if (!a) continue;
        const v = (a * 1.12 - T[ty + x % TILE] * .9) / 105 + .5;
        d[i] = v <= 0 ? 0 : v >= 1 ? 246 : 246 * v;
      }
    }
    g.putImageData(im, 0, 0);
  }

  // 直接带颗粒的填色：每帧都要画的线用它，省掉一层离屏
  const tints = new Map();
  function dust(g, c, a = 1) {
    const m = g.getTransform(), s = Math.hypot(m.a, m.b) || 1, key = css(c, a) + s; let p = tints.get(key);
    if (!p) {
      const t = soft(s), cv = document.createElement('canvas'); cv.width = cv.height = TILE; const q = cv.getContext('2d'); q.fillStyle = css(c, a); q.fillRect(0, 0, TILE, TILE); q.globalCompositeOperation = 'destination-in'; q.drawImage(t, 0, 0);
      p = g.createPattern(cv, 'repeat'); p.setTransform(new DOMMatrix().scale(1 / s)); if (tints.size > 80) tints.delete(tints.keys().next().value); tints.set(key, p);
    }
    return p;
  }

  /* ---------- 图层：离屏画好再贴回去，层里可以擦（遮挡） ----------
     solo：这张画布只归它一个用、已经清空，就不绕离屏，直接画上去再磨颗粒 */
  const pool = [], poolR = [];
  function layer(ctx, b, kind, fn, solo) {
    const m = ctx.getTransform(), s = Math.hypot(m.a, m.b) || 1, W = Math.ceil(b.w * s), H = Math.ceil(b.h * s); if (!(W > 0 && H > 0)) return;      // 框还藏着，没有宽高：不画，免得拿空画布去贴
    if (solo) { ctx.save(); fn(ctx); ctx.restore(); if (kind) { ctx.save(); grain(ctx, kind, s, W, H, Math.round(b.x * s + m.e), Math.round(b.y * s + m.f)); ctx.restore(); } return; }
    const q = kind === 'line' ? poolR : pool; let k = -1;
    q.forEach((c, i) => { if (c.width >= W && c.height >= H && c.width * c.height < W * H * 3 && (k < 0 || c.width * c.height < q[k].width * q[k].height)) k = i; });
    let c = k < 0 ? null : q.splice(k, 1)[0]; if (!c) { c = document.createElement('canvas'); c.width = W; c.height = H; }
    const g = c.getContext('2d', { willReadFrequently: kind === 'line' });
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W + 2, H + 2);   // 多清一圈：贴回去时落在半个像素上，会把边外的旧线带进来
    g.setTransform(s, 0, 0, s, -b.x * s, -b.y * s);
    fn(g);
    if (kind) grain(g, kind, s, W, H);
    ctx.drawImage(c, 0, 0, W, H, b.x, b.y, W / s, H / s);
    q.push(c); if (q.length > 6) { const d = q.shift(); d.width = d.height = 0; }
  }
  function erase(g, a = 1) { g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = a; g.fillStyle = '#000'; g.fill(); g.restore(); }

  /* ---------- 内腔 ----------
     轴对称的容器只要知道右半边：V = {cx, wall:[[半宽,y]…从上到下], by 底的高度, bry 底弧, top 装满的高度} */
  function half(V, y) {
    const a = V.wall, n = a.length;
    if (y <= a[0][1]) return a[0][0];
    if (y >= a[n - 1][1]) return a[n - 1][0];
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; a[m][1] <= y ? lo = m : hi = m; }
    return lerp(a[lo][0], a[hi][0], (y - a[lo][1]) / (a[hi][1] - a[lo][1] || 1));
  }
  const wallOf = (p, cx) => p.p.map(q => [q[0] - cx, q[1]]);
  // 液面（椭圆）：可以倾斜，可以有波
  function surf(V, y, o, a0, a1) {
    const r = half(V, y), ry = Math.max(.5, r * K), d = (o.tilt || 0) * r, w = o.wave, p = path();
    const n = Math.max(10, Math.ceil(Math.abs(a1 - a0) * r / 2.4));
    for (let i = 0; i <= n; i++) {
      const t = lerp(a0, a1, i / n), c = Math.cos(t), s = Math.sin(t);
      p.p.push([V.cx + r * c, y + d * c + ry * s + (w ? w.a * Math.sin(c * 3.1 + s * .8 + w.p) : 0)]);
    }
    return p;
  }
  function side(V, y0, y1, sg, f = 1) {                 // 沿内壁从 y0 到 y1
    const p = path(), n = Math.max(2, Math.ceil(Math.abs(y1 - y0) / 2.2));
    for (let i = 0; i <= n; i++) { const y = lerp(y0, y1, i / n); p.p.push([V.cx + sg * f * half(V, y), y]); }
    return p;
  }
  // 液体的一段：上沿是液面后半圈，下沿是容器底或下一层的界面
  function column(V, y0, y1, o) {
    const d = (o.tilt || 0) * half(V, y0), bot = y1 >= V.by - .5, yb = bot ? V.by : y1;
    return [surf(V, y0, o, PI, TAU), side(V, y0 + d, yb, 1), bot ? path().E(V.cx, V.by, half(V, V.by), V.bry || .1, 0, PI) : surf(V, y1, {}, 0, PI), side(V, yb, y0 - d, -1)];
  }
  // 液体从下往上叠几层，算出每层的上下沿
  function strata(V, opt) {
    const liq = opt.liquid, stack = opt.layers || (liq ? [liq] : []); if (!stack.length) return [];
    const lv = clamp(liq && liq.level != null ? liq.level : stack.reduce((s, l) => s + (l.h || 0), 0)), full = (V.by - V.top) * lv, sum = stack.reduce((s, l) => s + (l.h || 1), 0);
    if (lv < .004) return [];
    let y1 = V.by;
    return stack.map((l, i) => { const y0 = y1 - full * (l.h || 1) / sum, r = { l, y0, y1, last: i === stack.length - 1, T: tones(l, opt) }; y1 = y0; return r; });
  }

  /* ---------- 溶液 ---------- */
  function paintLiquid(g, V, opt, lw) {
    const P = pal(opt), dark = !!opt.dark, off = dark ? 0 : lw * .34, o = { tilt: opt.tilt, wave: opt.wave };
    g.save(); g.translate(off, off * .6);               // 套色差一点点：左边露一线白
    for (const { y0, y1, last, T } of strata(V, opt)) {
      const so = last ? o : {};
      if (!T.clear) {
        g.globalAlpha = T.alpha; g.fillStyle = css(T.base); area(g, ...column(V, y0, y1, so)); g.fill();
        g.save(); area(g, ...column(V, y0, y1, so)); g.clip();
        if (dark) {                                     // 受光的左边多压一层粉
          g.globalAlpha = .3; g.fillStyle = css(mix(T.base, P.ink, .55));
          area(g, side(V, y0 - 9, V.by + 9, -1), side(V, V.by + 9, y0 - 9, -1, .5)); g.fill();
        } else {                                        // 暗面：右边一条，绕到底
          let yb = Math.min(y1, V.by), hw = half(V, yb); if (hw < half(V, y0) * .3) { yb = Math.max(y0, V.by - half(V, y0) * .95); hw = half(V, yb) || 1; } const k = .52, rc = Math.min(hw * .16, (yb - y0) * .3), ry = V.bry || hw * .2, yc = yb - hw * .11, th = Math.acos(clamp((k * hw - rc) / (hw * .99))), ye = yc + ry * Math.sin(th), s = side(V, y0 - 12, ye - rc, 1, k), [X, Y] = s.p[s.p.length - 1], j = path().M(X, Y).C(X, Y + rc * .7, V.cx + k * hw - rc * .35, ye + rc * .02, V.cx + k * hw - rc, ye);
          g.fillStyle = css(T.shade);
          area(g, s, j, path().E(V.cx, yc, hw * .99, ry, th, PI * 1.02), [[V.cx - hw * 1.3, yb + 40], [V.cx + hw * 1.3, yb + 40], [V.cx + hw * 1.3, y0 - 12]]); g.fill();
        }
        g.restore();
        g.globalAlpha = dark ? .5 : 1; g.fillStyle = css(T.top); area(g, surf(V, y0, so, 0, TAU)); g.fill();
      }
      g.globalAlpha = 1;
    }
    g.restore();
  }
  // 液面的线，和课本里表示“这是液体”的几道短横
  function paintLevel(g, V, opt, lw) {
    const P = pal(opt), dark = !!opt.dark, css = colorOf(g, opt);
    strata(V, opt).forEach(({ y0, y1, last, T }, i) => {
      const so = last ? { tilt: opt.tilt, wave: opt.wave } : {}, R = half(V, y0), ry = R * K;
      g.fillStyle = css(P.ink);
      pen(g, surf(V, y0, so, PI, 0), { w: lw * .5, press: [1.2, .8, .7, .8, 1.3], tip: [2, 2], seed: 31 + i, wob: .15, chalk: dark });
      if (last) pen(g, surf(V, y0, so, PI * 1.03, TAU * .985), { w: lw * .34, press: [1, .7, .6, .9], tip: [4, 6, 5], cut: [[.3, .42]], seed: 37, wob: .15, chalk: dark });
      if (opt.noDash) return;
      const gap = clamp(R * .17, 5.5, 13), room = y1 - y0 - ry - (opt.ppt ? opt.ppt.amount * (V.by - V.top) * .5 : 0);
      g.fillStyle = css(T.dash);
      [[-.62, -.2, .3, .72], [-.42, .05, .16, .6], [-.7, -.44, -.2, .32], [-.1, .34, .5, .68]].forEach((row, k) => {
        const y = y0 + ry + gap * (k + .8); if (gap * (k + 1) > room) return;
        for (let q = 0; q < row.length; q += 2) pen(g, path().M(V.cx + R * row[q], y).L(V.cx + R * row[q + 1], y + noise(q + k, 8) * .5), { w: lw * .42, press: [.8, 1.1, .7], tip: [3, 5], seed: 50 + k * 4 + q, wob: .12, chalk: dark });
      });
    });
  }

  const deeper = c => { const [L, C, h] = toLch(c); return fromLch([L - .13, C * 1.35, h]); };
  /* 沉淀：amount 多少，settle 0 悬浮 → 1 沉底，spread 0 刚从液面冒出来 → 1 散开；t 只管飘动 */
  function paintPpt(g, V, opt, lw) {
    const S = strata(V, opt), p = opt.ppt; if (!S.length || !p || p.amount <= .003) return;
    const P = pal(opt), dark = !!opt.dark, T = tones({ rgb: p.rgb, a: 1 }, opt), r = rng(opt.seed || 7), flake = p.shape === 'flake';
    const yT = S[S.length - 1].y0, R = half(V, lerp(yT, V.by, .7)), H = V.by - yT, st = clamp(p.settle), sp = smooth(p.spread == null ? 1 : p.spread), t = p.t || 0;
    const deep = p.amount * (V.by - V.top) * .62, N = Math.round((flake ? 34 : 70) * Math.sqrt(p.amount)), blobs = []; let down = 0;
    const unit = clamp(R * .058, 1.5, 7);
    for (let i = 0; i < N; i++) {
      const th = r() * TAU, rr = Math.sqrt(r()), y0 = .06 + r() * .9, v = flake ? .75 + r() * .75 : .34 + r() * r() * 1.5, ph = r() * TAU, sz = unit * (.42 + r() * r() * 1.1), k = [r(), r(), r(), r(), r()];
      let q = y0 + v * st * 1.35; const land = 1 - deep / H * .55; if (flake && i % 4 === 0) q = lerp(.12, land, ((y0 + t * .05 * v) % 1));
      if (q >= land) { down++; continue; }
      const fl = Math.sin(t * 1.3 + ph) * unit * .7, y = yT + H * lerp(.06, q, sp) + (1 - sp) * unit * k[1] * 3, hw = half(V, y) - sz * 1.4;
      blobs.push([V.cx + Math.cos(th) * rr * hw * lerp(.12, 1, sp) + fl * sp, y, sz, k, ph + t * .5]);
    }
    const hs = deep * smooth(down / N), dots = [];
    const lump = (x, y, s, k) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + k[i] * 1.6, d = s * (.35 + .5 * k[(i + 2) % 5]); dots.push([x + Math.cos(a) * d * 1.15, y + Math.sin(a) * d * .8, s * (.42 + .34 * k[(i + 1) % 5])]); } dots.push([x, y, s * .7]); };
    if (!flake) blobs.forEach(b => lump(b[0], b[1], b[2], b[3]));
    const circles = (e) => { g.beginPath(); for (const d of dots) { g.moveTo(d[0] + d[2] + e, d[1]); g.arc(d[0], d[1], d[2] + e, 0, TAU); } g.fill(); };
    const edge = lw * (dark ? .5 : .3), rim = dark ? mix(T.base, P.ink, .85) : T.line;
    if (dots.length) { g.fillStyle = css(rim); circles(edge); g.fillStyle = css(T.base); circles(0); }
    if (flake) blobs.forEach(([x, y, s, k, a]) => {     // 片状晶体：转着落，时宽时窄
      const f = Math.abs(Math.cos(a * 1.7)) * .8 + .2, c = Math.cos(k[2] * 3), q = Math.sin(k[2] * 3), pts = [];
      for (let i = 0; i < 6; i++) { const u = i / 6 * TAU, X = Math.cos(u) * s * 1.1, Y = Math.sin(u) * s * 1.1 * f; pts.push([x + X * c - Y * q, y + X * q + Y * c]); }
      g.fillStyle = css(k[3] > .5 ? T.base : T.shade); area(g, pts); g.fill();
      g.fillStyle = css(T.line); pen(g, [...pts, pts[0]], { w: lw * .3, tip: [0, 0], wob: 0, chalk: dark });
    });
    if (hs > .6) {                                      // 沉底的一层：上沿是一排小团
      const y = V.by - hs, rx = half(V, y), ry = rx * K, u = Math.min(unit * (flake ? .55 : .95), hs * .6 + 1), n = Math.max(9, Math.round(rx * 2.6 / u)), k = rng(21), row = [];
      for (let i = 0; i <= n; i++) { const a = PI - i / n * PI, x = V.cx + (rx - u * .7) * Math.cos(a), h = noise(i * .55, 14) * u * .9; row.push([x, y + ry * Math.sin(a) + h, u * (.62 + .55 * k())]); }
      const back = row.map((d, i) => [d[0] * .94 + V.cx * .06, y - ry * Math.sin(PI - i / n * PI) * .85 + noise(i * .7, 15) * u * .7, d[2]]);
      const mass = (rows, e, col, fill) => { g.fillStyle = col; g.beginPath(); for (const d of rows) { g.moveTo(d[0] + d[2] + e, d[1]); g.arc(d[0], d[1], d[2] + e, 0, TAU); } g.fill(); if (fill) { area(g, rows.map(d => [d[0], d[1]]), [[V.cx + rx - .5, y + ry * .1]], side(V, y, V.by, 1), path().E(V.cx, V.by, half(V, V.by), V.bry || .1, 0, PI), side(V, V.by, y, -1)); g.fill(); } };
      g.save(); area(g, side(V, y - 30, V.by, 1), path().E(V.cx, V.by, half(V, V.by), V.bry || .1, 0, PI), side(V, V.by, y - 30, -1)); g.clip();
      mass(back, edge, css(rim)); mass(back, 0, css(dark ? deeper(T.base) : mix(T.base, P.paper, .38)));
      area(g, back.map(d => [d[0], d[1]]), row.map(d => [d[0], d[1]]).reverse()); g.fill();
      mass(row, edge * (dark ? 1.5 : 1), css(rim)); mass(row, 0, css(T.base), true);
      if (!dark) {                                      // 暗面：跟着上沿的小团走
        const hw = half(V, V.by), sh = row.filter(d => d[0] > V.cx + rx * .5); g.fillStyle = css(T.shade);
        g.beginPath(); for (const d of sh) { g.moveTo(d[0] + d[2] * .8, d[1] + d[2] * .35); g.arc(d[0], d[1] + d[2] * .35, d[2] * .8, 0, TAU); } g.fill();
        if (sh.length > 1) { area(g, sh.map(d => [d[0], d[1] + d[2] * .3]), [[V.cx + hw * 1.2, y], [V.cx + hw * 1.2, V.by + 30], [V.cx - hw * 1.2, V.by + 30]], path().E(V.cx, V.by - hw * .1, hw, V.bry || hw * .2, PI, PI * .3)); g.fill(); }
      }
      g.fillStyle = css(T.line);
      for (let i = 0; i < n * 1.6; i++) { const e = Math.pow(k(), .6), x = V.cx + (k() < .7 ? 1 : -1) * e * rx * .92, q = (.32 + k() * .3) * lw * .55, z = y + ry * Math.sqrt(1 - ((x - V.cx) / rx) ** 2) + u * 1.5; g.beginPath(); g.arc(x, z + k() * Math.max(0, V.by + V.bry * .6 - z), q, 0, TAU); g.fill(); }
      g.restore();
    }
  }

  /* 气体：没有液面，边缘是一团团的，里面几道卷纹 */
  function paintGas(g, V, opt, lw) {
    const liq = opt.liquid, P = pal(opt), dark = !!opt.dark, T = tones(liq, opt), t = opt.t || 0, r = rng(opt.seed || 5), lv = clamp(liq.level == null ? 1 : liq.level);
    const y0 = V.by - (V.by - V.top) * lv, clip = [side(V, V.top - 40, V.by, 1), path().E(V.cx, V.by, half(V, V.by), V.bry || .1, 0, PI), side(V, V.by, V.top - 40, -1)];
    const light = dark ? T.base : mix(P.paper, T.base, .62), R = half(V, y0 + 10);
    g.save(); g.translate(dark ? 0 : lw * .3, 0); area(g, ...clip); g.clip();
    const puffs = (y, n, s, sd) => { const q = rng(sd), a = []; for (let i = 0; i < n; i++) { const x = V.cx + (i / (n - 1) * 2 - 1) * R * 1.02; a.push([x, y + (q() - .5) * s * 1.1 + Math.sin(t * .8 + i * 1.7 + sd) * s * .14, s * (.62 + q() * .5)]); } return a; };
    const mass = (rows, e, c) => { g.fillStyle = c; g.beginPath(); for (const d of rows) { g.moveTo(d[0] + d[2] + e, d[1]); g.arc(d[0], d[1], d[2] + e, 0, TAU); } g.fill(); };
    const s = R * .3, a = puffs(y0 + s * .7, 7, s, 3), b = puffs(y0 + (V.by - y0) * .46, 6, s * 1.05, 11);
    g.globalAlpha = dark ? .62 : 1;
    mass(a, lw * .36, css(T.line)); mass(a, 0, css(light)); g.beginPath(); g.rect(V.cx - R * 1.4, y0 + s * .8, R * 2.8, V.by); g.fill();
    g.globalAlpha = dark ? .8 : 1;
    mass(b, lw * .3, css(T.line)); mass(b, 0, css(T.base)); g.beginPath(); g.rect(V.cx - R * 1.4, y0 + (V.by - y0) * .46 + s * .2, R * 2.8, V.by); g.fill();
    g.restore();
  }
  function paintCurls(g, V, opt, lw) {
    const liq = opt.liquid, dark = !!opt.dark, T = tones(liq, opt), lv = clamp(liq.level == null ? 1 : liq.level), y0 = V.by - (V.by - V.top) * lv, H = V.by - y0, R = half(V, V.by), t = opt.t || 0;
    g.fillStyle = colorOf(g, opt)(dark ? T.dash : T.line);
    [[-.5, .3, .15, 1], [.36, .2, .12, -1], [.2, .66, .17, 1], [-.42, .8, .13, -1], [.62, .88, .1, 1]].forEach(([x, y, s, d], i) => {
      const cx = V.cx + x * R + Math.sin(t * .7 + i) * R * .04, cy = y0 + y * H + Math.cos(t * .6 + i * 2) * R * .03, q = s * R, p = path();
      for (let k = 0; k <= 30; k++) { const a = k / 30, th = d * (a * PI * 2.5 - PI * .3), rr = q * (1.15 - a * .95); p.p.push([cx + Math.cos(th) * rr * 1.2, cy + Math.sin(th) * rr]); }
      pen(g, p, { w: lw * .5, press: [.4, 1, 1, .7], tip: [6, 3], seed: 90 + i, chalk: dark });
    });
  }

  /* ---------- 瓶子 ----------
     opt.stopper：disc 平顶磨口塞、hex 六角塞、ball 圆头塞、drop 滴瓶胶头、wide 广口塞、plate 集气瓶的毛玻璃片
     opt.amber：棕色瓶（用排线表示）；opt.label：贴标签，字由页面自己叠上去，位置看 Glass.labelBox */
  const NECK = { disc: [13.5, 19.5, 9], hex: [13.5, 19.5, 9], ball: [13.5, 19.5, 9], drop: [14, 20, 8], wide: [27, 32.5, 6], plate: [31, 36, 4], rubber: [13.5, 19, 8] };
  const HEAD = { disc: 16, hex: 17, ball: 23, drop: 36, wide: 16, plate: 10, rubber: 17 };   // 瓶口以上的高度（瓶宽的百分比）

  function bottleGeo(x, y, w, h, opt) {
    const u = w / 100, cx = x + w / 2, kind = opt.stopper || 'disc', [N, Lr, nh] = NECK[kind], lip = y + HEAD[kind] * u, B = (y + h - lip) / u;
    const R = 48, nb = 3.5 + nh, sh = nb + (kind === 'plate' || kind === 'wide' ? 19 : 25), by = B - 8, t = 3.8;
    const prof = p => p.M(N, 3).L(N, nb).C(N + .3, nb + 9, R, nb + 3.5, R, sh).L(R, by);
    const w0 = path(cx, lip, u).M(N - 2.6, 3).L(N - 2.6, nb + .5).C(N - 2.4, nb + 11, R - t, nb + 7.5, R - t, sh + 2).L(R - t, by - 5.5);
    const V = { cx, wall: wallOf(w0, cx), by: lip + (by - 5.5) * u, bry: (R - t) * .15 * u, top: lip + (nb + 2) * u };
    return { u, cx, lip, kind, N, Lr, nb, R, sh, by, B, t, prof, V, P: pal(opt) };
  }

  function bottle(ctx, x, y, w, h, opt = {}) {
    const G = bottleGeo(x, y, w, h, opt), { u, cx, lip, R, by, N, nb, sh, V } = G, P = pal(opt), dark = !!opt.dark, sd = opt.seed || 1;
    const lw = opt.line || 1.2 + w * .0082, parts = opt.parts || 'all', lab = opt.label && labelBox(x, y, w, h, opt), box = { x: x - 8, y: y - 6, w: w + 16, h: h + 12 };
    const q = s => path(cx, lip, u, s), c = { chalk: dark }, bold = dark && u < 1.25;
    if (parts !== 'line') layer(ctx, box, dark && 'rub', g => { if (opt.gas) paintGas(g, V, opt, lw); else { paintLiquid(g, V, opt, lw); paintPpt(g, V, opt, lw); } }, opt.solo);
    if (parts === 'liquid') { layer(ctx, box, dark && !opt.solo && 'soft', g => { if (opt.gas) paintCurls(g, V, opt, lw); else paintLevel(g, V, opt, lw); }, opt.solo); return G; }
    if (lab) { ctx.save(); ctx.fillStyle = css(P.paper, dark ? .86 : .87); labelPath(ctx, lab, 0); ctx.fill(); ctx.restore(); }
    layer(ctx, box, dark && 'line', g => {
      const ink = () => { g.fillStyle = css(P.ink); }; ink();
      if (parts === 'all') { if (opt.gas) paintCurls(g, V, opt, lw); else paintLevel(g, V, opt, lw); }
      ink(); if (opt.amber) paintAmber(g, G, lw, dark, bold);
      if (G.kind === 'drop') for (const s of [-1, 1]) pen(g, q(s).M(2.8, nb - 2).L(2.8, by - 26).C(2.8, by - 19, 1.1, by - 18, 1, by - 11), { ...c, w: lw * .36, press: [.8, 1, .8], seed: sd + s, tip: [2, 2] });
      if (lab) { labelPath(g, lab, 0); erase(g); ink(); labelFrame(g, lab, lw, dark, u); }
      // 玻璃的厚度和反光
      if (!bold) pen(g, q(1).M(R - G.t, sh + 5).L(R - G.t, by - 9), { ...c, w: lw * .36, press: [.6, 1, .8], cut: [[.3, .42], [.8, .85]], seed: sd + 3 });
      pen(g, path().E(cx, V.by, half(V, V.by), V.bry, PI * .06, PI * .86), { ...c, w: lw * .38, press: [1, 1, .4], seed: sd + 4 });
      pen(g, q(-1).M(N + 5, nb + 10.5).C(N + 17, nb + 13, R - 8, nb + 11, R - 7.5, sh + 4), { ...c, w: lw * .4, press: [.4, 1, .8], cut: [[.66, .74]], seed: sd + 6 });
      // 轮廓：右边和底背光，下笔重
      pen(g, G.prof(q(1)).E(0, by, R, 8, 0, PI * .7), { ...c, w: lw, press: [.75, .95, 1.15, 1.2, 1.25, 1.6, 1.35, .4], seed: sd + 1, tip: [1, 18] });
      pen(g, G.prof(q(-1)).E(0, by, R, 8, 0, PI * .26), { ...c, w: lw, press: [.75, .8, .7, .72, .8, 1.15], cut: [[.36, .43], [.76, .785]], seed: sd + 2, tip: [1, 14, 9] });
      paintMouth(g, G, lw, dark, sd, ink);
    });
    return G;
  }

  /* 瓶口和瓶塞。单位坐标，原点在瓶口中心，向上为负 */
  function paintMouth(g, G, lw, dark, sd, ink) {
    const { u, cx, lip, N, Lr, nb, kind } = G, c = { chalk: dark }, q = s => path(cx, lip, u, s), cut = p => { area(g, p); erase(g); ink(); };
    const E = (x, y, r, a, b) => q(1).E(x, y, r, r * K, a, b);
    // 磨口：塞子伸进瓶颈的一截，细排线
    if (kind !== 'plate') {
      const n = Math.round((kind === 'wide' ? 15 : 8) * (dark && u < 1.25 ? .6 : 1)), r = N - 3;
      for (let i = 0; i < n; i++) { const a = PI * (1 - (i + .5) / n), X = r * Math.cos(a), Y = r * K * Math.sin(a); pen(g, q(1).M(X, 4 + Y).L(X * .93, nb + Y), { ...c, w: lw * .3, press: [.8 + .5 * i / n], tip: [1, 2], seed: sd + i * 3, wob: .1 }); }
      pen(g, E(0, nb, r * .93, PI * .97, PI * .03), { ...c, w: lw * .34, seed: sd + 44, wob: .1 });
    }
    // 瓶口的一圈
    cut(q(1).M(-Lr, 0).E(0, 0, Lr, Lr * K, PI, TAU).L(Lr, 3).E(0, 3, Lr, Lr * K, 0, PI).L(-Lr, 0));
    pen(g, E(0, 0, Lr, -PI * .99, PI * 1.01), { ...c, w: lw * .5, press: [.8, .6, .8, 1.3, 1.1, .8], tip: [1, 1], seed: sd + 11, wob: .12 });
    pen(g, q(1).M(-Lr, 0).C(-Lr - 1, 1.2, -Lr - .6, 3, -Lr + 1.2, 3.4).E(0, 3, Lr - 1, Lr * K, PI * .95, PI * .05).C(Lr + .6, 3, Lr + 1, 1.2, Lr, 0), { ...c, w: lw * .8, press: [.7, .8, 1.1, 1.4, 1.2], tip: [1, 1], seed: sd + 12, wob: .15 });

    if (kind === 'disc' || kind === 'wide') {
      const [s, r, y1, y0] = kind === 'disc' ? [8, 16.5, -5.2, -11.6] : [22, 29, -3.6, -9.6], prof = p => p.M(s, .8).C(s - .6, y1 * .5, s + .4, y1 * .86, s + 4, y1).C(r - .4, y1 - .3, r, y1 - .9, r, y1 - 2.2).L(r, y0);
      const a = prof(q(1)), b = prof(q(-1)); area(g, path().E(cx, lip + .8 * u, s * u, s * K * u, PI, 0), a, q(1).E(0, y0, r, r * K, 0, -PI), b.p.slice().reverse()); erase(g); ink();
      pen(g, E(0, y0, r, -PI * .97, PI * 1.03), { ...c, w: lw * .5, press: [.8, .6, .7, 1.2, 1.2, .9], cut: [[.08, .17]], tip: [2, 2, 3], seed: sd + 16, wob: .1 });
      pen(g, E(0, y1 - 1.4, r - .6, PI * .93, PI * .07), { ...c, w: lw * .62, press: [.6, .9, 1.4, 1.2], seed: sd + 17, wob: .1 });
      pen(g, a, { ...c, w: lw * .92, press: [.8, .8, 1, 1.1], tip: [1, 1], seed: sd + 18, wob: .1 }); pen(g, b, { ...c, w: lw * .66, press: [.8, .7, .9, .9], tip: [1, 1], seed: sd + 19, wob: .1 });
      pen(g, E(0, .8, s, PI * .9, PI * .1), { ...c, w: lw * .4, seed: sd + 20, wob: .1 });
    }
    if (kind === 'hex') {
      const r = 17, m = 8, a = 2.6, t = -12.6, b = -5;
      cut(q(1).M(-7.6, .8).L(-7.6, b + 2).L(-m, b + a).L(-r, b).L(-r, t).L(-m, t - a).L(m, t - a).L(r, t).L(r, b).L(m, b + a).L(7.6, b + 2).L(7.6, .8));
      pen(g, q(1).M(-r, t).L(-m, t - a).L(m, t - a).L(r, t).L(m, t + a).L(-m, t + a).L(-r, t), { ...c, w: lw * .5, tip: [0, 0], seed: sd + 21, wob: .1 });
      pen(g, q(1).M(-r, t).L(-r, b).L(-m, b + a), { ...c, w: lw * .7, tip: [1, 0], seed: sd + 22, wob: .1 }); pen(g, q(1).M(-m, b + a).L(m, b + a).L(r, b).L(r, t), { ...c, w: lw * .95, press: [1, 1.3, 1.1], tip: [0, 1], seed: sd + 23, wob: .1 });
      pen(g, q(1).M(-m, t + a).L(-m, b + a), { ...c, w: lw * .4, tip: [1, 1], seed: sd + 24, wob: .1 }); pen(g, q(1).M(m, t + a).L(m, b + a), { ...c, w: lw * .55, tip: [1, 1], seed: sd + 25, wob: .1 });
      for (let i = 1; i < 4; i++) pen(g, q(1).M(m + i * 2.2, t + a - i * .6).L(m + i * 2.2, b + a - i * .6), { ...c, w: lw * .3, tip: [1, 2], seed: sd + 26 + i, wob: .1 });
      for (const s of [-1, 1]) pen(g, q(s).M(7.4, b + a + .4).L(7.8, .8), { ...c, w: lw * (s > 0 ? .8 : .55), tip: [1, 1], seed: sd + 30 + s, wob: .1 });
    }
    if (kind === 'ball') {
      const r = 9.6, o = -12.4;
      cut(q(1).M(-7, .8).C(-5.4, -1.4, -4.4, -2.6, -5, o + r * .86).E(0, o, r, r, PI * .68, PI * 2.32).C(4.4, -2.6, 5.4, -1.4, 7, .8));
      pen(g, q(1).E(0, o, r, r, PI * .68, PI * 1.62), { ...c, w: lw * .66, press: [1, .8, .7], cut: [[.42, .54]], tip: [1, 4, 4], seed: sd + 21, wob: .1 }); pen(g, q(1).E(0, o, r, r, -PI * .36, PI * .32), { ...c, w: lw * .95, press: [.6, 1.2, 1.2], tip: [4, 1], seed: sd + 22, wob: .1 });
      pen(g, q(1).E(0, o, r * .66, r * .66, PI * .08, PI * .42), { ...c, w: lw * .4, seed: sd + 23, wob: .1 }); pen(g, q(1).E(0, o, r * .62, r * .62, PI * 1.1, PI * 1.36), { ...c, w: lw * .4, seed: sd + 24, wob: .1 });
      for (const s of [-1, 1]) pen(g, q(s).M(5.2, o + r * .84).C(4.4, -2.8, 5.4, -1.4, 7.2, .8), { ...c, w: lw * (s > 0 ? .85 : .6), tip: [1, 1], seed: sd + 25 + s, wob: .1 });
      pen(g, E(0, .8, 7, PI * .95, PI * .05), { ...c, w: lw * .4, seed: sd + 27, wob: .1 });
    }
    if (kind === 'rubber') {                             // 橡胶塞：装碱的瓶子不用磨口玻璃塞
      const p = q(1).M(-10.6, 1.4).L(-13, -12).E(0, -12, 13, 13 * K, PI, TAU).L(10.6, 1.4).E(0, 1.4, 10.6, 10.6 * K, 0, PI);
      cut(p); if (dark) { g.save(); g.globalAlpha = .34; area(g, p); g.fill(); g.restore(); } else { area(g, p); g.fill(); }
      pen(g, p, { ...c, w: lw * .7, tip: [0, 0], seed: sd + 21, wob: .1 });
      g.save(); if (!dark) { g.fillStyle = css(G.P.paper); } pen(g, E(0, -12, 11, PI * 1.04, PI * 2.96), { ...c, w: lw * .4, press: [.6, 1, .8], cut: [[.42, .5]], seed: sd + 22, wob: .1 }); pen(g, q(1).M(-9.6, -8).L(-8.4, -.6), { ...c, w: lw * .7, tip: [2, 3], seed: sd + 23, wob: .1 }); g.restore(); ink();
    }
    if (kind === 'drop') {
      // 磨口玻璃帽 + 胶头：胶头是全图最黑的一块
      cut(q(1).M(-12, .8).C(-12, -3, -9, -4.5, -7.4, -6.5).L(7.4, -6.5).C(9, -4.5, 12, -3, 12, .8));
      pen(g, q(-1).M(12, .8).C(12, -3, 9, -4.5, 7.4, -6.5), { ...c, w: lw * .6, tip: [1, 1], seed: sd + 21, wob: .1 }); pen(g, q(1).M(12, .8).C(12, -3, 9, -4.5, 7.4, -6.5), { ...c, w: lw * .9, tip: [1, 1], seed: sd + 22, wob: .1 });
      pen(g, E(0, .8, 12, PI * .95, PI * .05), { ...c, w: lw * .5, seed: sd + 23, wob: .1 });
      bulb(g, cx, lip - 6 * u, u, lw, dark, sd, ink);
    }
    if (kind === 'plate') {
      const r = 41, y = -2.6;
      cut(q(1).M(-r, y).E(0, y, r, r * K * .62, PI, TAU).L(r, y + 2.2).E(0, y + 2.2, r, r * K * .62, 0, PI).L(-r, y));
      const e = (yy, a, b) => q(1).E(0, yy, r, r * K * .62, a, b);
      pen(g, e(y, -PI * .99, PI * 1.01), { ...c, w: lw * .55, press: [.8, .6, .8, 1.2, 1, .8], tip: [1, 1], seed: sd + 21, wob: .1 }); pen(g, e(y + 2.4, PI, 0), { ...c, w: lw * .95, press: [.7, .9, 1.2, 1.2], tip: [1, 1], seed: sd + 22, wob: .1 });
      const k = rng(sd + 40); for (let i = 0; i < 30; i++) { const a = k() * TAU, d = Math.sqrt(k()) * .9, s = lw * (.2 + k() * .16); g.beginPath(); g.arc(cx + Math.cos(a) * d * r * u, lip + (y + Math.sin(a) * d * r * K * .62) * u, s, 0, TAU); g.fill(); }
    }
  }
  // 橡胶头。底边中心在 (cx, y)
  function bulb(g, cx, y, u, lw, dark, sd, ink) {
    const q = s => path(cx, y, u, s), c = { chalk: dark }, half = p => p.M(9.6, 0).C(10.6, -1.2, 10.6, -3.4, 9.4, -4.4).C(8, -5.2, 10.6, -9, 10.8, -14).C(11, -21, 8.6, -28.6, 0, -28.8);
    const a = half(q(1)), b = half(q(-1)); area(g, a, b.p.slice().reverse()); erase(g); ink();
    if (dark) { g.save(); g.globalAlpha = .3; area(g, a, b.p.slice().reverse()); g.fill(); g.restore(); for (let i = 0; i < 4; i++) pen(g, q(1).M(8.6 - i * 2.1, -8 - i * .8).C(9.4 - i * 2.2, -14, 8.6 - i * 2.2, -20, 6.4 - i * 2, -24.4 - i * .6), { ...c, w: lw * .4, seed: sd + 60 + i }); }
    else { area(g, a, b.p.slice().reverse()); g.fill(); area(g, q(-1).M(6.6, -9.4).C(8.6, -15, 7.4, -21, 3.6, -24.6).C(5.2, -20, 5.6, -14.6, 6.6, -9.4)); erase(g); area(g, q(-1).M(8.4, -2.4).L(2, -1.6).L(2, -2.5).L(8.2, -3.3)); erase(g); ink(); }
    pen(g, a, { ...c, w: lw * .9, tip: [1, 1], seed: sd + 51, wob: .1 }); pen(g, b, { ...c, w: lw * .7, tip: [1, 1], seed: sd + 52, wob: .1 });
    pen(g, q(1).E(0, 0, 9.6, 1.7, PI, 0), { ...c, w: lw * .8, tip: [1, 1], seed: sd + 53, wob: .1 });
    if (dark) pen(g, q(1).E(0, -4.4, 9.2, 1.5, PI, 0), { ...c, w: lw * .4, tip: [1, 1], seed: sd + 54, wob: .1 });
  }

  // 棕色瓶：沿圆柱的经线排线，越靠边越密
  function paintAmber(g, G, lw, dark, bold) {
    const { V, cx, u, N } = G, c = { chalk: dark }, y0 = V.top - 6 * u, y1 = V.by;
    const lines = (a, s) => a.forEach((th, i) => { const p = path(), f = Math.sin(th * PI / 180), n = 26; for (let k = 0; k <= n; k++) { const y = lerp(y0, y1 + V.bry * Math.cos(th * PI / 180), k / n); p.p.push([cx + s * f * half(V, Math.min(y, V.by)), y]); } pen(g, p, { ...c, w: lw * .4, press: [.5, .9, 1.1, 1, .7], tip: [5, 6], seed: 100 + i + s, wob: .14 }); });
    if (bold) { lines([72, 58, 44], 1); lines([70, 54], -1); } else { lines([84, 78, 71, 63.5, 55.5, 47, 38], 1); lines([82, 74, 65.5, 56.5], -1); }
  }

  /* 标签：贴在圆柱上，上下边跟着弯 */
  function labelBox(x, y, w, h, opt = {}) {
    const { u, cx, lip, sh, by } = bottleGeo(x, y, w, h, opt), hh = opt.labelH || 40 * u, top = lip + sh * u, y0 = lerp(top, lip + by * u - hh, opt.labelAt == null ? .2 : opt.labelAt);
    return { x: cx - 43.6 * u, y: y0, w: 87.2 * u, h: hh, sag: 4.4 * u, cx };
  }
  function labelPath(g, b, d) {
    const r = b.w / 2 - d, t = b.y + d * .9, m = b.y + b.h - d * .9, s = b.sag * 1.15, { cx } = b;
    area(g, path().M(cx - r, t).C(cx - r * .55, t + s, cx + r * .55, t + s, cx + r, t).L(cx + r, m).C(cx + r * .55, m + s, cx - r * .55, m + s, cx - r, m).L(cx - r, t));
  }
  function labelFrame(g, b, lw, dark, u) {
    const c = { chalk: dark, wob: .12, tip: [0, 0] }, { cx } = b, s = b.sag * 1.15;
    const frame = (d, w, sd) => {
      const r = b.w / 2 - d, t = b.y + d * .9, m = b.y + b.h - d * .9;
      pen(g, path().M(cx - r, t).C(cx - r * .55, t + s, cx + r * .55, t + s, cx + r, t), { ...c, w: w * .9, seed: sd }); pen(g, path().M(cx - r, m).C(cx - r * .55, m + s, cx + r * .55, m + s, cx + r, m), { ...c, w: w * 1.15, seed: sd + 1 });
      if (dark && u < 1.25) return;
      pen(g, path().M(cx - r, t).L(cx - r, m), { ...c, w: w * .9, seed: sd + 2 }); pen(g, path().M(cx + r, t).L(cx + r, m), { ...c, w: w * 1.1, seed: sd + 3 });
    };
    frame(0, lw * .5, 71);
    if (u > 1.25) frame(2.7 * u, lw * .27, 81);         // 大标签：双线框；小标签放不下，只在上下加一道细线
    else if (!dark) for (const [y, k] of [[b.y + 3, 1], [b.y + b.h - 3, 2]]) pen(g, path().M(cx - b.w / 2 + 3, y + .4).C(cx - b.w * .27, y + s, cx + b.w * .27, y + s, cx + b.w / 2 - 3, y + .4), { ...c, w: lw * (dark ? .12 : .26), seed: 90 + k });
  }

  /* ---------- 通用：旋转体玻璃器皿 ----------
     G = {box, V, lines(g, c, lw, ink)}：先溶液，再线 */
  function vessel(ctx, G, opt, lw) {
    const dark = !!opt.dark, P = pal(opt), parts = opt.parts || 'all', { V, box } = G;
    if (parts !== 'line') {
      layer(ctx, box, dark && 'rub', g => { if (opt.gas) paintGas(g, V, opt, lw); else { paintLiquid(g, V, opt, lw); if (opt.inside) insideOf(g, V, opt, lw); paintPpt(g, V, opt, lw); } }, opt.solo);
      if (parts === 'liquid') { if (!opt.gas) layer(ctx, box, dark && !opt.solo && 'soft', g => paintLevel(g, V, opt, lw), opt.solo); return G; }
    }
    layer(ctx, box, dark && 'line', g => {
      const ink = () => { g.fillStyle = css(P.ink); }; ink();
      if (parts === 'all') { if (opt.gas) paintCurls(g, V, opt, lw); else paintLevel(g, V, opt, lw); }
      ink(); G.lines(g, { chalk: dark }, lw, ink);
    });
    return G;
  }
  // 给场景用：在液体里画东西（扩散的墨团），自动裁到液体范围内
  function insideOf(g, V, opt, lw) {
    const S = strata(V, opt); if (!S.length) return; const top = S[S.length - 1];
    g.save(); area(g, ...column(V, top.y0, V.by, { tilt: opt.tilt, wave: opt.wave })); g.clip(); opt.inside(g, { V, y0: top.y0, y1: V.by, half: y => half(V, y), T: top.T, lw, dark: !!opt.dark }); g.restore();
  }
  const weight = (w, opt) => opt.line || 1.2 + w * .0082;
  // 圆柱底：比椭圆方一点的底角
  function foot(p, by, R, ry, a0, a1) { const f = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e), n = 40; for (let i = 1; i <= n; i++) { const t = lerp(a0, a1, i / n); p._(R * f(Math.cos(t), .72), by + ry * f(Math.sin(t), .9)); } return p; }

  /* 烧杯。opt.marks：刻度线；opt.nums：刻度旁的数字 */
  function beaker(ctx, x, y, w, h, opt = {}) {
    const lw = weight(w, opt), u = w / 104, cx = x + w * .525, H = h / u, R = 46, rr = 48.5, ry = rr * K, ym = ry + 1, sd = opt.seed || 1, q = s => path(cx, y, u, s);
    const V = { cx, wall: [[(R - 2.6) * u, y + ym * u], [(R - 2.6) * u, y + H * u]], by: y + (H - 13) * u, bry: 5.6 * u, top: y + (ym + 9) * u, sq: 1 };
    const by = H - 8.5, wallR = p => p.M(rr, ym).C(rr, ym + 2, R, ym + 3, R, ym + 8).L(R, by - 1);
    const lines = (g, c, L, ink) => {
      const big = w > 150;
      // 壁厚与反光
      pen(g, q(1).M(R - 3, ym + 20).L(R - 3, by - 12), { ...c, w: L * .36, press: [.5, 1, .8], cut: [[.22, .3], [.62, .66], [.9, .93]], seed: sd + 3 });
      pen(g, foot(q(1).M(R - 3, H - 13), H - 13, R - 3, 5.8, 0, PI), { ...c, w: L * .4, press: [1, 1.1, 1, .5], seed: sd + 4, tip: [3, 14] });
      if (big) { pen(g, q(-1).M(R - 7, ym + 24).L(R - 7, by - 34), { ...c, w: L * .3, press: [.4, 1, .6], cut: [[.52, .57]], seed: sd + 5, tip: [10, 14, 8] }); pen(g, q(-1).M(R - 10, ym + 32).L(R - 10, ym + 62), { ...c, w: L * .26, press: [.4, 1, .4], seed: sd + 6, tip: [10, 14] }); }
      // 刻度
      if (opt.marks !== false) {
        const n = opt.marks || 4, top = ym + 22, bot = H - 24, big2 = big ? 1 : 0;
        for (let i = 0; i < n * (big2 ? 2 : 1); i++) { const yy = lerp(bot, top, i / (n * (big2 ? 2 : 1) - 1)), maj = !big2 || i % 2 === 1, a = maj ? 8 : 12, b = 21; pen(g, q(1).M(a, yy + Math.sqrt(1 - (a / R) ** 2) * ry * .82).L(b, yy + Math.sqrt(1 - (a / R) ** 2) * ry * .82 - .5), { ...c, w: L * .4, tip: [1, 1], seed: sd + 20 + i, wob: .08 }); if (opt.nums && maj && opt.nums[(i - 1) / 2]) { g.font = opt.font || '13px serif'; g.textBaseline = 'middle'; g.fillText(opt.nums[(i - 1) / 2], cx + (b + 3) * u, y + (yy + Math.sqrt(1 - ((b + 6) / R) ** 2) * ry * .82) * u); } }
      }
      // 轮廓
      pen(g, foot(wallR(q(1)), by, R, 8, 0, PI * .72), { ...c, w: L, press: [.8, .95, 1.15, 1.2, 1.25, 1.6, 1.35, .4], seed: sd + 1, tip: [1, 26] });
      pen(g, foot(q(-1).M(R + 2, ym + 4.4).C(R + .3, ym + 8, R, ym + 13, R, ym + 20).L(R, by - 1), by, R, 8, 0, PI * .24), { ...c, w: L, press: [.8, .75, .7, .74, .82, 1.2], cut: [[.17, .235], [.66, .685]], seed: sd + 2, tip: [2, 18, 11] });
      // 杯口：一圈，左边捏出流嘴
      const lip = q(1).E(0, ym, rr, ry, 0, PI * .84).C(-rr + .6, ym + 2.2, -rr - 1.6, ym + .2, -rr - 4.4, ym - 2.4).C(-rr - 2.2, ym - 4.6, -rr + 1.6, ym - 4.6, -rr * .86, ym - ry * .51).E(0, ym, rr, ry, PI * 1.17, TAU);
      pen(g, lip, { ...c, w: L * .74, press: [1.3, 1.1, .8, .8, .8, .6, .55, .8, 1.2], tip: [1, 1], seed: sd + 11, wob: .14 });
      pen(g, q(1).E(0, ym + .5, rr - 3, (rr - 3) * K * .92, PI * .1, PI * .86), { ...c, w: L * .3, press: [.5, 1, .5], cut: [[.5, .6]], seed: sd + 12, tip: [8, 8, 5] });
      pen(g, q(1).E(0, ym + .9, rr - 2.6, (rr - 2.6) * K * .92, PI * 1.12, PI * 1.93), { ...c, w: L * .3, press: [.5, 1, .6], cut: [[.36, .44]], seed: sd + 13, tip: [8, 8, 5] });
    };
    return vessel(ctx, { V, box: { x: x - 10, y: y - 8, w: w + 20, h: h + 16 }, lines, u, cx, rimY: y + ym * u, rim: rr * u }, opt, lw);
  }

  /* 试管 */
  function tube(ctx, x, y, w, h, opt = {}) {
    const lw = opt.line || 1.1 + w * .018, u = w / 100, cx = x + w / 2, H = h / u, R = 42, rr = 50, ym = rr * K, sd = opt.seed || 1, q = s => path(cx, y, u, s), t = Math.max(5, 1.8 / u);
    const prof = p => p.M(rr, ym).C(rr, ym + 6, R, ym + 6, R, ym + 14).L(R, H - R).E(0, H - R, R, R, 0, PI / 2);
    const inner = path(cx, y, u).M(R - t, ym).L(R - t, H - R).E(0, H - R, R - t, R - t, 0, PI / 2);
    const V = { cx, wall: wallOf(inner, cx), by: y + (H - t) * u, bry: 0, top: y + (ym + 26) * u };
    const lines = (g, c, L) => {
      pen(g, prof(q(1)).E(0, H - R, R, R, PI / 2, PI * .72), { ...c, w: L, press: [.8, 1, 1.15, 1.2, 1.5, .5], seed: sd + 1, tip: [1, 12] });
      pen(g, prof(q(-1)).p.slice(0, -8), { ...c, w: L, press: [.8, .7, .72, .8, 1.05], cut: [[.14, .21], [.7, .73]], seed: sd + 2, tip: [1, 8, 8] });
      pen(g, q(1).E(0, ym, rr, ym, 0, TAU), { ...c, w: L * .66, press: [1.3, 1, .7, .6, .9], tip: [1, 1], seed: sd + 3, wob: .1 });
      pen(g, q(-1).M(R - t * 2.2, ym + 34).L(R - t * 2.2, H * .62), { ...c, w: L * .34, press: [.4, 1, .5], cut: [[.6, .66]], tip: [6, 8, 5], seed: sd + 4 });
    };
    return vessel(ctx, { V, box: { x: x - 6, y: y - 6, w: w + 12, h: h + 12 }, lines, u, cx, rimY: y + ym * u, rim: rr * u }, opt, lw);
  }

  /* 烧瓶。opt.kind：cone 锥形瓶（默认）、vol 容量瓶、round 圆底烧瓶 */
  function flask(ctx, x, y, w, h, opt = {}) {
    const kind = opt.kind || 'cone', lw = weight(w, opt), u = w / 100, cx = x + w / 2, H = h / u, sd = opt.seed || 1, q = s => path(cx, y, u, s), t = Math.max(3.4, 2.4 / u);
    const arcV = PI * .3, N = kind === 'vol' ? 8.5 : kind === 'round' ? 13 : 15.5, rr = N + 4.5, ym = rr * K + 1, R = 48; let prof, inner, by, top, base = 1;
    if (kind === 'cone') { by = H - 8; const nb = ym + Math.min(26, H * .2);
      prof = p => p.M(rr, ym).C(rr, ym + 3, N, ym + 3, N, ym + 7).L(N, nb).C(N, nb + 8, N + 3, nb + 12, N + 6, nb + 19).L(R - 5, by - 15).C(R - 1.5, by - 7, R, by - 3, R, by);
      inner = path(cx, y, u).M(N - t, ym).L(N - t, nb).C(N - t, nb + 9, N + 1, nb + 14, N + 4 - t, nb + 21).L(R - 6 - t, by - 15).C(R - 3 - t, by - 8, R - t, by - 6, R - t, by - 5); top = nb + 14; }
    else { const Rb = kind === 'vol' ? 46 : 48, cy = H - Rb * (kind === 'vol' ? .93 : 1), j = Math.asin((N + 2) / Rb), yj = cy - Rb * Math.cos(j); by = H; base = kind === 'vol' ? 1 : 0;
      const arc = kind === 'vol' ? arcV : PI / 2;
      prof = p => { p.M(rr, ym).C(rr, ym + 3, N, ym + 3, N, ym + 7).L(N, yj - 6).C(N, yj - 1, N + 1, yj, N + 2, yj + .4).E(0, cy, Rb, Rb, -PI / 2 + j, arc); return p; };
      inner = path(cx, y, u).M(N - t, ym).L(N - t, yj - 4).C(N - t, yj, N, yj + 2, N + 1, yj + t).E(0, cy, Rb - t, Rb - t, -PI / 2 + j, arc); top = yj; }
    const last = inner.p[inner.p.length - 1], V = { cx, wall: wallOf(inner, cx), by: kind === 'cone' ? y + (by - 5) * u : last[1], bry: kind === 'cone' ? (R - t) * .15 * u : (last[0] - cx) * .13, top: y + top * u };
    const lines = (g, c, L, ink) => {
      const a = prof(q(1)), b = prof(q(-1)); if (kind === 'cone') { a.E(0, by, R, 8, 0, PI * .7); b.E(0, by, R, 8, 0, PI * .24); } else if (kind === 'vol') { const X = 46 * Math.cos(arcV), Y = H - 46 * .93 + 46 * Math.sin(arcV); a.C(X - 3, Y + 2.4, X - 4, H - 3.6, X - 6, H - 3).E(0, H - 3, X - 6, 3, 0, PI * .86); b.C(X - 3, Y + 2.4, X - 4, H - 3.6, X - 6, H - 3); }
      else { a.E(0, H - 48, 48, 48, PI / 2, PI * .7); }
      pen(g, a, { ...c, w: L, press: [.75, .9, 1.05, 1.15, 1.25, 1.55, 1.3, .4], seed: sd + 1, tip: [1, 16] });
      pen(g, b, { ...c, w: L, press: [.75, .7, .7, .75, .8, 1.1], cut: kind === 'cone' ? [[.42, .49], [.8, .83]] : [[.5, .56]], seed: sd + 2, tip: [1, 12, 9] });
      pen(g, side(V, V.top + 14 * u, V.by - 6 * u, 1), { ...c, w: L * .34, press: [.5, 1, .8], cut: [[.3, .38], [.76, .81]], seed: sd + 3 });
      if (V.bry > 1) pen(g, path().E(cx, V.by, half(V, V.by), V.bry, PI * .06, PI * .9), { ...c, w: L * .38, press: [1, 1, .4], seed: sd + 4 });
      pen(g, side(V, V.top + 8 * u, V.top + (kind === 'cone' ? 34 : 24) * u, -1, .86), { ...c, w: L * .36, press: [.4, 1, .6], seed: sd + 5 });
      pen(g, q(1).E(0, ym, rr, rr * K, 0, TAU), { ...c, w: L * .62, press: [1.3, 1, .7, .6, .9], tip: [1, 1], seed: sd + 6, wob: .1 });
      if (kind === 'vol') pen(g, q(1).E(0, H * .3, N, N * K, 0, PI), { ...c, w: L * .5, tip: [0, 0], seed: sd + 7, wob: .05 });
      if (kind === 'cone' && opt.marks !== false) for (let i = 0; i < 3; i++) { const yy = lerp(by - 16, by - 40, i / 2), b2 = half(V, y + yy * u) / u; pen(g, q(1).M(b2 * .16, yy + 5).L(b2 * .42, yy + 4.6), { ...c, w: L * .4, tip: [1, 1], seed: sd + 20 + i, wob: .08 }); }
    };
    return vessel(ctx, { V, box: { x: x - 8, y: y - 6, w: w + 16, h: h + 12 }, lines, u, cx, rimY: y + ym * u, rim: rr * u }, opt, lw);
  }

  /* 滴定管。w 是活塞把手的总宽，管子占四成；level 是液面高度，1 是满刻度 */
  function burette(ctx, x, y, w, h, opt = {}) {
    const lw = opt.line || 1.05 + w * .014, u = w / 100, cx = x + w / 2, H = h / u, R = 20, sd = opt.seed || 1, q = s => path(cx, y, u, s), ym = 5, cock = H - Math.min(H * .2, 120), t = Math.max(3, 1.5 / u);
    const inner = path(cx, y, u).M(R - t, ym).L(R - t, cock - 26).C(R - t, cock - 16, 4, cock - 18, 3.6, cock - 8).L(3.4, cock - 2);
    const V = { cx, wall: wallOf(inner, cx), by: y + (cock - 2) * u, bry: 0, top: y + (ym + 20) * u };
    const prof = p => p.M(R + 3, ym).C(R + 3, ym + 4, R, ym + 4, R, ym + 8).L(R, cock - 27).C(R, cock - 15, 7, cock - 18, 7, cock - 9);
    const lines = (g, c, L, ink) => {
      pen(g, prof(q(1)), { ...c, w: L, press: [.8, 1.1, 1.15, 1.2, 1.3], seed: sd + 1, tip: [1, 1] }); pen(g, prof(q(-1)), { ...c, w: L, press: [.8, .72, .75, .8, 1], cut: [[.2, .23], [.6, .62]], seed: sd + 2, tip: [1, 1, 8] });
      pen(g, q(1).E(0, ym, R + 3, (R + 3) * K, 0, TAU), { ...c, w: L * .7, press: [1.3, 1, .7, .6, .9], tip: [1, 1], seed: sd + 3, wob: .1 });
      const n = opt.ticks || 25; for (let i = 0; i <= n; i++) { const yy = lerp(ym + 20, cock - 40, i / n), m = i % 5 === 0; pen(g, q(1).M(m ? -R + 3 : 2, yy + (m ? 1.6 : 2.6)).L(R - 3, yy + 1.4), { ...c, w: L * (m ? .42 : .32), tip: [0, 0], seed: sd + 20 + i, wob: .05 }); }
      // 活塞
      area(g, q(1).M(-11, cock - 9).L(11, cock - 9).L(11, cock + 9).L(-11, cock + 9)); erase(g); ink();
      pen(g, q(1).M(-11, cock - 9).L(11, cock - 9).L(11, cock + 9).L(-11, cock + 9).L(-11, cock - 9), { ...c, w: L * .8, press: [.7, 1, 1.4, 1.2, .7], tip: [0, 0], seed: sd + 5, wob: .1 });
      pen(g, q(1).M(11, cock - 3.4).L(20, cock - 3).L(20, cock + 3).L(11, cock + 3.4), { ...c, w: L * .7, tip: [0, 0], seed: sd + 6, wob: .1 }); area(g, q(1).M(20, cock - 11).C(26, cock - 13, 30, cock - 8, 29, cock).C(30, cock + 8, 26, cock + 13, 20, cock + 11).L(20, cock - 11)); g.fill();
      pen(g, q(-1).M(11, cock - 3.4).L(17, cock - 3).L(17, cock + 3).L(11, cock + 3.4), { ...c, w: L * .7, tip: [0, 0], seed: sd + 7, wob: .1 });
      const e = p => p.M(5, cock + 9).L(4.4, H - 30).C(4.2, H - 18, 2.2, H - 12, 1.8, H); pen(g, e(q(1)), { ...c, w: L * .9, press: [1, 1, .8], tip: [1, 1], seed: sd + 8 }); pen(g, e(q(-1)), { ...c, w: L * .65, press: [1, 1, .8], tip: [1, 1], seed: sd + 9 });
    };
    return vessel(ctx, { V, box: { x: x - 6, y: y - 6, w: w + 12, h: h + 12 }, lines, u, cx, tipY: y + h }, opt, lw);
  }

  /* ---------- 场景里的小件 ---------- */
  /* 洗瓶：塑料挤瓶，弯管朝 opt.dir（1 右，-1 左） */
  function wash(ctx, x, y, w, h, opt = {}) {
    const lw = weight(w, opt), dir = opt.dir || 1, u = w / 100, cx = x + w * (dir > 0 ? .4 : .6), H = h / u, R = 38, dark = !!opt.dark, sd = opt.seed || 1, q = s => path(cx, y, u, s), cap = 37, nb = cap + 14, by = H - 7;
    const prof = p => p.M(17, nb).C(17, nb + 8, R - 2, nb + 4, R, nb + 21).L(R, by), inner = path(cx, y, u).M(15, nb).C(15, nb + 11, R - 7, nb + 9, R - 3, nb + 25).L(R - 3, by - 4);
    const V = { cx, wall: wallOf(inner, cx), by: y + (by - 4) * u, bry: 5.2 * u, top: y + (nb + 8) * u }, d = path(cx, y, u, dir);
    const spout = o => path(cx, y, u, dir).M(-o, cap - 6).L(-o, 14).C(-o, 4 - o * .6, 8, 1.6 - o * .9, 18, 4.6 - o).L(46, 12.4 - o * .86).C(53, 14.6 - o * .8, 56 + o * .3, 18, 57 + o * .34, 27);
    const lines = (g, c, L, ink) => {
      pen(g, q(1).M(1.8, nb).L(1.8, by - 12), { ...c, w: L * .32, press: [.8], seed: sd + 7 }); pen(g, q(-1).M(1.8, nb).L(1.8, by - 12), { ...c, w: L * .32, press: [.8], seed: sd + 8 });
      if (opt.label) { const b = washLabel(x, y, w, h, opt); labelPath(g, b, 0); erase(g); ink(); labelFrame(g, b, L, dark, u); }
      pen(g, side(V, y + (nb + 30) * u, y + (by - 14) * u, 1), { ...c, w: L * .34, press: [.6, 1, .8], cut: [[.4, .5]], seed: sd + 3 });
      pen(g, path().E(cx, V.by, half(V, V.by), V.bry, PI * .06, PI * .86), { ...c, w: L * .38, press: [1, 1, .4], seed: sd + 4 });
      pen(g, q(-1).M(18, nb + 11).C(24, nb + 12, R - 7, nb + 13, R - 5, nb + 27), { ...c, w: L * .38, press: [.4, 1, .7], seed: sd + 5 });
      const a = prof(q(1)).E(0, by, R, 7, 0, PI * .7), b2 = prof(q(-1)).E(0, by, R, 7, 0, PI * .26);
      pen(g, a, { ...c, w: L, press: [.8, 1.1, 1.2, 1.2, 1.6, .4], seed: sd + 1, tip: [1, 14] }); pen(g, b2, { ...c, w: L, press: [.8, .7, .75, .8, 1.1], cut: [[.38, .44]], seed: sd + 2, tip: [1, 12, 8] });
      // 弯管：外粗内细
      area(g, spout(3.2), spout(-3.2).p.slice().reverse()); erase(g); ink();
      pen(g, spout(3.2), { ...c, w: L * .66, press: [.9, .8, .8, .9], tip: [1, 1], seed: sd + 9, wob: .15 }); pen(g, spout(-3.2), { ...c, w: L * .9, press: [1, 1, 1.1, .9], tip: [1, 1], seed: sd + 10, wob: .15 });
      // 螺旋盖：黑的，带竖棱
      const k = q(1).M(-19, cap).E(0, cap, 19, 3, PI, TAU).L(20, nb).E(0, nb, 20, 3.4, 0, PI).L(-19, cap); area(g, k); erase(g); ink();
      if (dark) { g.save(); g.globalAlpha = .4; area(g, k); g.fill(); g.restore(); } else { area(g, k); g.fill(); }
      g.save(); if (!dark) g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) { const X = 19.4 * Math.cos(PI * (1 - (i + .5) / 9)); pen(g, q(1).M(X, cap + 3.4).L(X, nb + 1), { ...c, w: L * .34, tip: [1, 2], seed: sd + 30 + i, wob: .05 }); } g.restore();
      pen(g, k, { ...c, w: L * .6, tip: [0, 0], seed: sd + 11, wob: .1 });
      const ring = q(1).M(-7, cap - 1).L(-6, cap - 8).L(6, cap - 8).L(7, cap - 1); area(g, ring); if (dark) { erase(g); ink(); } else g.fill(); pen(g, ring, { ...c, w: L * .6, tip: [0, 0], seed: sd + 12, wob: .1 });
    };
    if (opt.label && opt.parts !== 'liquid') G0(ctx, washLabel(x, y, w, h, opt), opt);
    return vessel(ctx, { V, box: { x: x - 8, y: y - 6, w: w + 16, h: h + 12 }, lines, u, cx, tip: [cx + dir * 57 * u, y + 28 * u] }, opt, lw);
  }
  function washLabel(x, y, w, h, opt = {}) { const u = w / 100, dir = opt.dir || 1, cx = x + w * (dir > 0 ? .4 : .6), hh = opt.labelH || 40 * u; return { x: cx - 34.6 * u, y: y + h - hh - (opt.labelUp || 26) * u, w: 69.2 * u, h: hh, sag: 3.6 * u, cx }; }
  function G0(ctx, b, opt) { ctx.save(); ctx.fillStyle = css(pal(opt).paper, .87); labelPath(ctx, b, 0); ctx.fill(); ctx.restore(); }

  /* 铁架台：底座、立杆、夹子。hold 是夹子高度（占全高），arm 是夹住的东西离立杆多远 */
  function stand(ctx, x, y, w, h, opt = {}) {
    const dark = !!opt.dark, P = pal(opt), lw = weight(w * 1.4, opt), c = { chalk: dark }, sd = opt.seed || 1, rx = x + w * (opt.rod || .2), by = y + h, bh = Math.max(9, h * .032), hy = y + h * (opt.hold || .2), ax = rx + (opt.arm || w * .4), rr = Math.max(2.2, w * .02);
    layer(ctx, { x: x - 10, y: y - 8, w: w + 20, h: h + 16 }, dark && 'line', g => {
      const ink = () => { g.fillStyle = css(P.ink); }, solid = p => { area(g, p); erase(g); ink(); if (dark) { g.globalAlpha = .4; area(g, p); g.fill(); g.globalAlpha = 1; } else { area(g, p); g.fill(); } pen(g, p, { ...c, w: lw * .7, tip: [0, 0], seed: sd + p.p.length, wob: .12 }); };
      ink(); solid(path().M(rx - rr, y).L(rx + rr, y).L(rx + rr, by - bh).L(rx - rr, by - bh).L(rx - rr, y));
      solid(path().M(x, by - bh * .8).C(x, by - bh * 1.5, x + 3, by - bh * 1.6, x + 8, by - bh * 1.6).L(x + w - 8, by - bh * 1.6).C(x + w - 3, by - bh * 1.6, x + w, by - bh * 1.5, x + w, by - bh * .8).L(x + w, by).L(x, by).L(x, by - bh * .8));
      solid(path().M(rx - rr * 2.6, hy - rr * 2.4).L(rx + rr * 3, hy - rr * 2.4).L(rx + rr * 3, hy + rr * 2.4).L(rx - rr * 2.6, hy + rr * 2.4).L(rx - rr * 2.6, hy - rr * 2.4)); solid(path().M(rx - rr * 6, hy - rr * 1.4).L(rx - rr * 4, hy - rr * 1.6).L(rx - rr * 4, hy + rr * 1.6).L(rx - rr * 6, hy + rr * 1.4).L(rx - rr * 6, hy - rr * 1.4)); solid(path().M(rx + rr * 3, hy - rr).L(ax - (opt.grip || 8) - 2, hy - rr).L(ax - (opt.grip || 8) - 2, hy + rr).L(rx + rr * 3, hy + rr).L(rx + rr * 3, hy - rr));
    });
    return { grip: [ax, hy], base: by - bh * 1.6 };
  }
  // 夹子的两片爪，画在被夹住的东西前面
  function claw(ctx, x, y, r, opt = {}) {
    const dark = !!opt.dark, P = pal(opt), lw = opt.line || 2;
    layer(ctx, { x: x - r * 3, y: y - r * 2, w: r * 6, h: r * 4 }, dark && 'line', g => { g.fillStyle = css(P.ink); pen(g, path().M(x - r - 3, y - 2).C(x - r * .4, y + 3.4, x + r * .4, y + 3.4, x + r + 3, y - 1), { w: lw * 1.9, chalk: dark, tip: [1, 1], press: [1.1, .9, 1.1], seed: 3 }); });
  }

  /* 胶头滴管：尖端在 (x, y)，往上长 h。squeeze 0..1 捏胶头；liquid 里面吸的液 */
  function dropper(ctx, x, y, h, opt = {}) {
    const dark = !!opt.dark, P = pal(opt), u = h / 170, lw = opt.line || 1.2 + h * .006, top = y - h, sq = opt.squeeze || 0, q = s => path(x, top, u, s), c = { chalk: dark }, sd = opt.seed || 1, T = opt.liquid && tones(opt.liquid, opt);
    layer(ctx, { x: x - 22 * u, y: top - 6, w: 44 * u, h: h + 12 }, dark && 'line', g => {
      const ink = () => { g.fillStyle = css(P.ink); }, prof = p => p.M(7.6, 42).L(7.6, 122).C(7.6, 132, 2.6, 134, 2.4, 144).L(1.8, 170);
      ink(); const a = prof(q(1)), b = prof(q(-1));
      if (T) { const lv = lerp(120, 74, opt.liquid.level == null ? 1 : opt.liquid.level); if (!T.clear) { g.fillStyle = css(T.base); area(g, q(1).M(-6, lv).L(6, lv).L(6, 122).C(6, 131, 1.6, 134, 1.4, 144).L(1, 169).L(-1, 169).L(-1.4, 144).C(-1.6, 134, -6, 131, -6, 122)); g.fill(); g.fillStyle = css(T.shade); area(g, q(1).M(2, lv).L(6, lv).L(6, 122).C(6, 131, 1.6, 134, 1.4, 144).L(1, 160)); g.fill(); } ink(); pen(g, q(1).E(0, lv, 6.4, 1.5, PI, 0), { ...c, w: lw * .5, tip: [0, 0], seed: 3, wob: .05 }); if (T.clear) for (let i = 0; i < 4; i++) pen(g, q(1).M(i % 2 ? -4 : -1, lv + 7 + i * 7).L(i % 2 ? 1 : 4, lv + 7 + i * 7), { ...c, w: lw * .36, tip: [2, 2], seed: 8 + i }); }
      pen(g, a, { ...c, w: lw * .95, press: [1, 1.1, 1.1, 1], tip: [1, 1], seed: sd + 1 }); pen(g, b, { ...c, w: lw * .66, press: [1, 1, 1, 1], cut: [[.3, .36]], tip: [1, 1, 5], seed: sd + 2 });
      pen(g, q(1).E(0, 170, 1.8, .6, 0, PI), { ...c, w: lw * .5, tip: [0, 0], seed: 5, wob: 0 });
      g.save(); g.translate(x, 0); g.scale(1 - sq * .32, 1); g.translate(-x, 0); bulb(g, x, top + 42 * u, u * 1.36, lw, dark, sd, ink); g.restore();
    });
    return { tip: [x, y] };
  }

  /* 一根插在液体里的圆棒：kind 'temp' 温度计、'ph' 复合电极、'rod' 玻璃棒。(x0,y0) 上端，(x1,y1) 下端 */
  function probe(ctx, kind, x0, y0, x1, y1, opt = {}) {
    const dark = !!opt.dark, P = pal(opt), L = Math.hypot(x1 - x0, y1 - y0), an = Math.atan2(y1 - y0, x1 - x0) - PI / 2, lw = opt.line || 2.2, r = opt.r || (kind === 'ph' ? 8 : 4.6), c = { chalk: dark, wob: .12 }, sd = opt.seed || 1;
    const b = { x: Math.min(x0, x1) - r * 3, y: Math.min(y0, y1) - r * 3, w: Math.abs(x1 - x0) + r * 6, h: Math.abs(y1 - y0) + r * 6 };
    layer(ctx, b, dark && 'line', g => {
      const ink = () => { g.fillStyle = css(P.ink); }; g.translate(x0, y0); g.rotate(an); ink();
      if (kind === 'temp') {
        const e = p => p.M(r, 0).L(r, L - r * 3.4).C(r, L - r * 2.6, r * .82, L - r * 2.4, r * .82, L - r * 2).L(r * .82, L - r * .9).C(r * .82, L - r * .1, r * .3, L, 0, L);
        pen(g, e(path()), { ...c, w: lw * .9, press: [.9, 1, 1.1, 1.2], tip: [1, 1], seed: sd }); pen(g, e(path(0, 0, 1, -1)), { ...c, w: lw * .62, cut: [[.3, .34], [.7, .73]], tip: [1, 1, 5], seed: sd + 1 });
        pen(g, path().E(0, 0, r, r * .5, PI, TAU), { ...c, w: lw * .7, tip: [1, 1], seed: sd + 2 });
        pen(g, path().M(0, L * (1 - (opt.value || .5))).L(0, L - r * 2.4), { ...c, w: lw * .62, tip: [1, 0], seed: sd + 3, wob: 0 }); area(g, path().E(0, L - r * 1.45, r * .46, r * 1.1, 0, TAU)); g.fill();
        for (let i = 0; i < 26; i++) { const y = lerp(r * 4, L - r * 5, i / 25), m = i % 5 === 0; pen(g, path().M(r * (m ? .25 : .5), y).L(r * .92, y), { ...c, w: lw * .32, tip: [0, 0], seed: 9 + i, wob: 0 }); }
      } else if (kind === 'ph') {
        const e = p => p.M(r, 26).L(r, L - r * 1.7).C(r, L - r * 1.1, r * .78, L - r * .8, r * .78, L - r * .7).C(r * .82, L - r * .2, r * .4, L, 0, L);
        pen(g, e(path()), { ...c, w: lw, press: [1, 1.1, 1.2], tip: [1, 1], seed: sd }); pen(g, e(path(0, 0, 1, -1)), { ...c, w: lw * .66, cut: [[.4, .44]], tip: [1, 1, 6], seed: sd + 1 });
        pen(g, path().M(-r, L - r * 1.7).L(r, L - r * 1.7), { ...c, w: lw * .5, tip: [0, 0], seed: sd + 2 }); pen(g, path().M(0, 28).L(0, L - r * 1.2), { ...c, w: lw * .4, tip: [0, 2], seed: sd + 3 });
        area(g, path().E(0, L - r * .74, r * .36, r * .36, 0, TAU)); g.fill();
        const cap = path().M(-r * 1.05, 26).L(-r * 1.05, 10).C(-r * 1.05, 5, -r * .5, 3, -r * .42, -2).L(r * .42, -2).C(r * .5, 3, r * 1.05, 5, r * 1.05, 10).L(r * 1.05, 26).L(-r * 1.05, 26); area(g, cap);
        if (dark) { g.save(); g.globalAlpha = .4; g.fill(); g.restore(); } else g.fill(); pen(g, cap, { ...c, w: lw * .7, tip: [0, 0], seed: sd + 4 });
        g.save(); if (!dark) g.globalCompositeOperation = 'destination-out'; for (const y of [13, 16.5, 20]) pen(g, path().M(-r * .7, y).L(r * .7, y), { ...c, w: lw * .4, tip: [1, 1], seed: sd + y, wob: 0 }); g.restore();
      } else { pen(g, path().M(r, 0).L(r, L - r).E(0, L - r, r, r, 0, PI / 2), { ...c, w: lw, tip: [1, 1], seed: sd }); pen(g, path(0, 0, 1, -1).M(r, 0).L(r, L - r).E(0, L - r, r, r, 0, PI / 2), { ...c, w: lw * .66, cut: [[.4, .5]], tip: [1, 1, 6], seed: sd + 1 }); pen(g, path().E(0, 0, r, r * .4, 0, TAU), { ...c, w: lw * .6, tip: [0, 0], seed: sd + 2 }); }
    });
  }

  function fit(cv, w, h) {                              // 按 devicePixelRatio 定画布大小，返回缩放好的 ctx
    const d = Math.min(document.documentElement.classList.contains('dark') ? 2 : 3, window.devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return g;
  }

  window.Glass = { boil: 0, toothMask: soft, dust, bottle, beaker, tube, flask, burette, wash, stand, claw, dropper, probe, labelBox, washLabel, labelPath, labelFrame, fit, THEME, HEAD, pen, path, noise, rng, mix, css, toLch, fromLch, tones, trace, area, layer, erase, lerp, clamp, smooth };
})();
