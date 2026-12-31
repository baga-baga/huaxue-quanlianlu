/* plot.js：互动图的画图工具。画法和全书一样：白天墨线，夜里粉笔，字用楷体。依赖 glass.js、ink.js、core.js，样式在 plot.css。
   互动图的代码在 src/<节>.widgets.js 里，写成 W('id', (el, Plot) => { const p = Plot.make(el, {…}); p.draw = g => {…}; p.redraw(); })。
   Plot.mount(box, 节)     把正文里的 <div class="widget" data-w data-title data-caption> 画出来，出错只影响这一格
   Plot.ph()               电极电势现在写 φ 还是 E
   Plot.make / controls / readout / drill / pick / sciTex / fmt / tex / niceStep   给互动图代码用，接口不变 */
(function () {
  'use strict';
  const { pen, path, area, layer } = Glass, TAU = Math.PI * 2;
  const DPR = () => Math.min(window.devicePixelRatio || 1, 2.5);
  const css = (el, n) => getComputedStyle(el).getPropertyValue(n).trim();
  let KAI = ''; const kai = () => KAI || (KAI = css(document.documentElement, '--kai') || 'serif');
  function hexA(c, a) {
    if (a == null || a >= 1) return c;
    c = String(c).trim();
    let m = /^#([0-9a-f]{3})$/i.exec(c);
    if (m) c = '#' + m[1].split('').map(h => h + h).join('');
    m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c);
    if (m) return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`;
    m = /^rgba?\(([^)]+)\)$/i.exec(c);
    if (m) { const p = m[1].split(',').map(s => s.trim()); return `rgba(${p[0]},${p[1]},${p[2]},${a})`; }
    return c;
  }
  /* 颜色从 Ink.C 取。能分开几条线的只有墨、蓝、红、绿、赭五样，紫只给高锰酸钾和氯配合物那两条线。
     赭线、绿线、紫线没有指定线型时自动画成长划、点划、双点划，不看颜色也分得开 */
  let pal = null, palFor = null;
  function palette() {
    if (pal && palFor === Ink.C) return pal; palFor = Ink.C;
    const C = Ink.C, s = Ink.css, amber = Ink.hex(css(document.documentElement, '--amber') || '#a85a00'), vio = Ink.dark ? [214, 172, 236] : [107, 40, 128];
    pal = { ink: s(C.ink), ink2: s(C.ink2), muted: s(C.ink2), grid: s(C.rule), rule: s(C.rule), bg: s(C.paper), hl: s(C.rule), accent: s(C.blue), blue: s(C.blue), red: s(C.red), green: s(C.green), teal: s(C.ink), orange: s(amber), violet: s(vio), magenta: s(C.red), grey: s(C.ink2), a: hexA };
    pal.series = [pal.blue, pal.red, pal.ink, pal.green, pal.orange];
    pal.dash = { [pal.orange]: [15, 5], [pal.green]: [13, 4, 2, 4], [pal.violet]: [13, 3.5, 2, 3.5, 2, 3.5] };
    return pal;
  }

  /* 电极电势写 φ 还是 E，跟着设置走。图里写这个记号的地方都用 Plot.ph() 和 \\ph；换了设置，把这几节的图重画一遍 */
  const ph = () => App.set.phi ? 'φ' : 'E', hasPh = sec => /^s(73|74|75|77|84|92|103)-/.test(sec);

  // 普通文字里写成 c_sp、αY(H) 的，下标放下来；画布上写不了下标，写成 c(sp)
  const low = s => App.esc(s).replace(/c_sp/g, 'c<sub>sp</sub>').replace(/αY\(H\)/g, 'α<sub>Y(H)</sub>');

  function niceStep(span, target) {
    const raw = span / Math.max(1, target);
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / p;
    return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
  }
  function fmt(v, d) {
    if (!isFinite(v)) return v > 0 ? '∞' : v < 0 ? '−∞' : 'NaN';
    if (d == null) d = 4;
    let s = (+v.toFixed(d)).toString();
    if (s === '-0') s = '0';
    return s.replace('-', '−');
  }
  function piLabel(k) { // k = multiple of pi/2
    const num = k, den = 2;
    if (num === 0) return '0';
    const g = (a, b) => b ? g(b, a % b) : Math.abs(a);
    const q = g(num, den); const n = num / q, d = den / q;
    const sgn = n < 0 ? '−' : '';
    const an = Math.abs(n);
    return sgn + (an === 1 ? '' : an) + 'π' + (d === 1 ? '' : '/' + d);
  }


  /* ---------- 笔 ---------- */
  // 折线裁到画布外 14 像素为止，免得一条很陡的线走上几万个点
  function clip(pts, W, H) {
    const m = 14, x0 = -m, y0 = -m, x1 = W + m, y1 = H + m, out = []; let cur = null;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay; let t0 = 0, t1 = 1, ok = true;
      for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) { if (p === 0) { if (q < 0) { ok = false; break; } } else { const r = q / p; if (p < 0) { if (r > t1) { ok = false; break; } if (r > t0) t0 = r; } else { if (r < t0) { ok = false; break; } if (r < t1) t1 = r; } } }
      if (!ok) { cur = null; continue; }
      if (!cur || t0 > 0) { cur = [[ax + dx * t0, ay + dy * t0]]; out.push(cur); }
      cur.push([ax + dx * t1, ay + dy * t1]); if (t1 < 1) cur = null;
    }
    return out;
  }
  function cuts(len, d) { const c = [], n = d.length; let s = 0, i = 0; while (s < len && c.length < 400) { const on = d[i % n], off = d[(i + 1) % n]; if (s + on < len) c.push([(s + on) / len, Math.min(1, (s + on + off) / len)]); s += on + off; i += 2; } if (c.length && c[c.length - 1][1] >= 1) c[c.length - 1][1] = 1; return c; }

  function make(host, o) {
    o = Object.assign({ x: [-5, 5], y: [-3, 3], height: null, equal: false, axes: true, grid: true, pad: 6 }, o || {});
    const fig = document.createElement('div');
    fig.className = 'w-fig';
    if (o.height) fig.style.height = (typeof o.height === 'number' ? o.height + 'px' : o.height);
    const cv = document.createElement('canvas');
    const ov = document.createElement('div'); ov.className = 'ov';
    fig.append(cv, ov);
    if (o.before) host.insertBefore(fig, o.before); else host.appendChild(fig);
    const ctx = cv.getContext('2d'); let q = ctx, words = [], count = 0;
    const p = { el: fig, canvas: cv, ctx, opts: o, x: o.x.slice(), y: o.y.slice(), draw: null, W: 0, H: 0 };
    let vx = p.x.slice(), vy = p.y.slice();

    function fixView() {
      vx = p.x.slice(); vy = p.y.slice();
      if (o.equal && p.W > 0 && p.H > 0) {
        const sx = p.W / (vx[1] - vx[0]), sy = p.H / (vy[1] - vy[0]);
        if (sx > sy) { const w = p.W / sy, c = (vx[0] + vx[1]) / 2; vx = [c - w / 2, c + w / 2]; }
        else { const h = p.H / sx, c = (vy[0] + vy[1]) / 2; vy = [c - h / 2, c + h / 2]; }
      }
    }
    const X = x => (x - vx[0]) / (vx[1] - vx[0]) * p.W;
    const Y = y => p.H - (y - vy[0]) / (vy[1] - vy[0]) * p.H;
    const IX = px => vx[0] + px / p.W * (vx[1] - vx[0]);
    const IY = py => vy[0] + (p.H - py) / p.H * (vy[1] - vy[0]);
    p.toPx = (x, y) => [X(x), Y(y)];
    p.fromPx = (px, py) => [IX(px), IY(py)];
    p.view = () => ({ x: vx.slice(), y: vy.slice() });
    p.setView = (x, y) => { if (x) p.x = x.slice(); if (y) p.y = y.slice(); p.redraw(); };

    // 一笔：pts 是像素坐标的折线
    function stroke(pts, op, def, auto) {
      const col = op.color || def || g.c.ink, w = Math.max(.6, (op.width || 2) * .86), d = op.dash ? (Array.isArray(op.dash) ? op.dash : [6, 5]) : auto && op.dash === undefined ? g.c.dash[col] : null;
      q.fillStyle = hexA(col, op.alpha);
      for (const s of clip(pts, p.W, p.H)) {
        let len = 0; for (let i = 1; i < s.length; i++) len += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); if (len < .6) continue;
        pen(q, s, { w, press: len < 30 ? [1] : [1, 1.1, .94, 1.08, 1], tip: d ? [0, 0, .8] : [1, 1], cut: d ? cuts(len, d) : [], wob: w < 1.2 ? .14 : .09, seed: 11 + (count++ % 60), chalk: Ink.dark });
      }
    }
    const ring = (x, y, rx, ry) => path().E(x, y, rx, ry || rx, -.5, TAU - .5).p;
    const g = {
      get ctx() { return q; }, X, Y, IX, IY,
      get W() { return p.W; }, get H() { return p.H; },
      get x0() { return vx[0]; }, get x1() { return vx[1]; }, get y0() { return vy[0]; }, get y1() { return vy[1]; },
      get px() { return (vx[1] - vx[0]) / p.W; }, get py() { return (vy[1] - vy[0]) / p.H; },
      c: null,
      grid(op) {
        op = op || {};
        const sx = op.x || o.xstep || niceStep(vx[1] - vx[0], p.W / 70), sy = op.y || o.ystep || niceStep(vy[1] - vy[0], p.H / 60), ln = (a, b, c, d) => pen(q, [[a, b], [c, d]], { w: .7, tip: [0, 0], wob: .1, seed: 40 + a + b });
        q.save(); q.fillStyle = g.c.grid; q.globalAlpha = Ink.dark ? .5 : .62;
        for (let x = Math.ceil(vx[0] / sx) * sx; x <= vx[1]; x += sx) ln(X(x), 0, X(x), p.H);
        for (let y = Math.ceil(vy[0] / sy) * sy; y <= vy[1]; y += sy) ln(0, Y(y), p.W, Y(y));
        q.restore();
      },
      axes(op) {
        op = Object.assign({ ticks: true, xlabel: o.xlabel == null ? 'x' : o.xlabel, ylabel: o.ylabel == null ? 'y' : o.ylabel }, op || {});
        const ax = Math.min(Math.max(0, vy[0]), vy[1]), ay = Math.min(Math.max(0, vx[0]), vx[1]);
        const AY = Math.min(p.H - 1.2, Math.max(1.2, Y(ax))), AX = Math.min(p.W - 1.2, Math.max(1.2, X(ay))), ln = (pts, w, seed) => pen(q, pts, { w, press: [.9, 1.1, 1], tip: [1, 1], wob: .14, seed, chalk: Ink.dark });
        q.fillStyle = g.c.ink;
        ln([[0, AY], [p.W - 2, AY]], 1.5, 2); ln([[AX, p.H], [AX, 2]], 1.5, 3);
        ln([[p.W - 8, AY - 4], [p.W - 1.4, AY], [p.W - 8, AY + 4]], 1.4, 4); ln([[AX - 4, 8], [AX, 1.4], [AX + 4, 8]], 1.4, 5);
        if (op.ticks) {
          const small = p.W < 520;
          const usePi = op.pi || o.pi;
          let sx = op.xstep || o.xstep || niceStep(vx[1] - vx[0], p.W / (small ? 90 : 70));
          if (usePi) { sx = Math.PI / 2; if ((vx[1] - vx[0]) / sx > (small ? 8 : 14)) sx = Math.PI; }
          const sy = op.ystep || o.ystep || niceStep(vy[1] - vy[0], p.H / 55);
          const xBelow = AY < p.H - 24, yLeft = AX > 36;
          for (let x = Math.ceil(vx[0] / sx) * sx; x <= vx[1] + 1e-9; x += sx) {
            if (Math.abs(x - ay) < sx * 1e-6) continue;
            const Xp = X(x); if (Xp < 14 || Xp > p.W - 14) continue;
            q.fillStyle = g.c.ink; ln([[Xp, AY + (xBelow ? 0 : 4)], [Xp, AY - (xBelow ? 4 : 0)]], 1, 6);
            const lab = usePi ? piLabel(Math.round(x / (Math.PI / 2))) : (op.xfmt ? op.xfmt(x) : fmt(x, 6));
            g._label(lab, Xp, xBelow ? AY + 5 : AY - 5, 'center', xBelow ? 'top' : 'bottom');
          }
          for (let y = Math.ceil(vy[0] / sy) * sy; y <= vy[1] + 1e-9; y += sy) {
            if (Math.abs(y - ax) < sy * 1e-6) continue;
            const Yp = Y(y); if (Yp < 12 || Yp > p.H - 12) continue;
            q.fillStyle = g.c.ink; ln([[AX, Yp], [AX + 4, Yp]], 1, 7);
            g._label(op.yfmt ? op.yfmt(y) : fmt(y, 6), yLeft ? AX - 6 : AX + 6, Yp, yLeft ? 'right' : 'left', 'middle');
          }
          if (ax === 0 && ay === 0) g._label('O', AX - 6, AY + 5, 'right', 'top');
        }
        if (op.xlabel) g._label(op.xlabel, p.W - 6, AY > 30 ? AY - 8 : AY + 8, 'right', AY > 30 ? 'bottom' : 'top', true);
        if (op.ylabel) g._label(op.ylabel, AX < p.W - 60 ? AX + 8 : AX - 8, 6, AX < p.W - 60 ? 'left' : 'right', 'top', true);
      },
      // 字先记下来，等线都画完再一起写：楷体，不小于 13 像素，挤在一起的错开
      _label(s, x, y, al, bl, it) { if (s !== '') words.push({ s: String(s).replace('c_sp', 'c(sp)'), x, y, al, bl, size: 13, col: it ? g.c.ink : g.c.muted, tick: !it, axis: it }); },
      fn(f, op) {
        op = op || {}; const a = op.from != null ? op.from : vx[0], b = op.to != null ? op.to : vx[1];
        const n = op.n || Math.max(200, Math.ceil(p.W * 1.1)); let run = [], lastY = null; const runs = [run];
        for (let i = 0; i <= n; i++) {
          const x = a + (b - a) * i / n; let y;
          try { y = f(x); } catch (e) { y = NaN; }
          const Yp = Y(y);
          if (!isFinite(y) || !isFinite(Yp) || Math.abs(Yp) > p.H * 20 || lastY != null && Math.abs(Yp - lastY) > p.H * 1.5) { run = []; runs.push(run); lastY = null; if (!isFinite(Yp) || Math.abs(Yp) > p.H * 20) continue; }
          run.push([X(x), Yp]); lastY = Yp;
        }
        runs.forEach(r => stroke(r, op, g.c.accent, true));
      },
      curve(fxy, t0, t1, op) {
        op = op || {}; const n = op.n || 600; let run = []; const runs = [run];
        for (let i = 0; i <= n; i++) {
          const t = t0 + (t1 - t0) * i / n; let v;
          try { v = fxy(t); } catch (e) { v = null; }
          if (!v || !isFinite(v[0]) || !isFinite(v[1])) { run = []; runs.push(run); continue; }
          run.push([X(v[0]), Y(v[1])]);
        }
        if (op.fill) { q.fillStyle = hexA(op.fill, op.fillAlpha == null ? .2 : op.fillAlpha); runs.forEach(r => { if (r.length > 2) { area(q, r); q.fill(); } }); }
        runs.forEach(r => stroke(r, op, g.c.accent, true));
      },
      line(x1, y1, x2, y2, op) { stroke([[X(x1), Y(y1)], [X(x2), Y(y2)]], op || {}, g.c.ink); },
      lineThrough(x0, y0, k, op) {
        if (!isFinite(k)) { g.vline(x0, op); return; }
        g.line(vx[0], y0 + k * (vx[0] - x0), vx[1], y0 + k * (vx[1] - x0), op);
      },
      arrow(x1, y1, x2, y2, op) {
        op = op || {}; const h = op.head || 9;
        const a1 = X(x1), b1 = Y(y1), a2 = X(x2), b2 = Y(y2), ang = Math.atan2(b2 - b1, a2 - a1), len = Math.hypot(a2 - a1, b2 - b1), k = Math.min(h, len * .8);
        if (len < .6) return; stroke([[a1, b1], [a2 - Math.cos(ang) * k * .7, b2 - Math.sin(ang) * k * .7]], op, g.c.ink);
        const at = (r, t) => [a2 - r * Math.cos(ang + t), b2 - r * Math.sin(ang + t)]; q.fillStyle = hexA(op.color || g.c.ink, op.alpha); area(q, [[a2, b2], at(k * 1.1, -.4), at(k * .74, 0), at(k * 1.1, .4)]); q.fill();
      },
      poly(pts, op) {
        op = op || {}; if (!pts.length) return; const a = pts.map(v => [X(v[0]), Y(v[1])]); if (op.close !== false) a.push(a[0]);
        if (op.fill) { q.fillStyle = hexA(op.fill, op.alpha == null ? .25 : op.alpha); area(q, a); q.fill(); }
        if (op.stroke || !op.fill) stroke(a, Object.assign({}, op, { color: op.stroke || op.color, alpha: op.strokeAlpha }), g.c.ink);
      },
      rect(x, y, w, h, op) { g.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], op); },
      circle(cx, cy, r, op) {
        op = op || {}; const a = ring(X(cx), Y(cy), Math.abs(X(cx + r) - X(cx)), Math.abs(Y(cy + r) - Y(cy)));
        if (op.fill) { q.fillStyle = hexA(op.fill, op.alpha == null ? .2 : op.alpha); area(q, a); q.fill(); }
        if (op.stroke !== false) stroke(a, Object.assign({}, op, { color: op.stroke || op.color, alpha: op.strokeAlpha }), g.c.ink);
      },
      dot(x, y, op) {
        op = op || {}; const r = op.r || 4.5, a = X(x), b = Y(y), col = op.color || g.c.ink;
        q.save(); q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; area(q, ring(a, b, op.hollow ? r : r + 1.4)); q.fill(); q.restore();
        if (op.hollow) stroke(ring(a, b, r), { color: col, width: 2 }); else { q.fillStyle = col; area(q, ring(a, b, r, r * .96)); q.fill(); }
        if (op.label) g.text(x, y, op.label, { dx: op.dx == null ? 8 : op.dx, dy: op.dy == null ? -10 : op.dy, color: op.labelColor || op.color, align: op.align || 'left' });
      },
      text(x, y, s, op) {
        op = op || {}; if (s == null || s === '') return;
        words.push({ s: String(s), x: X(x) + (op.dx || 0), y: Y(y) + (op.dy || 0), al: op.align || 'left', bl: op.base || 'middle', size: op.size && op.size < 10 ? op.size + 1.5 : Math.max(13, op.size || 14), bold: op.bold, col: op.color || g.c.ink, halo: op.halo !== false });
      },
      tex(x, y, t, op) {
        op = op || {}; const d = document.createElement('div'); d.className = 'tx';
        d.style.left = (X(x) + (op.dx || 0)) + 'px'; d.style.top = (Y(y) + (op.dy || 0)) + 'px';
        if (op.color) d.style.color = op.color;
        if (op.size) d.style.fontSize = Math.max(13, op.size) + 'px';
        const an = op.anchor || 'c';
        d.style.transform = an === 'l' ? 'translate(0,-50%)' : an === 'r' ? 'translate(-100%,-50%)' : an === 't' ? 'translate(-50%,0)' : an === 'b' ? 'translate(-50%,-100%)' : 'translate(-50%,-50%)';
        renderTex(d, t, false); ov.appendChild(d);
      },
      fillBetween(f1, f2, a, b, op) {
        op = op || {}; const n = op.n || 300; const top = [], bot = [];
        for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; const y1 = f1(x), y2 = typeof f2 === 'function' ? f2(x) : (f2 || 0); if (isFinite(y1) && isFinite(y2)) { top.push([x, y1]); bot.push([x, y2]); } }
        g.poly(top.concat(bot.reverse()), { fill: op.fill || g.c.accent, alpha: op.alpha == null ? .22 : op.alpha, stroke: op.stroke, width: op.width });
      },
      vline(x, op) { g.line(x, vy[0], x, vy[1], Object.assign({ color: g.c.muted, width: 1.4, dash: true }, op)); },
      hline(y, op) { g.line(vx[0], y, vx[1], y, Object.assign({ color: g.c.muted, width: 1.4, dash: true }, op)); },
      band(y0, y1, op) { op = op || {}; g.poly([[vx[0], y0], [vx[1], y0], [vx[1], y1], [vx[0], y1]], { fill: op.fill || g.c.accent, alpha: op.alpha == null ? .14 : op.alpha }); },
      vband(x0, x1, op) { op = op || {}; g.poly([[x0, vy[0]], [x1, vy[0]], [x1, vy[1]], [x0, vy[1]]], { fill: op.fill || g.c.accent, alpha: op.alpha == null ? .14 : op.alpha }); },
      clear() { q.clearRect(0, 0, p.W, p.H); ov.textContent = ''; }
    };
    p.g = g;

    /* 写字：先量，出边的推回来，和前面的字叠上了就上下挪一点；刻度数字让位给图上的字 */
    function write() {
      const W = p.W, H = p.H, put = []; ctx.lineJoin = 'round';
      for (const t of words) {
        t.font = `${t.bold ? 700 : 400} ${t.size}px ${kai()}`; ctx.font = t.font; t.w = ctx.measureText(t.s).width; if (!t.tick && t.w > W - 6) { t.size = Math.max(11.5, t.size * (W - 6) / t.w); t.font = t.font.replace(/[\d.]+px/, t.size + 'px'); ctx.font = t.font; t.w = ctx.measureText(t.s).width; }
        t.h = t.size * 1.12; t.l = t.al === 'center' ? t.x - t.w / 2 : t.al === 'right' ? t.x - t.w : t.x; t.t = t.bl === 'top' ? t.y : t.bl === 'bottom' || t.bl === 'alphabetic' ? t.y - t.h : t.y - t.h / 2;
        if (!t.tick) { t.l = Math.max(2, Math.min(W - 2 - t.w, t.l)); t.t = Math.max(1, Math.min(H - 1 - t.h, t.t)); }
      }
      const over = (a, b, t, m) => Math.min(a.l + a.w, b.l + b.w) - Math.max(a.l, b.l) > Math.min(m, a.tick && b.tick ? m : -4) && Math.min(t + a.h, b.t + b.h) - Math.max(t, b.t) > m + 1;
      const free = (a, t) => t >= 0 && t + a.h <= H && !put.some(b => over(a, b, t, 1.5));
      for (const t of words.filter(t => !t.tick).sort((a, b) => (a.axis ? 1 : 0) - (b.axis ? 1 : 0))) { if (!free(t, t.t)) for (let d = 2; d <= 20; d += 2) { if (free(t, t.t - d)) { t.t -= d; break; } if (free(t, t.t + d)) { t.t += d; break; } } put.push(t); }
      for (const t of words.filter(t => t.tick)) if (t.l >= 0 && t.l + t.w <= W && !put.some(b => over(t, b, t.t, b.tick ? 1 : -2))) put.push(t);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; p.words = put;
      for (const t of put) { ctx.font = t.font; if (t.halo !== false) { ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText(t.s, t.l, t.t + t.h / 2); ctx.globalCompositeOperation = 'source-over'; } }
      for (const t of put) { ctx.font = t.font; ctx.fillStyle = t.col; ctx.fillText(t.s, t.l, t.t + t.h / 2); }
    }
    // 同一帧里要求重画好几次的，只画第一次和最后一次
    let at = -99, late = 0;
    p.redraw = () => { if (performance.now() - at > 14) return now(); if (!late) late = requestAnimationFrame(() => { late = 0; now(); }); };
    const now = p.now = function () {
      const W = fig.clientWidth, H = fig.clientHeight;
      if (!W || !H) return; at = performance.now();
      const d = DPR();
      if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
      p.W = W; p.H = H; fixView();
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      g.c = palette(); q = ctx; g.clear(); words = []; count = 0; p.bad = null;
      const all = c => { q = c; if (o.grid) g.grid(); if (o.axes) g.axes(o.axesOpts); if (p.draw) try { p.draw(g); } catch (e) { console.error(e); p.bad = e; } };
      if (Ink.dark) layer(ctx, { x: 0, y: 0, w: W, h: H }, 'soft', all); else all(ctx);
      q = ctx; write(); if (p.bad) { const m = document.createElement('p'); m.className = 'w-oops'; m.textContent = '这一步没算出来，换个数试试。'; ov.append(m); } at = performance.now();
    };
    // 手指 ------------------------------------------------------------
    let drag = null, touchPick = false, due = 0;       // touchPick：手指点的，把手的命中范围放大
    const soon = () => { if (!due) due = requestAnimationFrame(() => { due = 0; now(); }); };
    const hit = [];
    p.onDrag = function (pick, move, end) { hit.push({ pick, move, end }); fig.style.cursor = 'crosshair'; };
    const pos = e => { const r = cv.getBoundingClientRect(); const px = e.clientX - r.left, py = e.clientY - r.top; return { px, py, x: IX(px), y: IY(py) }; };
    const pickAt = v => { for (const h of hit) { const hd = h.pick(v.x, v.y, v.px, v.py); if (hd != null && hd !== false) return { h, hd }; } return null; };
    cv.addEventListener('pointerdown', e => {
      const v = pos(e); touchPick = e.pointerType === 'touch';
      const d = pickAt(v);
      if (d) { drag = d; cv.setPointerCapture(e.pointerId); d.h.move(d.hd, v.x, v.y, v); soon(); e.preventDefault(); return; }
      if (p.onClick) { p.onClick(v.x, v.y, v); }
    });
    // .w-fig 允许上下滚页面；只有按在把手上的那根手指才留给拖动
    cv.addEventListener('touchstart', e => {
      if (drag) { e.preventDefault(); return; }
      if (e.touches.length !== 1 || !hit.length) return;
      touchPick = true;
      if (pickAt(pos(e.touches[0]))) e.preventDefault();
    }, { passive: false });
    cv.addEventListener('pointermove', e => {
      const v = pos(e);
      if (drag) { drag.h.move(drag.hd, v.x, v.y, v); soon(); e.preventDefault(); }
      else if (p.onHover) p.onHover(v.x, v.y, v);
    });
    const up = () => { if (drag) { if (drag.h.end) drag.h.end(drag.hd); drag = null; soon(); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { if (!drag && p.onHover) p.onHover(null, null, null); });
    p.dragPoints = function (getPts, onMove, radius) {
      p.onDrag((x, y, px, py) => {
        const pts = getPts(); let best = -1, bd = radius || (touchPick ? 24 : 16);
        pts.forEach((v, i) => { const d = Math.hypot(X(v[0]) - px, Y(v[1]) - py); if (d < bd) { bd = d; best = i; } });
        return best >= 0 ? best : null;
      }, (i, x, y) => onMove(i, x, y));
    };
    // 动画：看不见就停，看得见再接着走 ------------------------------------
    let visible = true; const wake = [];
    const io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; if (visible) wake.splice(0).forEach(f => f()); });
    io.observe(fig);
    p.loop = function (step) {
      let last = null, on = true;
      function tick(t) {
        if (!on) return; if (!visible) { last = null; wake.push(() => requestAnimationFrame(tick)); return; }
        const dt = last == null ? 0 : Math.min(.05, (t - last) / 1000); last = t; if (step(dt) === false) on = false; p.redraw(); if (on) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
      return () => { on = false; };
    };
    let was = ''; new ResizeObserver(() => { const k = fig.clientWidth + 'x' + fig.clientHeight; if (k !== was) { was = k; p.redraw(); } }).observe(fig);
    Plot._all.push(p);
    return p;
  }

  /* 公式。KaTeX 没下载到的时候，把式子拆成看得懂的平排文字，别把反斜杠露给人看 */
  function flat(t) {
    const U = { times: '×', cdot: '·', ominus: '°', prime: '′', le: '≤', ge: '≥', ne: '≠', approx: '≈', alpha: 'α', beta: 'β', delta: 'δ', Delta: 'Δ', varepsilon: 'ε', lambda: 'λ', varphi: 'φ', ph: ph(), sigma: 'σ', mu: 'μ', nu: 'ν', pi: 'π', rightleftharpoons: '⇌', to: '→', pm: '±', circ: '°', ln: 'ln', lg: 'lg', sqrt: '√' };
    for (let i = 0; i < 6; i++) t = t.replace(/\\(?:d|t)?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '($1)/($2)').replace(/\\(?:mathrm|text|unit|ch|mathit|bar|overline|sqrt)\s*\{([^{}]*)\}/g, '$1').replace(/([_^])\{([^{}]*)\}/g, (_, k, s) => k === '_' ? `₍${s}₎` : `⁽${s}⁾`);
    return App.esc(t.replace(/\\([A-Za-z]+)/g, (_, k) => U[k] || '').replace(/\\./g, ' ').replace(/[{}~]/g, '')).replace(/₍([^₎]*)₎|_(\w)/g, (_, a, b) => `<sub>${a || b}</sub>`).replace(/⁽([^⁾]*)⁾|\^(\S)/g, (_, a, b) => `<sup>${a || b}</sup>`);
  }
  function renderTex(el, t, display) {
    if (window.katex) { try { window.katex.render(t, el, { displayMode: !!display, throwOnError: false, macros: App.macros(), strict: 'ignore' }); if (!display) App.whole(el.querySelector('.katex-html')); return; } catch (e) { } }
    el.innerHTML = flat(String(t));
  }

  // 下拉框右边的箭头：画一次存成背景图，换主题再画
  let arrowFor = null;
  function arrow() { if (arrowFor === Ink.C) return; arrowFor = Ink.C; const c = document.createElement('canvas'); c.dataset.icon = 'down'; Ink.icon(c, Ink.C.ink); document.documentElement.style.setProperty('--w-down', `url(${c.toDataURL()})`); }
  addEventListener('ink', () => { if (arrowFor) arrow(); });

  function controls(host) {
    const bar = document.createElement('div'); bar.className = 'w-ctl'; host.appendChild(bar);
    let uid = 0; const base = 'c' + Math.random().toString(36).slice(2, 8), mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
    const api = {
      el: bar,
      slider(o, fn) {
        const lab = mk('label', 'w-sl'), id = base + (uid++), name = mk('span', 'nm'); if (o.tex) renderTex(name, o.label, false); else name.innerHTML = low(o.label);
        const r = document.createElement('input'); r.type = 'range'; r.id = id; r.min = o.min; r.max = o.max; r.step = o.step || (o.max - o.min) / 100; r.value = o.value;
        const v = mk('span', 'val'), show = () => { const val = +r.value; v.textContent = String(o.fmt ? o.fmt(val) : fmt(val, 3)).replace(/^-/, '−'); r.setAttribute('aria-valuetext', v.textContent); };
        r.addEventListener('input', () => { show(); fn && fn(+r.value); });
        lab.htmlFor = id; lab.append(name, r, v); bar.appendChild(lab); show();
        r.set = val => { r.value = val; show(); };
        return r;
      },
      select(o, fn) {
        const lab = mk('label', 'w-pick'), id = base + (uid++), name = mk('span', 'nm', o.label || ''), s = document.createElement('select'); s.id = id; arrow();
        (o.options || []).forEach(op => { const e = document.createElement('option'); e.value = op[0]; e.textContent = op[1]; s.appendChild(e); });
        if (o.value != null) s.value = o.value;
        s.addEventListener('change', () => fn && fn(s.value));
        lab.htmlFor = id; lab.append(name, s); bar.appendChild(lab); return s;
      },
      button(label, fn) { const b = mk('button', '', label); b.type = 'button'; b.addEventListener('click', fn); bar.appendChild(b); return b; },
      check(label, val, fn) {
        const lab = mk('label', 'w-ck'), c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!val;
        c.addEventListener('change', () => fn && fn(c.checked)); lab.append(c, mk('span', '', label)); bar.appendChild(lab); return c;
      },
      note(text) { const s = mk('span', 'w-note', text); bar.appendChild(s); return s; }
    };
    return api;
  }
  // 公式后面的标点粘住公式，不让它掉到下一行开头
  function stick(sp, s) { const b = [...sp.querySelectorAll('.katex-html > *')].pop(), e = document.createElement('span'); e.className = 'm-punct'; e.textContent = s; if (!b || b.className === 'm-glue') { (b || sp).append(e); return; } const g = document.createElement('span'); g.className = 'm-glue'; b.replaceWith(g); g.append(b, e); }
  // 几段字和公式拼起来；'\n' 换行
  function fillParts(d, parts) {
    let last = null; d.textContent = ''; (Array.isArray(parts) ? parts : [parts]).forEach(pt => {
      if (pt && typeof pt === 'object' && pt.tex != null) { const s = document.createElement('span'); s.className = 'tx-in'; renderTex(s, pt.tex, !!pt.display); d.appendChild(s); last = pt.display ? null : s; return; }
      if (pt === '\n') d.appendChild(document.createElement('br'));
      else { let t = String(pt); const m = last && /^[，。；：！？、）]{1,2}/.exec(t); if (m) { stick(last, m[0]); t = t.slice(m[0].length); } if (t) { const s = document.createElement('span'); if (/c_sp|αY\(H\)/.test(t)) { s.innerHTML = low(t); d.appendChild(s); } else d.appendChild(document.createTextNode(t)); } }
      last = null;
    }); App.glue(d);
  }
  function readout(host) {
    const d = document.createElement('div'); d.className = 'w-read'; d.setAttribute('role', 'status'); d.setAttribute('aria-live', 'off'); host.appendChild(d);
    return { el: d, text(s) { d.textContent = s; }, tex(t) { renderTex(d, t, false); }, html(parts) { fillParts(d, parts); } };
  }

  /* ---- practice problems -------------------------------------------------
     Plot.drill(host, gen): gen() returns { q, ans, tol, abs, unit, sol }.
       q, sol : arrays of strings and {tex:'…'} pieces (sol may hold '\n' strings for line breaks)
       ans    : the number expected;  tol: relative tolerance (default 0.02);  abs: absolute tolerance instead (use for pH and the like)
       unit   : shown after the input box (plain text) */
  // 题目里一整块断不开的式子比屏幕宽，就把它缩到放得下
  function squeeze(d) { const W = d.clientWidth; if (W) d.querySelectorAll('.tx-in').forEach(s => { s.style.fontSize = ''; let m = 0; s.querySelectorAll('.katex-html > *').forEach(b => { m = Math.max(m, b.getBoundingClientRect().width); }); if (m > W - 20) s.style.fontSize = Math.max(.7, (W - 22) / m).toFixed(3) + 'em'; }); }
  function parseNum(s) {
    s = String(s).trim().replace(/[\u2212\uff0d\u2013]/g, '-').replace(/\uff0e/g, '.').replace(/\s+/g, '');
    s = s.replace(/[\u00d7xX*]10\^?\(?(-?\d+)\)?/, 'e$1').replace(/^10\^\(?(-?\d+)\)?$/, '1e$1').replace(/%$/, '');
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
    return parseFloat(s);
  }
  function drill(host, gen) {
    const box = document.createElement('div'); box.className = 'w-drill'; host.appendChild(box);
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
    const q = mk('div', 'dq'), row = mk('div', 'drow'), res = mk('div', 'dres'), sol = mk('div', 'dsol');
    const inp = mk('input', 'field'); inp.type = 'text'; inp.inputMode = 'text'; inp.autocomplete = 'off'; inp.placeholder = '填数，如 1.8e-5'; inp.setAttribute('aria-label', '答案');
    const unit = mk('span', 'dunit'), bCheck = mk('button', 'primary', '对答案'), bSol = mk('button', '', '看解法'), bNew = mk('button', '', '换一题');
    [bCheck, bSol, bNew].forEach(b => b.type = 'button');
    row.append(inp, unit, bCheck, mk('i', 'dbr'), bSol, bNew); box.append(q, row, res, sol);
    box.__gen = gen;   // for the offline test: lets it draw many problems and check them
    let cur = null, tries = 0;
    // the words of a problem as shown; "换一题" draws again (up to 10 times) while they equal the problem on screen
    const qText = p => p && p.q != null ? (Array.isArray(p.q) ? p.q : [p.q]).map(pt => pt && typeof pt === 'object' && pt.tex != null ? pt.tex : String(pt)).join('') : null;
    const next = () => {
      const prev = qText(cur);
      try { cur = gen(); for (let i = 0; i < 10 && prev !== null && qText(cur) === prev; i++) cur = gen(); } catch (e) { q.textContent = '出题出错：' + e.message; cur = null; return; }
      fillParts(q, cur.q); squeeze(q); unit.textContent = cur.unit || ''; inp.value = ''; res.textContent = ''; res.className = 'dres'; sol.hidden = true; bSol.textContent = '看解法'; fillParts(sol, cur.sol || []); tries = 0;
    };
    const check = () => {
      if (!cur) return; const v = parseNum(inp.value);
      if (!isFinite(v)) { res.className = 'dres bad'; res.textContent = '这个我读不懂。写成 0.012、1.8e-5 或 1.8×10^-5 这样。'; return; }
      const ok = cur.abs != null ? Math.abs(v - cur.ans) <= cur.abs : Math.abs(v - cur.ans) <= (cur.tol || 0.02) * Math.abs(cur.ans);
      tries++;
      if (ok) { res.className = 'dres ok'; res.textContent = '对了。想核对步骤就点“看解法”。'; }
      else {
        res.className = 'dres bad';
        const sign = cur.ans !== 0 && v !== 0 && (v > 0) !== (cur.ans > 0), ratio = cur.ans !== 0 ? v / cur.ans : NaN;
        const near = isFinite(ratio) && ratio > 0 && Math.abs(Math.log10(ratio) - Math.round(Math.log10(ratio))) < 0.01 && Math.round(Math.log10(ratio)) !== 0;
        res.textContent = sign ? '不对，正负号反了。' : near ? '不对，数字对了但差了 10 的整数次方，查一下单位换算。' : tries >= 2 ? '还是不对。点“看解法”对一下是哪一步岔开的。' : '不对，再算一遍。';
      }
    };
    bCheck.addEventListener('click', check); inp.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
    bSol.addEventListener('click', () => { sol.hidden = !sol.hidden; bSol.textContent = sol.hidden ? '看解法' : '收起解法'; squeeze(sol); }); bNew.addEventListener('click', next);
    res.setAttribute('role', 'status'); next();
    return { next };
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];
  // a number as TeX: 1.76\times10^{-5}; plain decimals between 0.01 and 10000
  const sciTex = (v, sig) => { sig = sig || 3; if (v === 0 || !isFinite(v)) return String(v); let e = Math.floor(Math.log10(Math.abs(v))); if (e >= -2 && e < 4) return String(+v.toPrecision(sig)); let m = (v / Math.pow(10, e)).toFixed(sig - 1); if (Math.abs(+m) >= 10) { m = (v < 0 ? '-' : '') + (1).toFixed(sig - 1); e++; } /* 9.995 rounds to 10.00: write it 1.00 and raise the exponent */ return m + '\\times10^{' + e + '}'; };
  /* ---------- 正文里的一格 ---------- */
  const REG = Object.create(null), boxes = new Set();
  function table(sec, C) { if (!REG[sec]) { const r = Object.create(null); if (C && C.wfn) C.wfn((n, f) => { r[n] = f; }); REG[sec] = r; } return REG[sec]; }
  const shown = el => el.clientWidth ? Promise.resolve() : new Promise(ok => { const ro = new ResizeObserver(() => { if (el.clientWidth) { ro.disconnect(); ok(); } }); ro.observe(el); });
  async function mount(box, sec) {
    if (box.dataset.mounted) return; box.dataset.mounted = '1'; const id = box.dataset.w, mk = (c, s) => { const e = document.createElement('div'); e.className = c; if (s) e.innerHTML = low(s); return e; };
    box.textContent = ''; const body = mk('w-body wait-fig', ''); body.innerHTML = '<p class="w-wait" role="status">正在取这张图……</p>'; const cap = box.dataset.caption && mk('w-cap', box.dataset.caption);
    if (box.dataset.title) box.append(mk('w-title', box.dataset.title)); box.append(body); if (cap) box.append(cap);
    const fail = (s, again) => { body.className = 'w-body'; body.innerHTML = `<p class="w-fail">${App.esc(s)}</p>`; if (again) { const b = document.createElement('button'); b.type = 'button'; b.className = 'box-b'; b.textContent = '再取一次'; b.onclick = () => { delete box.dataset.mounted; mount(box, sec); }; body.append(b); } };
    let C; try { [C] = await Promise.all([App.sec(sec), App.katex().catch(() => 0)]); } catch (e) { fail('这张图没有取下来，可能是网断了。正文不受影响。', true); return; }
    try {
      await shown(box); const f = table(sec, C)[id]; if (!f) { fail('书里没有这张互动图了。'); return; }
      body.className = 'w-body'; body.textContent = ''; f(body, Plot);
      box._sec = sec; boxes.add(box); [box.querySelector('.w-title'), cap].forEach(e => e && App.tex(e));
    } catch (e) { console.error(e); fail('这张图画的时候出了错，刷新页面再试。正文不受影响。', true); }
  }
  // 换 φ / E：读数、题目里都有，整格重做一遍
  addEventListener('set', e => { if (e.detail && e.detail.k === 'phi') boxes.forEach(b => { if (!b.isConnected) boxes.delete(b); else if (hasPh(b._sec)) { delete b.dataset.mounted; mount(b, b._sec); } }); });

  const Plot = { make, controls, readout, fill: fillParts, drill, mount, arrow, ph, pick, sciTex, parseNum, fmt, hexA, niceStep, tex: renderTex, palette, _all: [] };
  Plot.prune = () => { Plot._all = Plot._all.filter(p => p.el.isConnected); boxes.forEach(b => b.isConnected || boxes.delete(b)); };   // boxes 不清，合上的那一节整页都放不掉
  let wait = 0; Plot.redrawAll = () => { Plot.prune(); const l = Plot._all.slice(), my = ++wait; (function go() { const t = performance.now(); while (l.length && performance.now() - t < 12) l.shift().now(); if (l.length && my === wait) requestAnimationFrame(go); })(); };
  addEventListener('ink', Plot.redrawAll); addEventListener('fonts', Plot.redrawAll);
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { clearTimeout(Plot._ft); Plot._ft = setTimeout(Plot.redrawAll, 60); });
  window.Plot = Plot;
})();
