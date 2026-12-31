/* lab.js：实验台。一只大烧杯，滴什么就出什么现象；画面只在有东西动的时候重画。 */
(function () {
  'use strict';
  const { pen, path, area, css, lerp, clamp, smooth, noise, rng, mix } = Glass, PI = Math.PI, TAU = PI * 2;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], hex = Scene.hex;
  const lab = $('#lab'), stage = $('.stage', lab), cv = $('canvas', stage), tray = $('.tray', lab), kinds = $('.kinds', lab);
  const f = s => s.replace(/\^([0-9]*[+-])/g, (_, a) => `<sup>${a.replace('-', '−')}</sup>`).replace(/_([0-9])/g, '<sub>$1</sub>');   // Cu(OH)_2、Cu^2+

  /* ---------- 试剂 ---------- */
  const R = [
    ['酸', 'HCl', { h: 2.4 }, { stopper: 'disc' }], ['酸', 'H_2SO_4', { h: 2.8 }, { stopper: 'hex' }],
    ['碱', 'NaOH', { oh: 1 }, { stopper: 'rubber' }], ['碱', 'NH_3·H_2O', { nh: 1 }, { stopper: 'ball' }],
    ['盐', 'NaCl', {}, { stopper: 'disc' }],
    ['沉淀剂', 'BaCl_2', { ba: 1 }, { stopper: 'hex' }], ['沉淀剂', 'Na_2S', { s: 1 }, { stopper: 'rubber' }],
    ['氧化还原', 'KI', { i: 1 }, { stopper: 'disc', amber: true }], ['氧化还原', 'KMnO_4', { mn: 1 }, { stopper: 'disc', amber: true, rgb: '#6b0f6b' }],
    ['配位', 'EDTA', { y: 1 }, { stopper: 'ball' }],
    ['指示剂', '酚酞', { pp: 1 }, { stopper: 'drop' }]
  ].map(([kind, name, add, o]) => ({ kind, name, add, o }));
  const DOSE = [.7, 1.1, 1.8], VOL = [0, .02, .05];

  /* ---------- 化学：加进去的量 → 看得见的样子 ---------- */
  const blank = () => ({ h: 0, oh: 0, nh: 0, ba: 0, s: 0, i: 0, mn: 0, y: 0, pp: 0, vol: 0 });
  const CU = hex('#6cc3ec'), AM = hex('#1f2fa8'), WHITE = hex('#f3f5f6');
  function look(S) {
    let net = S.oh - S.h, nh = S.nh; if (net < 0) { const u = Math.min(nh, -net); nh -= u; net += u; }
    const y = clamp(S.y / .6), am = smooth((nh - .22) / .4) * (1 - y), s = clamp(S.s / .6), i = clamp(S.i / .6) * (1 - s);
    const oh = Math.max(net, 0), hyd = (1 - am) * (1 - y) * (1 - s) * (1 - i) * Math.max(1 - Math.exp(-oh * 1.7), nh > .04 ? .55 : 0);
    let rgb = CU, a = .92 * (1 - hyd * .72) * (1 - s * .96), ppt = null;
    if (y) { rgb = mix(CU, hex('#2f86d8'), y); a = lerp(a, 1, y); }
    if (am > .02) { rgb = mix(rgb, AM, am); a = lerp(a, 1, am); }
    if (i) { rgb = mix(rgb, hex('#b9631a'), i); a = lerp(a, .92, i); }
    if (S.mn) { const m = clamp(S.mn * .7); rgb = mix(rgb, hex('#7d1f86'), m); a = lerp(a, 1, m); }
    if (hyd > .04) ppt = { rgb: hex('#a9dcf2'), amount: .18 + .42 * hyd, name: 'Cu(OH)_2' };
    if (S.ba) ppt = { rgb: hyd > .04 ? mix(WHITE, hex('#a9dcf2'), .5) : WHITE, amount: .2 + .3 * clamp(S.ba), name: 'BaSO_4' };
    if (i > .1) ppt = { rgb: hex('#efe9dc'), amount: .36 * i, name: 'CuI' };
    if (s > .1) ppt = { rgb: hex('#2a2623'), amount: .42 * s, name: 'CuS' };
    const ph = nh > .1 && am > .4 ? 9.86 + .5 * Math.log10(nh / .7) : net > 0 ? (net < 1.3 ? 5.2 + net * 1.1 : 11.2 + Math.min(1.9, (net - 1.3) * 1.2)) : Math.max(1.05, 4.6 + net * 1.6 - (S.h && net > -.3 ? .2 : 0));
    if (S.pp && ph > 8.2) { rgb = mix(rgb, hex('#d8308c'), .55 * (1 - am)); a = lerp(a, .9, .7 * (1 - am)); }
    const name = am > .4 ? '[Cu(NH_3)_4]^2+' : i > .4 ? 'I_2' : y > .4 ? '[CuY]^2-' : S.mn > .3 ? 'MnO_4^-' : s > .6 ? 'Na^+' : 'Cu^2+';
    return { rgb, a, ppt, ph, name, am, hyd, y, i, s };
  }
  // 加完之后看到什么、是哪条反应
  function tell(r, A, B) {
    const n = r.name;
    if (n === 'NaOH') return B.am > .4 ? ['还是深蓝，看不出变化', '[Cu(NH_3)_4]^2+ 比 Cu(OH)_2 稳'] : A.hyd > .1 ? ['沉淀更多，上面的溶液更浅', 'Cu^2+ + 2OH^- ⇌ Cu(OH)_2↓'] : ['冒出浅蓝色絮状沉淀，慢慢往下沉', 'Cu^2+ + 2OH^- ⇌ Cu(OH)_2↓'];
    if (n === 'NH_3·H_2O') return B.am > .4 ? A.hyd > .1 ? ['浅蓝色沉淀溶了，溶液变成深蓝', 'Cu(OH)_2 + 4NH_3 ⇌ [Cu(NH_3)_4]^2+ + 2OH^-'] : ['溶液变成深蓝', 'Cu^2+ + 4NH_3 ⇌ [Cu(NH_3)_4]^2+'] : ['先出浅蓝色沉淀，氨水还不够', 'Cu^2+ + 2NH_3·H_2O ⇌ Cu(OH)_2↓ + 2NH_4^+'];
    if (n === 'HCl' || n === 'H_2SO_4') return A.am > .4 && B.am < .4 ? ['深蓝褪了，变回淡蓝', '[Cu(NH_3)_4]^2+ + 4H^+ ⇌ Cu^2+ + 4NH_4^+'] : A.hyd > .1 && B.hyd < .1 ? ['沉淀溶了，变回淡蓝', 'Cu(OH)_2 + 2H^+ ⇌ Cu^2+ + 2H_2O'] : ['看不出变化，只是更酸了', 'pH 往下走'];
    if (n === 'BaCl_2') return ['冒出白色沉淀，加酸也不溶', 'Ba^2+ + SO_4^2- ⇌ BaSO_4↓'];
    if (n === 'Na_2S') return ['冒出黑色沉淀，蓝色没了', 'Cu^2+ + S^2- ⇌ CuS↓'];
    if (n === 'KI') return ['溶液变棕黄，底下是白色沉淀', '2Cu^2+ + 4I^- ⇌ 2CuI↓ + I_2'];
    if (n === 'KMnO_4') return ['染上紫色，没有别的反应', 'Cu^2+ 已经是最高的稳定价态'];
    if (n === 'EDTA') return ['蓝色深了一点', 'Cu^2+ + H_2Y^2- ⇌ [CuY]^2- + 2H^+'];
    if (n === '酚酞') return B.ph > 8.2 && B.am < .4 ? ['上面的清液变成粉红', '酚酞 pH 8.2 以上显红'] : ['看不出变化', '酚酞 pH 8.2 以上才显红'];
    return ['看不出变化', 'Na^+、Cl^- 都不和 Cu^2+ 反应'];
  }

  /* ---------- 状态 ---------- */
  let S = blank(), past = [], dose = 0, G, lit = {}, raf = 0, last = 0, clock = 0;
  const V = { rgb: CU, a: .92, lv: .6, ph: 4.6, tilt: 0, vt: 0, wave: 0, p: { rgb: hex('#a9dcf2'), amount: 0, settle: 1, spread: 1, t: 0, name: '' }, drops: [], rings: [], bits: [], plumes: [], sq: 0, drop: null };
  let from = { ...V }, goal = look(S), mixT = 1, said = ['淡蓝色的硫酸铜溶液', 'CuSO_4 = Cu^2+ + SO_4^2-'];

  let named = '';
  function name() {                                     // 引线上的名字，等颜色真的变了再换
    const k = goal.name + (goal.ppt ? goal.ppt.name : ''); if (k === named) return; named = k;
    const sol = $('.sol', lab), pp = $('.mark.ppt', lab); sol.innerHTML = f(goal.name); if (goal.ppt) pp.innerHTML = f(goal.ppt.name);
    for (const e of [sol, pp]) { e.style.transform = ''; const w = stage.clientWidth - e.offsetLeft - 5, o = (e.scrollWidth || 1) / w; if (o > 1) e.style.transform = `scaleX(${(1 / o).toFixed(3)})`; }
  }
  function show(instant) {
    $('.seen h2', lab).textContent = said[0]; $('.eq', lab).innerHTML = f(said[1]);
    $('.undo', lab).disabled = !past.length; $('.dump', lab).disabled = !past.length;
    if (instant) { mixT = 1; named = ''; name(); Object.assign(V, { rgb: goal.rgb, a: goal.a, ph: goal.ph, lv: .6 + S.vol }); if (goal.ppt) Object.assign(V.p, goal.ppt, { settle: 1, spread: 1 }); else V.p.amount = 0; }
  }
  function head(next, note, src) {                      // 往新状态走
    from = { rgb: V.rgb, a: V.a, ph: V.ph, lv: V.lv, amount: V.p.amount, prgb: V.p.rgb }; goal = look(next); mixT = 0; said = note;
    if (goal.ppt && V.p.amount < .02) { Object.assign(V.p, { rgb: goal.ppt.rgb, settle: 0, spread: src ? 0 : 1, amount: 0 }); from.amount = 0; from.prgb = goal.ppt.rgb; }
    else if (goal.ppt && src) V.p.settle = Math.min(V.p.settle, .55);
    show();
  }
  function add(r) {
    const n = [1, 5, 14][dose], gap = [0, .13, .055][dose]; past.push({ S: { ...S }, said });
    const A = look(S), k = DOSE[dose]; for (const q in r.add) S[q] += r.add[q] * k * (q === 'nh' && S.oh < .1 && S.nh < .1 && !dose ? .4 : 1); S.vol = Math.min(.24, S.vol + VOL[dose]);
    const B = look(S), note = tell(r, A, B), next = { ...S }, col = r.o.rgb ? { rgb: hex(r.o.rgb), a: 1 } : { rgb: [225, 236, 240], a: 0 };
    if (Scene.still.matches) { goal = B; said = note; show(true); return frame(0, true); }
    V.drop = { liquid: { ...col, level: 1 }, t: 0 };
    for (let i = 0; i < n; i++) V.drops.push({ t: -.16 - i * gap, y: 0, v: 0, col, size: dose ? .82 : 1, first: i === 0, then: i === 0 ? () => head(next, note, true) : null, plume: B });
    run();
  }

  /* ---------- 摆放 ---------- */
  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight, wide = W > 480, bw = Math.min(W * (wide ? .58 : .695), (H - 112) * .955), bh = bw * 1.05, base = H - 17, x = wide ? (W - bw) * .42 : 12, y = base - bh;
    G = { W, H, x, y, w: bw, h: bh, base, slab: H - 46, col: x + bw + (wide ? 34 : 14), tip: [x + bw * .575, y - 4], dl: Math.min(y - 8, bw * .5), t0: [x + bw * .235, y - bw * .17], t1: [x + bw * .315, base - bh * .2], e0: [x + bw * .87, y - bw * .2], e1: [x + bw * .77, base - bh * .21] };
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const put = (s, l, t) => Object.assign($(s, lab).style, { left: l + 'px', top: t + 'px' });
    put('.ph', G.col, G.e0[1] - 24); put('.temp', wide ? G.t0[0] - 96 : 13, G.t0[1] - 2); put('.sol', G.col, y + bh * .5); put('.mark.ppt', G.col, y + bh * .76);
  }
  // 不动的线：玻璃、温度计、电极。跟台面重叠的地方换白线
  function build() {
    const { W, H, C: _ } = G, C = Scene.C, dark = Scene.dark; lit = {};
    const sheet = draw => { const c = document.createElement('canvas'); draw(Glass.fit(c, W, H)); return c; };
    const split = (g, draw) => { if (dark) return draw({ dark }); for (const [a, b, pal] of [[0, G.slab, undefined], [G.slab, H, { ink: C.on, paper: C.slab }]]) { g.save(); g.beginPath(); g.rect(0, a, W, b - a); g.clip(); draw({ dark, pal }); g.restore(); } };
    lit.back = sheet(g => {
      if (dark) { g.fillStyle = css(C.slab, .82); g.fillRect(0, G.slab, W, H); Glass.layer(g, { x: 0, y: G.slab - 6, w: W, h: 60 }, 'line', g => { g.fillStyle = css(C.ink); pen(g, path().M(-4, G.slab).L(W + 4, G.slab), { chalk: true, w: 2.4, seed: 3 }); pen(g, path().M(-4, H - 2).L(W + 4, H - 2), { chalk: true, w: 2, seed: 4 }); }); }
      else { g.fillStyle = css(C.slab); g.fillRect(0, G.slab, W, H); pen(g, path().M(-4, G.slab).L(W + 4, G.slab), { w: 2, wob: .5, seed: 3 }); }
    });
    lit.rods = sheet(g => {
      Glass.probe(g, 'temp', ...G.t0, ...G.t1, { dark, r: G.w * .019, value: .52, line: 2 }); Glass.probe(g, 'ph', ...G.e0, ...G.e1, { dark, r: G.w * .036, line: 2.2 });
      Glass.layer(g, { x: 0, y: 0, w: W, h: H }, dark && 'line', g => { // 电极的线，接到读数
        g.fillStyle = css(C.ink); const [x, y] = G.e0, X = G.col - 5, Y = G.e0[1] - 6; pen(g, path().M(x, y).C(x + 1, y - 26, x + 10, y - 40, (x + X) / 2, y - 26).C(X - 12, y - 14, X - 16, Y, X, Y), { chalk: dark, w: 2.6, tip: [0, 0], seed: 6 });
      });
    });
    lit.glass = [0, 1, 2].map(b => sheet(g => { Glass.boil = b; split(g, o => Glass.beaker(g, G.x, G.y, G.w, G.h, { ...o, parts: 'line', marks: 4, seed: 11 })); Glass.boil = 0; }));
  }

  /* ---------- 画 ---------- */
  function plume(g, q, pl) {
    const { y0, y1, half, lw, dark } = q, t = pl.t / 1.9, H = y1 - y0, R0 = half((y0 + y1) / 2); if (t >= 1) return;
    const T = Glass.tones({ rgb: pl.rgb, a: Math.max(.3, pl.a) }, { dark }), e = 1 - (1 - t) ** 2.4, r = R0 * (.06 + .46 * Math.pow(t, .74)), cx = G.tip[0] + pl.dx, cy = y0 + H * (.05 + .58 * e);
    const fade = smooth((t - .6) / .4), edge = css(mix(dark ? mix(T.base, Scene.C.ink, .8) : T.line, T.base, clamp(fade * 1.6))); g.globalAlpha = 1 - fade;
    if (pl.floc) {                                      // 出沉淀：一团团的絮
      const k = rng(pl.seed), dots = [];
      for (let i = 0; i < 22; i++) { const an = k() * TAU, d = Math.sqrt(k()) * r * 1.15, s = r * (.13 + k() * .26); dots.push([cx + Math.cos(an) * d + noise(i + clock * .8, 5) * r * .1, cy + Math.sin(an) * d * .62, s]); }
      for (let i = 0; i < 9; i++) { const u = k(); dots.push([cx + (k() * 2 - 1) * r * (.12 + .5 * u), lerp(y0 + 6, cy, u), r * (.06 + k() * .13)]); }
      const circles = d => { g.beginPath(); for (const [x, y, s] of dots) { g.moveTo(x + s + d, y); g.arc(x, y, s + d, 0, TAU); } g.fill(); };
      g.fillStyle = edge; circles(lw * (dark ? .55 : .32)); g.fillStyle = css(T.base); circles(0);
    } else {                                            // 变颜色：一个往下走的涡环，细颈，两边往上翻卷
      const top = (y0 + 3 - cy) / r, neck = lerp(.2, .07, t), wig = s => p => { for (const q of p.p) { const u = (q[1] - cy) / r; q[0] += (noise(u * 1.3 + clock * .9, 3) * .1 * clamp(-u) + s * noise(u * 3 + t * 4, 8 + s) * .035) * r; q[1] += noise((q[0] - cx) / r * 2.4 + t * 5, 12) * .05 * r; } return p; };
      const half = s => wig(s)(path(cx, cy, r, s).M(neck * 1.5, top).C(neck, top * .7, neck, -.9, .17, -.42).C(.24, -.14, .4, .02, .6, -.02).C(.44, -.24, .56, -.62, .88, -.6).C(1.24, -.56, 1.34, -.04, 1.12, .26).C(.92, .56, .42, .72, 0, .74));
      const A = half(1), B = half(-1);
      g.fillStyle = css(T.base); area(g, A, B.p.slice().reverse()); g.fill(); g.fillStyle = edge;
      for (const [s, p] of [[1, A], [-1, B]]) {
        pen(g, p, { w: lw * (dark ? .9 : .62), press: [.4, .7, .9, .8, 1, 1.2, .8], tip: [6, 1], seed: 4, chalk: dark });
        pen(g, path(cx, cy, r, s).M(.6, -.02).C(.74, .16, 1.02, .1, 1.04, -.14).C(1.06, -.4, .74, -.44, .72, -.2).C(.71, -.08, .86, -.06, .88, -.17), { w: lw * (dark ? .8 : .5), press: [1, .9, .6], tip: [1, r * .12], seed: 5, chalk: dark });
      }
      if (t > .12) for (const [x, y, s] of [[-.5, .3, .4], [.36, .36, .3]]) pen(g, path(cx, cy, r).M(x - s * .5, y).C(x - s * .2, y + .1, x + s * .2, y + .1, x + s * .5, y - .02), { w: lw * .42, tip: [5, 6], seed: 6, chalk: dark });
    }
    g.globalAlpha = 1;
  }
  // 浸在液体里的一截玻璃棒：里面不是溶液，颜色浅一档
  function glow(g, q) {
    const rod = ([x0, y0], [x1, y1], r) => { const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a) * r, ny = Math.cos(a) * r; area(g, [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 + Math.cos(a) * r * .5, y1 + Math.sin(a) * r * .5], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]]); g.fill(); };
    g.save(); g.beginPath(); g.rect(0, q.y0 + q.half(q.y0) * .17 * .4, G.W, G.H); g.clip(); g.fillStyle = css(q.dark ? Scene.C.paper : mix(q.T.top, Scene.C.paper, .35), q.dark ? .5 : .5); rod(G.t0, G.t1, G.w * .017); rod(G.e0, [G.e1[0], G.e1[1] - G.w * .02], G.w * .033); g.restore();
  }
  function draw() {
    const { W, H } = G, C = Scene.C, dark = Scene.dark, g = Glass.fit(cv, W, H), im = c => g.drawImage(c, 0, 0, W, H);
    im(lit.back);
    const B = Glass.beaker(g, G.x, G.y, G.w, G.h, { dark, parts: 'liquid', liquid: { rgb: V.rgb, a: V.a, level: V.lv }, tilt: V.tilt, wave: { a: V.wave, p: clock * 11 }, ppt: { ...V.p, t: clock }, seed: 11, inside: (g2, q) => { V.plumes.forEach(p => plume(g2, q, p)); glow(g2, q); } });
    const v = B.V, y0 = v.by - (v.by - v.top) * V.lv, r = v.wall[0][0]; G.y0 = y0; G.v = v;
    im(lit.rods);
    const over = fn => dark ? Glass.layer(g, { x: 0, y: 0, w: W, h: H }, 'soft', fn) : fn(g);
    if (V.rings.length) over(g => { for (const q of V.rings) { const u = q.t / 1.1; if (u < 0 || u > 1) continue; const rr = r * (.05 + .85 * u); g.globalAlpha = 1 - u; g.fillStyle = css(C.ink); pen(g, path().E(lerp(G.tip[0], v.cx, u), y0, rr, rr * .17, -PI * .92, PI * 1.02), { w: 1.7 * (1 - u * .6), press: [.6, 1, .7, 1, .6], cut: [[.22, .3], [.62, .68]], seed: q.s, chalk: dark }); } g.globalAlpha = 1; });
    im(lit.glass[mixT < 1 || V.drops.length ? Math.floor(clock * 7) % 3 : 0]);
    const [tx, ty] = G.tip; Glass.dropper(g, tx, ty, G.dl, { dark, squeeze: V.sq, liquid: V.drop ? V.drop.liquid : { rgb: [225, 236, 240], a: 0, level: .2 }, line: 2.1 });
    const sol = $('.sol', lab), pp = $('.mark.ppt', lab), t = $('.temp', lab), edge = v.cx + r, hs = V.p.amount * (v.by - v.top) * .62, sy = y0 + Math.min(34, (v.by - y0) * .3), tr = t.offsetLeft + t.offsetWidth;
    sol.style.top = sy - 13 + 'px';
    over(g => {
      const bead = (x, y, s, col, vy) => { // 液滴
        const T = Glass.tones(col, { dark }), k = 1 + clamp(vy / 900) * .5, p = path().M(x, y - s * 1.75 * k).C(x + s * .32, y - s * .9, x + s, y - s * .35, x + s, y + s * .2).C(x + s, y + s * .8, x + s * .5, y + s * 1.12, x, y + s * 1.12).C(x - s * .5, y + s * 1.12, x - s, y + s * .8, x - s, y + s * .2).C(x - s, y - s * .35, x - s * .32, y - s * .9, x, y - s * 1.75 * k);
        g.fillStyle = css(T.clear ? C.paper : T.base); area(g, p); g.fill(); g.fillStyle = css(C.ink); pen(g, p, { w: 1.5, press: [.7, 1.2, 1.3, .8], tip: [1, 1], seed: 3, wob: .1, chalk: dark });
        if (T.clear && s > 3) pen(g, path().M(x - s * .5, y + s * .1).C(x - s * .5, y + s * .5, x - s * .2, y + s * .7, x, y + s * .74), { w: .9, seed: 4, tip: [1, 2], chalk: dark });
      };
      for (const d of V.drops) if (d.t > -.16) { const k = smooth((d.t + .16) / .16); bead(tx, d.t < 0 ? ty + 5 * k : d.y, 4.8 * d.size * (d.t < 0 ? k : 1), d.col, d.v); }
      for (const b of V.bits) bead(b.x, b.y, b.s, { rgb: V.rgb, a: V.a }, 0);
      // 引线：标注跟着东西走
      const lead = (x0, y0, x1, y1) => { g.fillStyle = css(C.ink); pen(g, path().M(x0, y0).L(x1, y1), { w: 1, tip: [0, 0], seed: 8, wob: .15, chalk: dark }); g.fillStyle = css(C.paper); g.beginPath(); g.arc(x1, y1, 3.3, 0, TAU); g.fill(); g.fillStyle = css(C.ink); g.beginPath(); g.arc(x1, y1, 2.1, 0, TAU); g.fill(); };
      lead(G.col - 4, sy, edge - r * .13, sy + 5);
      const on = V.p.amount > .06; pp.classList.toggle('on', on); if (on) { const st = smooth(V.p.settle * 1.2), py = Math.max(sy + 36, lerp(lerp(y0, v.by, .5), v.by - hs * .4, st)); pp.style.top = py - 13 + 'px'; lead(G.col - 4, py, edge - r * .2, py + 3); }
      lead(tr + 3, t.offsetTop + 13, lerp(G.t0[0], G.t1[0], .1) - G.w * .019, lerp(G.t0[1], G.t1[1], .1));
    });
    $('.ph b', lab).textContent = V.ph.toFixed(2);
  }

  /* ---------- 时间 ---------- */
  function step(dt) {
    clock += dt; const floor = G.y0 || G.y + G.h * .5;
    V.sq += ((V.drops.some(d => d.t > -.2 && d.t < .06) ? 1 : 0) - V.sq) * Math.min(1, dt * 16);
    for (const d of V.drops) {
      d.t += dt; if (d.t < 0) continue; if (!d.v) d.y = G.tip[1] + 5; d.v += 1900 * dt; d.y += d.v * dt;
      if (d.y >= floor) {
        d.dead = true; V.wave = Math.min(3.4, V.wave + 1.5 * d.size); V.vt += (Math.random() - .5) * .3; V.rings.push({ t: 0, s: 4 }, { t: -.14, s: 7 }, { t: -.3, s: 9 });
        for (let i = 0; i < 3; i++) V.bits.push({ x: G.tip[0] + (i - 1) * 5, y: floor - 3, vx: (i - 1) * 46 + (Math.random() - .5) * 20, vy: -120 - Math.random() * 60, s: 1.5 + Math.random() });
        if (d.then) d.then(); if (d.first || V.plumes.length < 3) { const p = goal.ppt && (from.amount < goal.ppt.amount - .02) ? { rgb: goal.ppt.rgb, a: 1, floc: true } : { rgb: d.plume.rgb, a: d.plume.a }; V.plumes.push({ t: 0, seed: 3 + V.plumes.length * 5, dx: V.plumes.length ? (V.plumes.length % 2 ? -1 : 1) * G.w * .16 : 0, ...p }); }
      }
    }
    V.drops = V.drops.filter(d => !d.dead); if (!V.drops.length && V.drop && (V.drop.t += dt) > .5) V.drop = null;
    for (const q of V.rings) q.t += dt; V.rings = V.rings.filter(q => q.t < 1.1);
    for (const b of V.bits) { b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } V.bits = V.bits.filter(b => b.y < floor);
    for (const p of V.plumes) p.t += dt; V.plumes = V.plumes.filter(p => p.t < 1.9);
    V.wave *= Math.exp(-dt * 1.7); V.vt += (-V.tilt * 60 - V.vt * 2.6) * dt; V.tilt += V.vt * dt;
    if (mixT < 1) {
      mixT = Math.min(1, mixT + dt / 2.6); if (mixT > (goal.ppt && from.amount < .02 ? .12 : .4)) name(); const c = smooth((mixT - .16) / .7), p = smooth(mixT / .8);
      V.rgb = mix(from.rgb, goal.rgb, c); V.a = lerp(from.a, goal.a, c); V.ph = lerp(from.ph, goal.ph, smooth(mixT * 1.3)); V.lv = lerp(from.lv, .6 + S.vol, p);
      V.p.amount = lerp(from.amount, goal.ppt ? goal.ppt.amount : 0, goal.ppt ? p : smooth(mixT / .62)); if (goal.ppt) V.p.rgb = mix(from.prgb, goal.ppt.rgb, p);
    }
    V.p.spread = Math.min(1, V.p.spread + dt / 2.1); if (V.p.spread > .45) V.p.settle = Math.min(1, V.p.settle + dt / 13);
    return V.drops.length || V.rings.length || V.bits.length || V.plumes.length || mixT < 1 || V.wave > .05 || Math.abs(V.tilt) > .0015 || Math.abs(V.vt) > .004 || (V.p.amount > .01 && V.p.settle < 1) || V.drop || V.sq > .01;
  }
  function frame(now, once) {
    raf = 0; if (lab.hidden || document.hidden || !G) return;
    const dt = last ? Math.min(.04, (now - last) / 1000) : .016; last = now;
    const busy = once ? false : step(dt); draw(); if (busy) raf = requestAnimationFrame(frame); else last = 0;
  }
  function run() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

  /* ---------- 试剂盘 ---------- */
  const names = [...new Set(R.map(r => r.kind))];
  kinds.innerHTML = names.map((k, i) => `<button role="tab" aria-selected="${!i}">${k}</button>`).join('');
  tray.innerHTML = R.map((r, i) => `<li data-k="${r.kind}"><button class="bot" data-i="${i}" aria-label="加 ${r.name.replace(/_/g, '')}"><canvas></canvas><span class="lab"><i>${f(r.name)}</i></span></button></li>`).join('');
  function paintTray() {
    const li = $$('li', tray), bw = Math.min(li[0].clientWidth - 6, 92), body = bw * 1.24, top = Glass.HEAD.drop / 100 * bw, pad = 8;
    R.forEach((r, i) => {
      const el = $('.bot', li[i]), c = $('canvas', el), L = $('.lab', el), h = body + Glass.HEAD[r.o.stopper] / 100 * bw, H = Math.round(body + top + 2), y = H - h, x = 3, o = { dark: Scene.dark, stopper: r.o.stopper, amber: r.o.amber, label: true, labelH: 24, labelAt: .1, seed: i * 5 + 2, liquid: { rgb: hex(r.o.rgb || '#e8f0f2'), a: r.o.rgb ? 1 : 0, level: .66 } };
      el.style.height = H + 'px'; c.style.cssText = `left:${x - pad}px;top:${y - pad}px;width:${bw + 2 * pad}px;height:${h + 2 * pad}px`; Glass.bottle(Glass.fit(c, bw + 2 * pad, h + 2 * pad), pad, pad, bw, h, o);
      const q = Glass.labelBox(x, y, bw, h, o); L.style.cssText = `left:${q.x}px;top:${q.y + q.sag * .6}px;width:${q.w}px;height:${q.h}px`; const t = $('i', L); t.style.transform = ''; const over = t.offsetWidth / (q.w - 4); if (over > 1) t.style.transform = `scaleX(${(1 / over).toFixed(3)})`;
    });
    // 托盘底：一条搁板
    let s = $('.board', tray); if (!s) { s = document.createElement('canvas'); s.className = 'board'; tray.append(s); }
    const W = tray.scrollWidth, g = Glass.fit(s, W, 12), C = Scene.C; s.style.width = W + 'px'; s.style.height = '12px';
    if (Scene.dark) Glass.layer(g, { x: 0, y: 0, w: W, h: 12 }, 'line', g => { g.fillStyle = css(C.ink); pen(g, path().M(-4, 3).L(W + 4, 3), { chalk: true, w: 2, seed: 2 }); pen(g, path().M(-4, 9).L(W + 4, 9), { chalk: true, w: 1.2, seed: 3 }); }); else { g.fillStyle = css(C.ink); g.fillRect(0, 2, W, 6); }
  }
  tray.addEventListener('click', e => { const b = e.target.closest('.bot'); if (b) add(R[+b.dataset.i]); });
  let jump = 0;
  const pick = k => $$('button', kinds).forEach(b => b.setAttribute('aria-selected', b.textContent === k));
  kinds.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pick(b.textContent); jump = Date.now(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); const li = $(`li[data-k="${b.textContent}"]`, tray); tray.scrollTo({ left: li.offsetLeft - 14, behavior: Scene.still.matches ? 'auto' : 'smooth' }); });
  tray.addEventListener('scroll', () => { if (Date.now() - jump < 700) return; const x = tray.scrollLeft + 30, li = $$('li', tray).find(l => l.offsetLeft + l.offsetWidth > x); if (li) pick(li.dataset.k); }, { passive: true });
  $('.dose', lab).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; dose = +b.dataset.n; $$('.dose button', lab).forEach(x => x.setAttribute('aria-checked', x === b)); Scene.frames(); });
  $('.undo', lab).addEventListener('click', () => { const p = past.pop(); if (!p) return; S = p.S; head(S, p.said); if (goal.ppt) V.p.settle = Math.max(V.p.settle, .7); run(); });
  $('.dump', lab).addEventListener('click', () => { past = []; S = blank(); head(S, ['淡蓝色的硫酸铜溶液', 'CuSO_4 = Cu^2+ + SO_4^2-']); V.vt = 1.2; run(); });

  window.Lab = { ahead(s) { cancelAnimationFrame(raf); raf = 0; for (let i = 0; i < s * 60; i++) step(1 / 60); draw(); }, V };   // 快进，给截图和测试用
  addEventListener('scene', e => { if (!e.detail.lab) return; layout(); build(); paintTray(); show(true); frame(0, true); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !lab.hidden) run(); });
})();
