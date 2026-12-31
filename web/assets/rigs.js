/* rigs.js：装置间（#rig）。五台能动手的装置，和七十张互动图的目录。
   每台装置登记在 RIG 里：{name, short, need 要先加载的, ask 先猜的问题, opts, right, todo 动手的提示, why 答案的解释, at 相关的站,
   make(box, st, api) → {draw() 重画, start() 进来时接着动, sync() 状态变了刷新字}}
   st 是存下来的状态（hx-rig），api.save() 存盘，api.hit() 表示做到了题目要的那一步，api.run(fn) 开动画，离开这屏统统停掉。 */
(function () {
  'use strict';
  const { $, $$, esc, G, LS } = App, { path, area, css } = Glass, TAU = Math.PI * 2, R = 8.314, lg = Math.log10, clamp = Glass.clamp, lerp = Glass.lerp, sm = Glass.smooth;
  const h = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.innerHTML = s; return e; };
  let KAI = ''; const kai = () => KAI || (KAI = getComputedStyle(document.documentElement).getPropertyValue('--kai'));
  const degC = T => String(Math.round(T - 273.15) + 0);
  const num = (v, d) => (v < -Math.pow(10, -d) / 2 ? '−' : '') + Math.abs(v).toFixed(d);

  /* ---------- 存盘 ---------- */
  let ST = LS.get('hx-rig', null); if (!ST || typeof ST !== 'object' || Array.isArray(ST)) ST = {}; let sv = 0;
  const flush = () => { clearTimeout(sv); sv = 0; LS.set('hx-rig', ST); }, save = () => { if (!sv) sv = setTimeout(flush, 250); };
  addEventListener('pagehide', () => { if (sv) flush(); });
  const slot = id => { const s = ST[id]; return s && typeof s === 'object' && !Array.isArray(s) ? s : (ST[id] = {}); };
  const inR = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d, oneOf = (v, l, d) => l.includes(v) ? v : d;

  /* ---------- 动画：同一时刻只有一个 rAF，fn(dt) 返回 false 就停 ---------- */
  const jobs = new Set(); let raf = 0, last = 0;
  let cost = 0, skip = false;          // 画一帧要 14 毫秒以上的机器，隔一帧画一次
  const beat = t => { if (cost > 14 && (skip = !skip)) { raf = requestAnimationFrame(beat); return; } const dt = last ? Math.min(.05, (t - last) / 1000) : .016, t0 = performance.now(); last = t; jobs.forEach(f => { let on = false; try { on = f(dt) !== false; } catch (e) { console.error(e); } if (!on) jobs.delete(f); }); cost = cost * .8 + (performance.now() - t0) * .2; raf = jobs.size ? requestAnimationFrame(beat) : 0; if (!raf) last = 0; };
  const run = f => { jobs.add(f); if (!raf) { last = 0; raf = requestAnimationFrame(beat); } return () => jobs.delete(f); };
  const halt = () => { jobs.clear(); cancelAnimationFrame(raf); raf = 0; last = 0; };

  /* ---------- 画布上的小工具 ---------- */
  const say = (g, s, x, y, o = {}) => { g.font = `${o.bold ? 700 : 400} ${o.size || 14}px ${kai()}`; g.textAlign = o.al || 'left'; g.textBaseline = 'middle'; g.fillStyle = css(o.col || Ink.C.ink); g.fillText(s, x, y); };
  const ln = (g, p, w, seed, o) => Ink.pen(g, p, Object.assign({ w, seed: seed || 3, tip: [1, 1], wob: .14 }, o));
  const dk = o => Object.assign({ dark: Ink.dark }, o);
  // 小试管：液体自己铺（平涂一块、右边压一条暗面），玻璃线条用 Glass 的
  function tube(g, x, y, w, h0, o) {
    const L = o.liquid, r = w * .37, cx = x + w / 2, by = y + h0 - w * .06, yc = by - r, y0 = by - (h0 - w * .5) * L.level, sl = (o.tilt || 0) * r;
    if (L.level > .004) { const t = Glass.tones(L, dk()); g.save(); area(g, path().M(cx - r, y0 - sl).L(cx + r, y0 + sl).L(cx + r, yc).E(cx, yc, r, r, 0, Math.PI)); g.clip(); g.globalAlpha = Ink.dark ? t.alpha : 1; g.fillStyle = css(t.base); g.fillRect(x, y, w, h0); g.fillStyle = css(t.shade, Ink.dark ? .3 : .8); area(g, path().M(cx + r * .45, y).L(cx + r * .45, yc).E(cx - r * .55, yc, r, r, 0, Math.PI / 2).L(cx + r, by + 2).L(cx + r, y)); g.fill(); g.restore(); g.fillStyle = css(t.top); g.globalAlpha = Ink.dark ? .5 : 1; area(g, [[cx - r, y0 - sl], [cx, y0 + 1.6], [cx + r, y0 + sl], [cx, y0 - 1.6]]); g.fill(); g.globalAlpha = 1; }
    Glass.tube(g, x, y, w, h0, dk({ parts: 'line', noDash: true, seed: o.seed }));
  }
  // 不动的线条画一次存着，动的时候只贴图：夜里的粉笔颗粒很费时间
  function still() { let key = '', cv = null; return (g, W, H, k, fn) => { k += W + 'x' + H + Ink.dark + g.getTransform().a; if (k !== key) { key = k; cv = cv || document.createElement('canvas'); const z = g.getTransform().a / Math.min(3, devicePixelRatio || 1), q = Glass.fit(cv, W * z, H * z); q.scale(z, z); Ink.line(q, W, H, fn); } g.drawImage(cv, 0, 0, W, H); }; }
  let GEN = 0;          // 屏宽变了加一，画布重新量宽度；每帧都量会逼浏览器重排
  function canvas(box, H, label) { const cv = h('canvas', 'stage'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', label); (box._st || box).append(cv); let gen = -1, z = 1, W = 328; const size = () => { if (gen === GEN) return; gen = GEN; z = innerWidth >= 900 ? 1.3 : 1; W = Math.max(300, Math.min(560, (box._st || box).clientWidth || 328)) / z; }; return { cv, get z() { size(); return z; }, get W() { size(); return W; }, H, fit() { const z = this.z, g = Ink.fit(cv, this.W * z, H * z); if (z !== 1) g.scale(z, z); return g; }, at(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / this.z, (e.clientY - r.top) / this.z]; } }; }
  const range = (o, fn) => { const l = h('label', 'w-sl', `<span class="nm">${o.name}</span><input class="w-range" type="range" min="${o.min}" max="${o.max}" step="${o.step}"><b class="val"></b>`), r = $('input', l), v = $('.val', l), show = () => { v.innerHTML = o.fmt(+r.value); r.setAttribute('aria-valuetext', v.textContent); }; r.value = o.value; show(); r.oninput = () => { show(); fn(+r.value); }; l.set = x => { r.value = x; show(); }; l.input = r; return l; };
  const seg = (name, items, val, fn) => { const d = h('div', 'pickrow', `<span class="nm">${name}</span><div class="seg" role="radiogroup" aria-label="${esc(name.replace(/<[^>]+>/g, ''))}">${items.map(([k, t]) => `<button type="button" role="radio" data-k="${k}">${t}</button>`).join('')}</div>`), set = v => $$('button', d).forEach(b => b.setAttribute('aria-checked', String(b.dataset.k === String(v)))); d.set = set; set(val); d.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.getAttribute('aria-checked') !== 'true') { set(b.dataset.k); fn(b.dataset.k); } }); return d; };
  const later = fn => { let t = 0; return () => { clearTimeout(t); t = setTimeout(fn, 140); }; };
  const math = (el, html) => { el.innerHTML = html; App.tex(el); };

  const RIG = Object.create(null);

  /* ==================== 一、原电池 ==================== */
  // 电对：k 内核里的组分，E 标准电势（7.3 节的表），n 电子数，M 摩尔质量；pt 用铂片导电；h 半反应里有几个 H⁺
  const HALF = {
    Zn: { f: 'Zn^{2+}/Zn', ion: 'Zn^{2+}', m: '锌片', E: -.763, n: 2, M: 65.38, k: 'Zn' }, Fe: { f: 'Fe^{2+}/Fe', ion: 'Fe^{2+}', m: '铁片', E: -.440, n: 2, M: 55.85, k: 'Fe2' },
    Pb: { f: 'Pb^{2+}/Pb', ion: 'Pb^{2+}', m: '铅片', E: -.126, n: 2, M: 207.2, k: 'Pb' }, Cu: { f: 'Cu^{2+}/Cu', ion: 'Cu^{2+}', m: '铜片', E: .337, n: 2, M: 63.55, k: 'Cu', rgb: [190, 96, 52] },
    Ag: { f: 'Ag^+/Ag', ion: 'Ag^+', m: '银片', E: .7996, n: 1, M: 107.87, k: 'Ag' }, H: { f: 'H^+/H_2', ion: 'H^+', m: '铂片', E: 0, n: 1, pt: 1, h: 1, gas: 1 },
    FeR: { f: 'Fe^{3+}/Fe^{2+}', ion: 'Fe^{3+}', red: 'Fe^{2+}', m: '铂片', E: .771, n: 1, pt: 1, ox: 'Fe3', rd: 'Fe2' }, Mn: { f: 'MnO_4^-/Mn^{2+}', ion: 'MnO_4^-', red: 'Mn^{2+}', m: '铂片', E: 1.51, n: 5, pt: 1, h: 8, ox: 'MnO4', rd: 'Mn2' }
  };
  RIG.cell = {
    name: '原电池', short: '电压表读多少', need: () => App.chem(),
    ask: '锌铜电池两边都是 0.10 mol/L，电压表读 1.100 V。往铜那一杯加浓氨水，加到 c(NH<sub>3</sub>) 约 1 mol/L，电压表会怎样？', opts: ['几乎不动，氨不参加电极反应', '掉到 0.7 V 左右', '升到 1.5 V 左右'], right: 1,
    todo: '插上盐桥，选铜那一杯，把氨水加到 1 mol/L 左右。',
    why: '氨把 $\\mathrm{Cu^{2+}}$ 变成 $[\\mathrm{Cu(NH_3)_4}]^{2+}$，游离的 $\\mathrm{Cu^{2+}}$ 只剩 $10^{-14}\\unit{mol\\cdot L^{-1}}$ 上下。能斯特方程里的浓度是游离离子的浓度，对数一下子减了十三四，铜电极的电势掉了约 0.4 V，电动势跟着掉这么多。锌那边没有动。',
    at: ['thm-nernst', 'prop-potential-complex', 'prop-potential-precipitate', 'thm-nernst-cell', 'prop-potential-acidity'],
    make(box, st, api) {
      const Chem = window.Chem, D0 = { L: { t: 'Zn', c: -1, r: -1, ph: 0, add: 'no', q: 0 }, R: { t: 'Cu', c: -1, r: -1, ph: 0, add: 'no', q: 0 } };
      for (const s of ['L', 'R']) { const x = st[s] && typeof st[s] === 'object' ? st[s] : {}, d = D0[s]; st[s] = { t: HALF[x.t] ? x.t : d.t, c: inR(x.c, -6, 0, d.c), r: inR(x.r, -6, 0, d.r), ph: inR(x.ph, 0, 7, d.ph), add: oneOf(x.add, ['no', 'nh3', 'cl'], 'no'), q: inR(x.q, 0, 2, 0), d: inR(x.d, -2, 2, 0) }; }
      st.on = !!st.on; st.load = !!st.load; st.side = st.side === 'R' ? 'R' : 'L'; st.sec = inR(st.sec, 0, 1e9, 0); const V = .1, F = 96485, OHM = 10, c592 = +App.set.c592 || .0592;
      const low = innerWidth < 900, BH = low ? 112 : 160, T = canvas(box, low ? 274 : 322, '两只烧杯组成的原电池，中间是电压表和盐桥'), keep = still(); let phase = 0, S = {}, t = 0, glow = 0;
      // 一边的状态：游离浓度、电势、颜色、沉淀。d 是放电以后这一边每升多出来的离子（mol/L）
      function half(s) {
        const x = st[s], H = HALF[x.t], c0 = Math.pow(10, x.c), o = { H, x }; let q;
        if (H.k) {
          const tot = Math.max(1e-12, c0 + (x.d || 0)), L = x.add === 'no' ? 0 : x.q; o.tot = tot; if (L) { const T0 = { [H.k]: tot, H: 0, [x.add === 'nh3' ? 'NH3' : 'Cl']: L }; T0[x.add === 'nh3' ? 'NO3' : 'Na'] = x.add === 'nh3' ? tot * H.n : L; const e = Chem.equil(T0, {}); o.free = Math.exp(e.x[H.k]); o.col = Chem.color(e.c, 2.4); const p = Object.keys(e.s).filter(i => e.s[i] > .1 * tot && !Chem.byId[i].gas).sort((a, b) => e.s[b] - e.s[a])[0]; if (p) o.ppt = { rgb: Chem.byId[p].rgb || [236, 236, 232], amount: clamp(e.s[p] * 3, .05, .32), settle: .75, part: Math.min(1, e.s[p] / tot), f: Chem.byId[p].f, cn: Chem.byId[p].cn || '' }; }
          else { o.free = tot; o.col = Chem.color({ [H.k]: tot }, 2.4); }
          q = lg(o.free);
        } else if (H.gas) { o.free = Math.pow(10, -x.ph); q = -x.ph; o.col = { rgb: [255, 255, 255], a: 0 }; }
        else { const a = Math.max(1e-12, c0 + (x.d || 0)), b = Math.max(1e-12, Math.pow(10, x.r) - (x.d || 0)); o.free = a; o.red = b; q = lg(a / b) - (H.h || 0) * (H.h ? x.ph : 0); o.col = Chem.color({ [H.ox]: a, [H.rd]: b }, 2.4); }
        o.E = H.E + c592 / H.n * q; return o;
      }
      // 这一边还能用掉多少（mol/L）：正极用的是氧化态，负极用的是还原态；金属片和氢气当作用不完
      const left = (s, ox) => { const H = HALF[st[s].t]; return H.gas || !ox && !H.red ? 9 : ox ? Math.pow(10, st[s].c) + (st[s].d || 0) : Math.pow(10, st[s].r) - (st[s].d || 0); };
      const calc = () => { S = { L: half('L'), R: half('R') }; S.E = Math.abs(S.L.E - S.R.E); S.neg = S.L.E < S.R.E ? 'L' : 'R'; S.out = ''; if (st.load && st.sec > 0) { const p = S.neg === 'L' ? 'R' : 'L'; if (left(p, 1) < 2e-6) S.out = `${p === 'L' ? '左杯' : '右杯'}的 ${App.f(S[p].H.ion)}`; else if (left(S.neg, 0) < 2e-6) S.out = `${S.neg === 'L' ? '左杯' : '右杯'}的 ${App.f(S[S.neg].H.red)}`; } S.dead = S.E < .0015 || !!S.out; const r3 = v => Math.round(v * 1000) / 1000; S.say = Math.abs(r3(S.L.E) - r3(S.R.E)); S.read = st.on ? S.say : 0; };   // 读数按两边写出来的三位小数相减，和下面的算式对得上

      function draw() {
        Plot.arrow(); const g = T.fit(), W = T.W, bw = Math.min(150, W * .37), bh = BH, fb = bh / 160, by = 138, xl = W / 2 - 30 - bw, xr = W / 2 + 30, mid = W / 2, my = 52, C = Ink.C, plate = { L: xl + bw * .3, R: xr + bw * .7 }, geo = {};
        for (const s of ['L', 'R']) { const o = S[s], x = s === 'L' ? xl : xr; geo[s] = Glass.beaker(g, x, by, bw, bh, dk({ parts: 'liquid', liquid: { rgb: o.col.rgb, a: o.col.a, level: .74 }, ppt: o.ppt && Object.assign({ t }, o.ppt), seed: s === 'L' ? 1 : 4 })); }
        // 电极：极片的厚薄跟着溶掉、长出来的量走
        for (const s of ['L', 'R']) {
          const o = S[s], H = o.H, dn = H.k ? -(st[s].d || 0) * V : 0, w = H.pt ? 7 : clamp(13 + dn * 900, 2.4, 26), x = plate[s], y0 = 106, y1 = by + bh - 32, wob = path().M(x - w / 2, y0).L(x + w / 2, y0); wob.L(x + w / 2, y1).L(x - w / 2, y1).L(x - w / 2, y0);
          const rgb = H.rgb || (Ink.dark ? [150, 156, 152] : [196, 199, 200]); g.fillStyle = css(rgb, H.pt ? .9 : 1); area(g, wob); g.fill(); if (dn > 1e-4) { g.fillStyle = css(rgb); for (let i = 0; i < 26; i++) { const yy = lerp(by + 52, y1, (i * .618) % 1), k = 2 + (i * 37 % 5) * clamp(dn * 200, .2, 1); g.beginPath(); g.arc(x + (i % 2 ? 1 : -1) * w / 2, yy, k, 0, TAU); g.fill(); } }
          ln(g, wob, 1.5, 5, { press: [.7, 1, 1.4, 1], tip: [0, 0] }); if (dn < -1e-4) for (let i = 0; i < 7; i++) ln(g, path().M(x - w / 2 - 1, by + (60 + i * 13) * fb).C(x - w / 2 + 3, by + (62 + i * 13) * fb, x - w / 2 + 3, by + (67 + i * 13) * fb, x - w / 2 - 1, by + (69 + i * 13) * fb), 1, 20 + i);
          if (H.gas) for (let i = 0; i < 9; i++) { const u = (i * .37 + t * .22) % 1; ln(g, path().E(x + 10 + (i * 29 % 11) - 5, lerp(y1, by + 50, u), 2.6, 2.6, 0, TAU), 1, i); }
        }
        keep(g, W, T.H, 'b' + st.on, q => {
          Glass.beaker(q, xl, by, bw, bh, dk({ parts: 'line', seed: 1 })); Glass.beaker(q, xr, by, bw, bh, dk({ parts: 'line', seed: 4 }));
          if (st.on) { const a = xl + bw * .74, b = xr + bw * .26, y = 126, arch = (d, e) => path().M(a - d, by + 92 * fb).L(a - d, y + 16).C(a - d, y - e, a - d + 8, y - e, a + 14, y - e).L(b - 14, y - e).C(b + d - 8, y - e, b + d, y - e, b + d, y + 16).L(b + d, by + 92 * fb); const o1 = arch(6, 6), o2 = arch(-6, -6); area(q, o1.p, o2.p.slice().reverse()); Glass.erase(q); q.fillStyle = css(C.ink); ln(q, o1, 1.9, 6); ln(q, o2, 1.4, 7); for (const x of [a, b]) for (let i = 0; i < 4; i++) ln(q, path().M(x - 5, by + 92 * fb - 10 + i * 3).L(x + 5, by + 92 * fb - 9 + i * 3), .9, 9 + i); }
          // 表和导线
          for (const s of ['L', 'R']) { const x = plate[s], d = s === 'L' ? -1 : 1; ln(q, path().M(x, 106).L(x, my + 12).C(x, my + 2, x - d * 4, my, x - d * 12, my).L(mid + d * 35, my), 1.9, 12); }
          ln(q, path().E(mid, my, 34, 34, -1.4, TAU - 1.5), 2.2, 13, { press: [.8, 1.2, 1] });
        });
        // 表盘或灯泡
        g.fillStyle = css(C.ink);
        if (!st.load) { for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.17 + .66 * i / 10); ln(g, path().M(mid + 28 * Math.cos(a), my + 8 + 28 * Math.sin(a)).L(mid + (i % 5 ? 24 : 21) * Math.cos(a), my + 8 + (i % 5 ? 24 : 21) * Math.sin(a)), 1.1, i, { tip: [0, 0], wob: 0 }); } const a = Math.PI * (1.17 + .66 * clamp(S.read / 2.5)); ln(g, path().M(mid - 6 * Math.cos(a), my + 8 - 6 * Math.sin(a)).L(mid + 25 * Math.cos(a), my + 8 + 25 * Math.sin(a)), 1.8, 4); say(g, 'V', mid, my + 22, { al: 'center', bold: 1, size: 15 }); }
        else { const b = st.on && !S.dead ? clamp(S.E / 1.2, .12, 1) : 0; if (b) { g.fillStyle = `rgba(255,196,60,${(.25 + .6 * b).toFixed(2)})`; g.beginPath(); g.arc(mid, my, 21, 0, TAU); g.fill(); g.fillStyle = css(C.ink); } ln(g, path().M(mid - 34, my).L(mid - 12, my).L(mid - 8, my - 10).L(mid - 3, my + 6).L(mid + 3, my - 10).L(mid + 8, my + 6).L(mid + 12, my).L(mid + 34, my), 1.7, 5); if (b > .2) g.fillStyle = css(Ink.dark ? [255, 206, 92] : [196, 128, 0]); if (b > .2) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; if (Math.abs(Math.cos(a)) > .93 || Math.sin(a) > .9) continue; ln(g, path().M(mid + 39 * Math.cos(a), my + 39 * Math.sin(a)).L(mid + (41 + 9 * b) * Math.cos(a), my + (41 + 9 * b) * Math.sin(a)), 1.4, i); } }
        // 电子从负极沿导线走向正极
        if (st.on && !S.dead) {
          const d = S.neg === 'L' ? 1 : -1, xs = plate.L + 14, xe = plate.R - 14, half = mid - 38 - xs; for (let i = 0; i < 3; i++) for (const side of [0, 1]) { const u = ((i + (st.load ? phase : .5)) / 3) % 1, x = side ? mid + 38 + u * half : xs + u * half, xx = d > 0 ? x : W - x; if (st.load) { g.fillStyle = css(C.blue); g.beginPath(); g.arc(xx, my, 3.6, 0, TAU); g.fill(); } }
          for (const x of [(xs + mid - 38) / 2, (xe + mid + 38) / 2]) { say(g, 'e⁻', x, my - 17, { al: 'center', col: C.blue, size: 15 }); g.fillStyle = css(C.blue); ln(g, path().M(x - d * 11, my - 7).L(x + d * 9, my - 7), 1.3, 3); ln(g, path().M(x + d * 5, my - 10.5).L(x + d * 10, my - 7).L(x + d * 5, my - 3.5), 1.3, 4); }
        }
        say(g, st.load && !S.dead && st.on ? `I = ${(S.E / OHM * 1000).toFixed(0)} mA` : st.on ? `${S.read.toFixed(3)} V` : '0.000 V', mid, my + 50, { al: 'center', bold: 1, size: 18 });
        for (const s of ['L', 'R']) { const o = S[s], l = s === 'L', x = l ? plate.L - 18 : plate.R + 18, e = st.on && !S.dead ? (S.neg === s ? '负极' : '正极') : ''; say(g, o.H.m, x, 94, { al: l ? 'right' : 'left', bold: 1 }); if (e) say(g, e, x, 112, { al: l ? 'right' : 'left', col: C.ink2 }); say(g, `${o.H.k && o.free < .9 * o.tot ? '游离 ' : ''}${App.plain(o.H.ion)} ${App.plain(show(o))}`, l ? xl + bw / 2 : xr + bw / 2, by + bh + 14, { al: 'center', size: 14 }); }
        if (!st.on) { const a = xl + bw * .74, b = xr + bw * .26; g.save(); g.globalAlpha = .55; ln(g, path().M(a, by + 88 * fb).L(a, 142).C(a, 126, a + 6, 126, a + 14, 126).L(b - 14, 126).C(b - 6, 126, b, 126, b, 142).L(b, by + 88 * fb), 1.2, 6, { cut: Array.from({ length: 22 }, (_, i) => [(i + .55) / 22.5, (i + 1) / 22.5]) }); g.restore(); say(g, '盐桥没插', mid, by + 78 * fb, { al: 'center', size: 13, col: C.ink2 }); }
      }
      const show = o => { const c = o.free, e = Math.floor(lg(c)); return c >= .00995 ? c.toFixed(c >= .1 ? 2 : 3) : c < 1e-9 && o.free > .9 * (o.tot || 0) ? '几乎没有' : `${(c / Math.pow(10, e)).toFixed(1)}×10^{${e}}`; };

      /* --- 旋钮 --- */
      const bench = h('div', 'pull'), bridge = h('button', 'box-b'), load = seg('外电路接', [['0', '电压表'], ['1', '小灯泡']], +st.load, v => { st.load = v === '1'; if (st.load && !st.on) App.toast('盐桥还没插，灯亮不了'); go(); refresh(); }); bridge.type = 'button'; bridge.onclick = () => { st.on = !st.on; go(); refresh(); }; bench.append(bridge, load);
      const which = seg('调哪一杯', [['L', '左杯'], ['R', '右杯']], st.side, v => { st.side = v; knobs(); save(); }), kn = h('div', 'knobs'), read = h('div', 'say'), work = h('div', 'work'); box.append(bench, which, kn, work, read);
      const fresh = () => { st.L.d = st.R.d = 0; st.sec = 0; };
      function knobs() {
        const s = st.side, x = st[s], H = HALF[x.t], conc = v => v === 0 ? '1.0' : v > -2 ? Math.pow(10, v).toFixed(2) : App.sci(Math.pow(10, v), 2), U = ' mol/L'; kn.textContent = '';
        const p = h('label', 'w-pick', '<span class="nm">电对</span>'), se = h('select', 'pick'); Object.keys(HALF).forEach(k => { const o = h('option'); o.value = k; o.textContent = App.plain(HALF[k].f) + (HALF[k].pt ? '，铂片导电' : ''); se.append(o); }); se.value = x.t; se.onchange = () => { x.t = se.value; x.add = 'no'; x.q = 0; fresh(); knobs(); refresh(); }; p.append(se); kn.append(p);
        if (!H.gas) kn.append(range({ name: `<span class="fx">c(${App.f(H.ion)})</span>`, min: -6, max: 0, step: .1, value: x.c, fmt: v => conc(v) + U }, v => { x.c = v; fresh(); refresh(1); }));
        if (H.red) kn.append(range({ name: `<span class="fx">c(${App.f(H.red)})</span>`, min: -6, max: 0, step: .1, value: x.r, fmt: v => conc(v) + U }, v => { x.r = v; fresh(); refresh(1); }));
        if (H.h) kn.append(range({ name: 'pH', min: 0, max: 7, step: .1, value: x.ph, fmt: v => v.toFixed(1) }, v => { x.ph = v; fresh(); refresh(1); })); else kn.append(h('p', 'hint', '这个电对的半反应里没有 H⁺，所以没有 pH 可调。要看酸度的影响，换成 H⁺/H₂ 或 MnO₄⁻/Mn²⁺。'));
        if (H.k) { const amt = range({ name: '加到', min: 0, max: 2, step: .05, value: x.q, fmt: v => v.toFixed(2) + ' mol/L' }, v => { x.q = v; fresh(); refresh(1); }); amt.hidden = x.add === 'no'; kn.append(seg('往这杯里加', [['no', '不加'], ['nh3', '氨水'], ['cl', 'NaCl']], x.add, v => { x.add = v; x.q = v === 'no' ? 0 : x.q || .2; amt.set(x.q); amt.hidden = v === 'no'; fresh(); refresh(); }), amt); }
      }
      const words = later(() => {
        const texp = v => { const e = Math.floor(lg(v)); return v >= .001 && v < 100 ? String(+v.toPrecision(3)) : `${(v / Math.pow(10, e)).toFixed(2)}\\times10^{${e}}`; };
        math(work, ['L', 'R'].map(s => { const o = S[s], H = o.H, n = H.n, k = n === 1 ? c592 : `\\dfrac{${c592}}{${n}}`, q = H.k ? `\\lg ${/times/.test(texp(o.free)) ? `(${texp(o.free)})` : texp(o.free)}` : H.gas ? `\\lg 10^{${st[s].ph ? `-${st[s].ph.toFixed(1)}` : 0}}` : `\\lg\\dfrac{${texp(o.free)}${H.h ? `\\times(10^{${st[s].ph ? `-${st[s].ph.toFixed(1)}` : 0}})^{${H.h}}` : ''}}{${texp(o.red)}}`; return `<p><b>${s === 'L' ? '左杯' : '右杯'}</b> $\\ph(\\mathrm{${H.f}})=${H.E === 0 ? '0' : H.E.toFixed(H.E === .7996 ? 4 : 3)}+${k}${q}=${o.E.toFixed(3)}\\unit{V}$</p>`; }).join(''));
        const a = S[S.neg], b = S[S.neg === 'L' ? 'R' : 'L'], nm = o => (o === S.L ? '左边的' : '右边的') + o.H.m + (o.H.pt ? `（${App.f(o.H.f)}）` : ''), w = [];
        if (!st.on) w.push('盐桥没插，两杯溶液之间离子过不去，电路是断的，电压表停在 0。');
        else if (S.out) w.push(`${S.out} 用完了，灯灭了，一共放电${clock(st.sec).replace(/^(?=\d)/, ' ')}。${wt('L')}${wt('R')}要再来，动一下浓度，或者两杯都换新的。`); else if (S.dead) w.push(st.sec > 0 ? `电动势降到 0，放电到头了，一共 ${clock(st.sec)}。两边的电势已经一样高。` : '两边电势一样高，没有电动势。换电对，或者把两边浓度拉开。');
        else { w.push(`E = ${num(b.E, 3)} − ${a.E < 0 ? `(${num(a.E, 3)})` : num(a.E, 3)} = ${S.say.toFixed(3)} V。${nm(a)}电势低，是负极，电子从它出来，沿导线走到${nm(b)}。盐桥里负离子往负极那杯走，正离子往正极那杯走。`); if (!st.load) w.push(`电压表电阻很大，几乎不走电流${S.L.H.k || S.R.H.k ? '，极片看不出变化。想看极片变薄变厚，接上小灯泡' : '，两边的浓度也就不动。想让它放电，接上小灯泡'}。`); else w.push(st.sec > 0 ? `已经放电 ${clock(st.sec)}（画面上 1 秒当 10 分钟）。${wt('L')}${wt('R')}` : '开始放电，画面上 1 秒当 10 分钟。'); }
        for (const s of ['L', 'R']) { const o = S[s], x = st[s]; if (o.H.k && x.add !== 'no' && x.q > 0) w.push(`${s === 'L' ? '左杯' : '右杯'}游离的 ${App.f(o.H.ion)} 剩 ${App.sci(o.free, 2)} mol/L${o.ppt ? `，杯里有${o.ppt.cn} ${App.f(o.ppt.f)}` : ''}${x.add === 'nh3' && /^(Zn|Cu|Ag)$/.test(o.H.k) ? !o.ppt ? '，其余几乎都成了氨配离子' : o.ppt.part < .9 ? `，占了约 ${Math.round(o.ppt.part * 100)}%，氨再多一些就溶成氨配离子` : '，氨还不够，配离子很少' : ''}。`); }
        read.innerHTML = w.map(p => `<p>${p}</p>`).join('');
      });
      const clock = s => { const m = Math.round(s / 60); return m < 1 ? '不到 1 分钟' : m >= 60 ? `${Math.floor(m / 60)} 小时${m % 60 ? ` ${m % 60} 分` : ''}` : `${m} 分钟`; };
      const wt = s => { const o = S[s], g = o.H.k ? -(st[s].d || 0) * V * o.H.M : 0; return o.H.k && Math.abs(g) > .0005 ? `${o.H.m}${g < 0 ? '变薄，少了' : '变厚，多了'} ${Math.abs(g).toFixed(3)} g。` : ''; };
      let tick = 0;
      function go() { if (!st.on || !st.load) return; calc(); if (S.dead) return; if (go.on) return; go.on = true; run(dt => {
        if (!st.on || !st.load) { go.on = false; draw(); return false; } const a = S.neg, b = a === 'L' ? 'R' : 'L', mol = Math.min(S.E / OHM * dt * 600 / F / V, .3 * left(b, 1) * HALF[st[b].t].n, .3 * left(a, 0) * HALF[st[a].t].n), up = (s, z) => { const H = HALF[st[s].t]; if (!H.gas) st[s].d = (st[s].d || 0) + z * mol / H.n; }; let k = 1; up(a, k); up(b, -k); st.sec += dt * 600; phase += dt * (1 + 5 * S.E); t += dt;
        const was = S.neg; calc(); if (S.neg !== was) { up(a, -k); up(b, k); calc(); S.dead = true; S.E = 0; } draw(); tick += dt; if (tick > .5) { tick = 0; words(); save(); } if (S.dead) { go.on = false; words(); save(); return false; }
      }); }
      function refresh(fast) { calc(); draw(); bridge.textContent = st.on ? '拔掉盐桥' : '插上盐桥'; words(); save(); const c = ['L', 'R'].find(s => st[s].t === 'Cu'), z = c && st[c === 'L' ? 'R' : 'L']; if (st.on && c && st[c].add === 'nh3' && st[c].q >= .8 && z.t === 'Zn' && z.add === 'no') api.hit(); if (st.load && st.on) go(); }
      T.cv.onclick = e => { const [x, y] = T.at(e), W = T.W; if (y > 116 && y < 240 && Math.abs(x - W / 2) < 62) bridge.click(); else if (y > 116) { which.set(st.side = x < W / 2 ? 'L' : 'R'); knobs(); save(); } };
      box.append(h('p', 'row', '<button type="button" class="txt" data-new>两杯都换新的</button>')); $('[data-new]', box).onclick = () => { const old = JSON.stringify({ L: st.L, R: st.R, sec: st.sec }), put = o => { Object.assign(st, o); which.set(st.side); knobs(); refresh(); }; put({ L: Object.assign({}, D0.L, { d: 0 }), R: Object.assign({}, D0.R, { d: 0 }), sec: 0 }); App.toast('换回锌和铜，各 0.10 mol/L', '恢复', () => put(JSON.parse(old))); };
      knobs(); refresh();
      return { draw, start() { go.on = false; go(); } };
    }
  };

  /* ==================== 二、NO₂ 和 N₂O₄ 的针筒 ==================== */
  RIG.syringe = {
    name: '针筒里的 NO₂', mini: '针筒', short: '推一下，看颜色', need: () => App.chem(),
    ask: '针筒里的 NO<sub>2</sub>（红棕色）和 N<sub>2</sub>O<sub>4</sub>（无色）已经平衡。一下推到一半体积，等它稳下来，从侧面看，颜色和推之前比：', opts: ['比推之前浅，平衡往 N₂O₄ 那边移了', '和推之前一样深', '还是比推之前深，但比刚推完那一下浅'], right: 2,
    todo: '点“一下推到一半”，盯着颜色，等 Q 回到 K。',
    why: '推的一瞬间分子来不及反应，体积减半，两种气体的浓度都加倍，所以先变深。这时 $Q$ 的分子是平方，$Q$ 变成 $K$ 的 2 倍，$Q>K$，反应往生成 $\\mathrm{N_2O_4}$ 的方向走，颜色又变浅。移动只能抵消一部分：新平衡里 $\\mathrm{N_2O_4}$ 更浓，$K$ 没变，$\\mathrm{NO_2}$ 的浓度也就比原来大。',
    at: ['thm-q-criterion', 'prop-shift-pressure', 'prop-shift-temp', 'cor-k-temperature-only', 'cor-le-chatelier'],
    make(box, st, api) {
      const Chem = window.Chem, KT = T => .116 * Math.exp(-57200 / R * (1 / T - 1 / 298.15)), KC = T => KT(T) * 100 / (R * T), BATH = { ice: [273.15, '冰水 0 ℃'], room: [298.15, '室温 25 ℃'], hot: [333.15, '热水 60 ℃'] };
      st.V = inR(st.V, 20, 60, 60); st.b = BATH[st.b] ? st.b : 'room'; if (!Array.isArray(st.log)) st.log = []; st.log = st.log.filter(r => r && r.a && r.p && r.z).slice(0, 4);
      const N = (() => { const a = Math.sqrt(.116 / 4.116), nt = 100 * .06 / (R * 298.15); return nt / (1 + a) * 2; })();       // 按 NO₂ 算的总物质的量，60 mL、25 ℃、100 kPa 时装进去的
      const eq = (V, T) => { const c = N / V * 1000, k = KC(T); return (-k + Math.sqrt(k * k + 8 * k * c)) / 4; };               // 平衡时的 c(NO₂)，mol/L
      let T = BATH[st.b][0], V = st.V, y = eq(V, T), goal = null, hist = [], clk = 0, rest = null, off = null, peak = null, calm = 0;
      const C = canvas(box, 330, '竖着夹住的针筒，泡在水浴里，右边是 NO₂ 浓度随时间的记录'), keep = still(), nO2 = () => y * V / 1000, state = () => { const c2 = (N / V * 1000 - y) / 2, r = R * T / 100; return { V, T, y, z: c2, Q: y * y / c2 * r, K: KT(T), p: (y + c2) * R * T }; }, tint = c => Chem.color({ NO2g: c }, .65), // 光程取 0.65 cm，从 8 到 60 mmol/L 深浅都分得开；夜里的提亮只留三成，不然深浅会被压平
        tone = q => { const t = Glass.tones({ rgb: q.rgb, a: Math.max(.08, q.a) }, dk()); if (Ink.dark) t.base = t.base.map((v, i) => Math.round(v * .3 + q.rgb[i] * .7)); return t; };
      const sx = 74, top = 128, bot = 268, half = 25, py = v => bot - (v / 60) * (bot - top), WIN = 14;
      function draw() {
        const g = C.fit(), W = C.W, I = Ink.C, s = state(), col = tint(y), yp = py(V), bx = sx - 60, bw = 122, by = 170, bh = 142, hot = T > 315, cold = T < 280;
        Glass.beaker(g, bx, by, bw, bh, dk({ parts: 'liquid', liquid: { rgb: [214, 232, 240], a: .32, level: .84 }, seed: 3 }));
        g.fillStyle = css(I.paper); g.fillRect(sx - half, top - 6, half * 2, bot - top + 6); const tn = tone(col); g.fillStyle = css(tn.base, Ink.dark ? tn.alpha : 1); g.fillRect(sx - half + 1.5, yp, half * 2 - 3, bot - yp); g.fillStyle = css(tn.shade, Ink.dark ? .25 : .8); g.fillRect(sx + half * .35, yp, half * .65 - 1.5, bot - yp);
        // 活塞：黑橡胶头，推杆，按手
        g.fillStyle = css(I.ink); if (Ink.dark) g.globalAlpha = .55; area(g, path().M(sx - half + 1.6, yp).L(sx + half - 1.6, yp).L(sx + half - 1.6, yp - 13).L(sx + half - 5, yp - 15).L(sx - half + 5, yp - 15).L(sx - half + 1.6, yp - 13)); g.fill(); g.globalAlpha = 1; const cap = yp - 118; g.fillStyle = css(I.paper); g.fillRect(sx - 8, cap, 16, yp - 15 - cap); g.fillStyle = css(I.ink); for (const x of [-8, 8]) ln(g, path().M(sx + x, yp - 15).L(sx + x, cap), 1.6, x + 10); ln(g, path().M(sx, yp - 16).L(sx, cap + 4), .8, 3); ln(g, path().M(sx - 26, cap).L(sx + 26, cap), 5, 4); 
        keep(g, W, C.H, st.b, q => {
          Glass.beaker(q, bx, by, bw, bh, dk({ parts: 'line', marks: false, seed: 3 })); for (const d of [-1, 1]) ln(q, path().M(sx + d * half, top - 14).L(sx + d * half, bot).C(sx + d * half, bot + 5, sx + d * 5, bot + 4, sx + d * 5, bot + 9).L(sx + d * 4, bot + 17), d < 0 ? 1.6 : 2.1, 5 + d); ln(q, path().M(sx - half - 13, top - 14).L(sx - half, top - 14), 2.4, 8); ln(q, path().M(sx + half, top - 14).L(sx + half + 13, top - 14), 2.4, 9); area(q, path().M(sx - 7, bot + 13).L(sx + 7, bot + 13).L(sx + 6, bot + 25).L(sx - 6, bot + 25)); q.fill();
          for (let v = 0; v <= 60; v += 5) { const m = v % 20 === 0; ln(q, path().M(sx + half - (m ? 14 : 8), py(v)).L(sx + half - 1, py(v)), m ? 1.3 : .9, v + 3, { tip: [0, 0] }); }
          if (st.b === 'ice') for (const [x, z, a] of [[bx + 22, by + 38, .3], [bx + 100, by + 34, -.3], [bx + 28, by + 62, -.2]]) { const c = Math.cos(a) * 9, d = Math.sin(a) * 9; ln(q, path().M(x - c + d, z - d - c).L(x + c + d, z + d - c).L(x + c - d, z + d + c).L(x - c - d, z - d + c).L(x - c + d, z - d - c), 1.3, 6); }
          if (st.b === 'hot') for (const x of [bx + 14, bx + 104]) ln(q, path().M(x, by - 6).C(x + 7, by - 15, x - 7, by - 22, x, by - 32), 1.2, 7);
        });
        for (const v of [20, 40, 60]) say(g, String(v), sx - half - 6, py(v), { al: 'right', size: 13, col: I.ink2 }); say(g, `${V.toFixed(0)} mL`, sx + half + 8, Math.min(yp, by - (st.b === 'hot' ? 44 : 12)), { size: 14, bold: 1 }); say(g, `${degC(T)} ℃`, bx + bw / 2, C.H - 6, { al: 'center', size: 14 });
        // 右边的记录纸
        const x0 = 188, w = W - x0 - 22, t0 = Math.max(0, clk - WIN), YM = Math.max(y * 1000, ...hist.map(q => q[1])) > 39 ? 80 : 40, ax = Ink.axes(g, { x: x0, y: 30, w, h: 128, xr: [t0, t0 + WIN], yr: [0, YM], ys: YM / 4, yl: 'c(NO₂) / mmol·L⁻¹', xl: '时间', grid: 1 });
        const pts = hist.filter(q => q[0] >= t0).map(q => [ax.x(q[0]), ax.y(Math.min(YM, q[1]))]); if (pts.length > 1) Ink.curve(g, pts, { w: 2.6, color: Ink.dark ? [224, 160, 96] : [150, 74, 20], live: 1 }); const e = pts[pts.length - 1] || [ax.x(0), ax.y(y * 1000)]; g.fillStyle = css(I.ink); g.beginPath(); g.arc(e[0], e[1], 3.6, 0, TAU); g.fill(); say(g, (y * 1000).toFixed(1), Math.min(W - 4, e[0] + 8), e[1] - 12, { size: 13, al: e[0] > W - 44 ? 'right' : 'left', bold: 1 });
        // Q 和 K 的尺子（对数）
        const ry = 238, L0 = -2.6, L1 = 1, rx = v => x0 + (clamp(lg(v), L0, L1) - L0) / (L1 - L0) * w; g.fillStyle = css(I.ink); Ink.pen(g, path().M(x0 - 4, ry).L(x0 + w + 4, ry), { w: 1.7, seed: 4 }); for (let i = -2; i <= 1; i++) { ln(g, path().M(rx(10 ** i), ry).L(rx(10 ** i), ry + 5), 1.1, 5 + i, { tip: [0, 0] }); say(g, String(10 ** i), rx(10 ** i), ry + 15, { al: 'center', size: 13, col: I.ink2 }); }
        const kx = rx(s.K), qx = rx(s.Q), near = Math.abs(Math.log(s.Q / s.K)) < .02; ln(g, path().M(kx, ry).L(kx, ry - 24), 2, 6); say(g, `K ${s.K.toPrecision(3)}`, clamp(kx, x0 + 30, W - 34), ry - 34, { al: 'center', bold: 1 }); g.fillStyle = css(near ? I.ink : I.red); area(g, [[qx, ry + 1], [qx - 7, ry - 13], [qx + 7, ry - 13]]); g.fill(); say(g, `Q ${s.Q.toPrecision(3)}`, clamp(qx, x0 + 30, W - 34), ry + 34, { al: 'center', bold: 1, col: near ? I.ink : I.red }); say(g, near ? 'Q = K，平衡' : s.Q > s.K ? 'Q > K，往生成 N₂O₄ 走' : 'Q < K，往生成 NO₂ 走', x0 + w / 2, ry + 58, { al: 'center', size: 14, col: near ? I.ink : I.red }); say(g, 'N₂O₄ ⇌ 2NO₂', x0 + w / 2, C.H - 8, { al: 'center', size: 15 });
      }
      const even = () => { const o = y; y = eq(V, T); const s = snap(state()); y = o; return s; }, snap = s => ({ V: +s.V.toFixed(1), T: +s.T.toFixed(1), y: s.y, Q: s.Q, K: s.K });
      function step(dt) {
        clk += dt; const was = V, moving = goal != null; if (goal != null) { V += (goal - V) * Math.min(1, dt * 48); if (Math.abs(goal - V) < .15) { V = goal; goal = null; } y *= was / V; } const T1 = BATH[st.b][0]; if (Math.abs(T1 - T) > .3) T += (T1 - T) * Math.min(1, dt * 1.5); else T = T1;
        const c = () => (N / V * 1000 - y) / 2, k = KC(T), lam = 1.15; if (!moving) for (let i = 0; i < 6; i++) { const r = lam / (k + 4 * y) * (k * c() - y * y); y = clamp(y + 2 * r * dt / 6, 1e-6, N / V * 1000 * .9999); }
        const s = state(), d = Math.log(s.Q / s.K), a = Math.abs(d); hist.push([clk, y * 1000]); while (hist.length && hist[0][0] < clk - WIN - 1) hist.shift();
        if (!off && a < .012) rest = even(); if (!off && a > .06 && rest) { off = rest; peak = null; } if (off) { if (!peak || a > Math.abs(Math.log(peak.Q / peak.K)) || goal != null) peak = snap(s); if (a < .012 && goal == null && T === T1) { const q = { a: off, p: peak, z: even() }; st.log.unshift(q); st.log.length = Math.min(4, st.log.length); off = null; rest = even(); if (q.z.V / q.a.V < .65 && Math.abs(q.z.T - q.a.T) < 1) api.hit(); save(); tell(); } }
        calm = a < .004 && goal == null && T === T1 && !off && !grip ? calm + dt : 0; draw(); if (calm > .8) { step.on = false; return false; }
      }
      const wake = () => { if (!step.on) { step.on = true; calm = 0; run(step); } }, push = v => { goal = clamp(v, 20, 60); st.V = goal; sl.set(goal); save(); wake(); };
      const acts = h('div', 'pull', '<button type="button" class="box-b" data-v="30">一下推到一半</button><button type="button" class="box-b" data-v="60">拉回 60 mL</button>'), sl = range({ name: '活塞位置', min: 20, max: 60, step: 1, value: V, fmt: v => v + ' mL' }, v => { goal = v; st.V = v; save(); wake(); }), bath = seg('水浴', Object.keys(BATH).map(k => [k, BATH[k][1].replace(' ', '<br>')]), st.b, v => { st.b = v; save(); wake(); }), log = h('div', 'say'); box.append(acts, bath, sl, log);
      acts.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; const v = +b.dataset.v; if (Math.abs((goal == null ? V : goal) - v) < .5) App.toast(v === 60 ? '已经在 60 mL 了' : '已经推到 30 mL 了，先拉回去'); else push(v); };
      function tell() {
        const sw = c => { const t = tone(tint(c)); return `<i class="sw" style="background:${css(t.base, Ink.dark ? t.alpha : 1)}"></i>`; }, row = (n, q) => `<tr><td>${n}</td><td>${sw(q.y)}</td><td>${(q.y * 1000).toFixed(1)}</td><td>${q.Q.toPrecision(3)}</td><td>${q.K.toPrecision(3)}</td></tr>`;
        log.innerHTML = (st.log.length ? st.log.slice(0, 2).map(q => `<table class="tab"><caption>${Math.abs(q.z.V - q.a.V) > .5 ? `${q.a.V.toFixed(0)} → ${q.z.V.toFixed(0)} mL` : ''}${Math.abs(q.z.T - q.a.T) > .5 ? ` ${degC(q.a.T)} → ${degC(q.z.T)} ℃` : ''}</caption><tr><th></th><th>颜色</th><th>c(NO₂)</th><th>Q</th><th>K</th></tr>${row('动之前', q.a)}${row('刚动完', q.p)}${row('又平衡', q.z)}</table>`).join('') : '<p>推一下，或者换一浴水，这里会记下动之前、刚动完、重新平衡三个时刻的颜色、Q 和 K。</p>') + '<p class="dim">c(NO₂) 的单位是 mmol/L。实际上这个反应不到千分之一秒就平衡，这里放慢了几千倍。K° 用 298 K 的 0.116 和焓变 57.2 kJ/mol 算到各个温度。</p>';
      }
      let grip = null; const cv = C.cv; cv.addEventListener('pointerdown', e => { const [x, z] = C.at(e); if (Math.abs(x - sx) < 44 && z < py(V) + 24) { grip = { z, v: V, x: 0 }; cv.setPointerCapture(e.pointerId); e.preventDefault(); wake(); } }); cv.addEventListener('touchstart', e => { const t = e.touches[0], r = cv.getBoundingClientRect(); if (Math.abs(t.clientX - r.left - sx) < 44 && t.clientY - r.top < py(V) + 24) e.preventDefault(); }, { passive: false });
      cv.addEventListener('pointermove', e => { if (grip) push(Math.round(grip.v - (C.at(e)[1] - grip.z) / (bot - top) * 60)); }); const up = () => { grip = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      rest = even(); hist.push([0, y * 1000]); tell(); draw();
      return { draw, start() { step.on = false; if (goal != null || off || T !== BATH[st.b][0]) wake(); }, stop() { grip = null; } };
    }
  };

  /* ==================== 三、碘钟 ==================== */
  RIG.clock = {
    name: '碘钟', short: '算级数和活化能', need: () => Promise.resolve(),
    ask: 'S<sub>2</sub>O<sub>8</sub><sup>2−</sup> 氧化 I<sup>−</sup>，几十秒后溶液突然变蓝。别的都不动，只把 I<sup>−</sup> 的浓度加倍，变蓝要等的时间：', opts: ['变成原来的一半', '变成原来的四分之一', '基本不变'], right: 0,
    todo: '做两组只差 I⁻ 浓度的，比一比时间。',
    why: '变蓝的那一刻，加进去的 $\\mathrm{S_2O_3^{2-}}$ 刚好用完，这时消耗掉的 $\\mathrm{S_2O_8^{2-}}$ 每次都一样多，所以平均速率和时间成反比。时间减半，说明速率加倍，对 $\\mathrm{I^-}$ 是一级。换 $\\mathrm{S_2O_8^{2-}}$ 的浓度也是一样，速率方程是 $r=k\\,c(\\mathrm{S_2O_8^{2-}})\\,c(\\mathrm{I^-})$，总级数 2。方程式里 $\\mathrm{I^-}$ 的系数是 3，级数却是 1，级数要靠实验定。',
    at: ['meth-initial-rates', 'def-order', 'prop-k-units', 'emp-arrhenius', 'form-arrhenius-two-temp'],
    make(box, st, api) {
      const LV = ['0.040', '0.080', '0.160'], EA = 51800, k25 = 3e-3, S0 = 1.5e-3, kT = t => k25 * Math.exp(-EA / R * (1 / (t + 273.15) - 1 / 298.15));
      st.a = oneOf(st.a, LV, LV[1]); st.i = oneOf(st.i, LV, LV[1]); st.T = inR(st.T, 5, 45, 25); st.x = oneOf(+st.x, [1, 5, 20], 5); st.v = oneOf(st.v, ['a', 'i', 'T'], 'i'); st.rows = (Array.isArray(st.rows) ? st.rows : []).filter(r => r && LV.includes(r.a) && LV.includes(r.i) && isFinite(r.T) && r.t > 0).slice(0, 24);
      const C = canvas(box, 268, '烧杯里是碘化钾、硫代硫酸钠和淀粉，旁边一只秒表'), keep = still(); let ph = 'idle', u = 0, t = 0, end = 0, blue = 0, set = null;
      const secs = t => t >= 60 ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor(t * 10 % 10)}` : t.toFixed(1);
      function draw() {
        const g = C.fit(), W = C.W, I = Ink.C, bx = W * .3 - 62, by = 92, tx = W - 88, ty = 128, r = 58, pour = ph === 'pour' ? u : 0, lv = ph === 'idle' ? .42 : ph === 'pour' ? lerp(.42, .62, sm((u - .3) / .6)) : .62, wob = ph === 'run' && t < 4 ? { a: 1.6 * (1 - t / 4), p: t * 9 } : null;
        const mix = Glass.mix([238, 246, 250], [22, 26, 86], blue); Glass.beaker(g, bx, by, 128, 160, dk({ parts: 'liquid', liquid: { rgb: mix, a: .1 + .9 * blue, level: lv }, wave: wob, seed: 2 }));
        // 试管：装着过二硫酸钾，倒的时候歪过去
        const an = ph === 'pour' ? sm(Math.min(u, 1.35 - u) / .35) * 1.92 : 0, qx = bx + 128 - 14, qy = 24; if (ph === 'idle' || ph === 'pour') { g.save(); g.translate(qx + 12, qy + 10); g.rotate(-an); g.translate(-qx - 12, -qy - 10); tube(g, qx, qy, 24, 92, dk({ liquid: { rgb: [238, 246, 250], a: .1, level: ph === 'idle' ? .56 : Math.max(0, .56 * (1 - sm((u - .3) / .55))) }, tilt: Math.tan(Math.min(an, 1)) * .8, noDash: true, seed: 5 })); g.restore(); if (u > .32 && u < .95) { g.fillStyle = css(I.ink); ln(g, path().M(qx + 2, qy + 14).C(qx - 14, qy + 20, qx - 20, qy + 50, qx - 21, by + 78), 2.2, 4, { cut: [[.3, .34], [.7, .73]] }); } }
        keep(g, W, C.H, 'k', q => { Glass.beaker(q, bx, by, 128, 160, dk({ parts: 'line', seed: 2 })); const c = path().E(tx, ty, r, r, -1.5, TAU - 1.6); ln(q, c, 2.6, 3, { press: [.8, 1.3, 1] }); ln(q, path().E(tx, ty, r - 5, r - 5, 0, TAU), .8, 4); ln(q, path().M(tx - 5, ty - r).L(tx - 5, ty - r - 9).L(tx + 5, ty - r - 9).L(tx + 5, ty - r), 1.8, 5); ln(q, path().M(tx - 10, ty - r - 11).L(tx + 10, ty - r - 11), 4.4, 6); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, m = i % 5 === 0; ln(q, path().M(tx + (r - 8) * Math.sin(a), ty - (r - 8) * Math.cos(a)).L(tx + (r - (m ? 16 : 11)) * Math.sin(a), ty - (r - (m ? 16 : 11)) * Math.cos(a)), m ? 1.5 : .8, i, { tip: [0, 0], wob: 0 }); } });
        for (const [s, a] of [['60', 0], ['15', .25], ['30', .5], ['45', .75]]) say(g, s, tx + (r - 24) * Math.sin(a * TAU), ty - (r - 24) * Math.cos(a * TAU), { al: 'center', size: 13, col: I.ink2 }); const a = t / 60 * TAU; ln(g, path().M(tx - 10 * Math.sin(a), ty + 10 * Math.cos(a)).L(tx + (r - 10) * Math.sin(a), ty - (r - 10) * Math.cos(a)), 2.2, 7); g.beginPath(); g.arc(tx, ty, 3.6, 0, TAU); g.fill();
        say(g, `${secs(t)} s`.replace(/^(\d+:.*) s$/, '$1'), tx, ty + r + 22, { al: 'center', bold: 1, size: 21 }); if (st.x > 1 && ph === 'run') say(g, `${st.x} 倍快放`, tx, ty + r + 44, { al: 'center', size: 13, col: I.ink2 });
        say(g, ph === 'done' ? '变蓝了' : ph === 'run' ? '还是无色' : 'KI + Na₂S₂O₃ + 淀粉', bx + 64, C.H - 7, { al: 'center', size: 14 }); if (ph === 'idle') say(g, 'K₂S₂O₈', qx + 30, qy + 40, { size: 14 });
      }
      const LAB = { a: App.f('c(S_2O_8^{2-})'), i: App.f('c(I^-)') };
      const act = h('div', 'pull', '<button type="button" class="stamp" data-go></button>'), btn = $('button', act), sp = seg('快慢', [[1, '原速'], [5, '5 倍'], [20, '20 倍']], st.x, v => { st.x = +v; save(); }), sa = seg(`<span class="fx">${LAB.a}</span>`, LV.map(v => [v, v]), st.a, v => { st.a = v; dirty(); }), si = seg(`<span class="fx">${LAB.i}</span>`, LV.map(v => [v, v]), st.i, v => { st.i = v; dirty(); }), sT = range({ name: '水浴温度', min: 5, max: 45, step: 5, value: st.T, fmt: v => v + ' ℃' }, v => { st.T = v; dirty(); }), tab = h('div', 'say'), ana = h('div', 'ana'); box.append(act, sa, si, sT, sp, tab, ana);
      const label = () => { btn.textContent = ph === 'idle' ? '倒进去，掐表' : ph === 'done' ? '洗杯子，再配一组' : '这组不要了'; };
      const dirty = () => { save(); if (ph === 'run' || ph === 'pour') App.toast('改动从下一组开始算'); else if (ph === 'done') { ph = 'idle'; t = 0; blue = 0; label(); draw(); } };
      function go(dt) {
        if (ph === 'pour') { u += dt; if (u > 1.35) { ph = 'run'; } else if (u > .4) t += dt * set.x; } if (ph === 'run') { t += dt * st.x; if (t >= end) { t = end; ph = 'hue'; u = 0; } } if (ph === 'hue') { u += dt; blue = sm(u / .22); if (u > .25) { blue = 1; ph = 'done'; st.rows.unshift({ a: set.a, i: set.i, T: set.T, t: +end.toFixed(1) }); st.rows.length = Math.min(24, st.rows.length); save(); label(); table(); if (st.rows.some(p => st.rows.some(q => p.a === q.a && p.T === q.T && +q.i === 2 * +p.i))) api.hit(); } }
        draw(); if (ph === 'idle' || ph === 'done') { go.on = false; return false; }
      }
      const wake = () => { if (!go.on) { go.on = true; run(go); } };
      btn.onclick = () => {
        if (ph === 'idle') { const a = +st.a, i = +st.i; set = { a: st.a, i: st.i, T: st.T, x: st.x }; end = Math.log(a / (a - S0 / 2)) / (kT(st.T) * i) * (1 + (Math.random() + Math.random() - 1) * .018); ph = 'pour'; u = 0; t = 0; blue = 0; label(); wake(); } else { ph = 'idle'; t = 0; blue = 0; label(); draw(); }
      };
      // 哪些组能比：除了要看的那个量，别的都一样；挑点最多的一批
      function pickSet(v) { const m = {}; st.rows.forEach(r => { const k = ['a', 'i', 'T'].filter(x => x !== v).map(x => r[x]).join('|'); (m[k] = m[k] || []).push(r); }); let best = [], n = 0; for (const k in m) { const d = new Set(m[k].map(r => r[v])).size; if (d > n || d === n && m[k].length > best.length) { n = d; best = m[k]; } } return { rows: best, n }; }
      const fit = p => { const n = p.length, x = p.reduce((s, q) => s + q[0], 0) / n, y = p.reduce((s, q) => s + q[1], 0) / n, k = p.reduce((s, q) => s + (q[0] - x) * (q[1] - y), 0) / p.reduce((s, q) => s + (q[0] - x) ** 2, 0); return { k, b: y - k * x }; };
      const rate = r => S0 / 2 / r.t;
      function table() {
        tab.innerHTML = st.rows.length ? `<table class="tab"><tr><th class="fx">${LAB.a}</th><th class="fx">${LAB.i}</th><th>T/℃</th><th>t/s</th><th>r/10<sup>−6</sup></th><th></th></tr>${st.rows.map((r, n) => `<tr><td>${r.a}</td><td>${r.i}</td><td>${r.T}</td><td>${r.t.toFixed(1)}</td><td>${(rate(r) * 1e6).toPrecision(3)}</td><td><button type="button" class="txt" data-x="${n}" aria-label="划掉第 ${n + 1} 行">划掉</button></td></tr>`).join('')}</table><p class="dim">r = Δc(S<sub>2</sub>O<sub>3</sub><sup>2−</sup>) ÷ 2t，加进去的 S<sub>2</sub>O<sub>3</sub><sup>2−</sup> 每次都是 1.50×10<sup>−3</sup> mol/L，单位 mol/(L·s)。人手掐表，每次会差一两个百分点。</p>` : '<p>还没有数据。配好浓度和温度，倒进去，变蓝时表自己停，这一组就记在这里。</p>'; graph();
      }
      tab.onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; const n = +b.dataset.x, r = st.rows.splice(n, 1)[0]; save(); table(); App.toast('划掉一行', '恢复', () => { st.rows.splice(n, 0, r); save(); table(); }); };
      ana.append(h('h3', '', '拿这些数据推'), seg('要求的是', [['i', 'I⁻ 的级数'], ['a', 'S₂O₈²⁻ 的级数'], ['T', '活化能']], st.v, v => { st.v = v; save(); graph(); })); const cv = h('canvas', 'gr'), out = h('div', 'say'); ana.append(cv, out);
      function graph() {
        const v = st.v, { rows, n } = pickSet(v), nm = { a: 'S₂O₈²⁻ 浓度', i: 'I⁻ 浓度', T: '温度' }[v], pts = rows.map(r => v === 'T' ? [1000 / (r.T + 273.15), Math.log(rate(r) / (+r.a * +r.i))] : [lg(+r[v]), lg(rate(r))]);
        if (n < 2) { cv.hidden = true; out.innerHTML = `<p>要两组以上只有${nm}不同的数据，现在${st.rows.length ? (n ? '还差一组' : '没有') : '一组也没有'}。${st.rows.length ? `照着 ${App.f(v === 'a' ? '' : `c(S_2O_8^{2-})`)}${v === 'a' ? '' : ` = ${st.rows[0].a}`}${v === 'T' || v === 'a' ? `${v === 'a' ? '' : '、'}<span class="fx">${LAB.i}</span> = ${st.rows[0].i}` : ''}${v !== 'T' ? `、${st.rows[0].T} ℃` : ''} 再做一组，只改${nm}。` : ''}</p>`; return; }
        cv.hidden = false; const W = Math.max(300, Math.min(520, ana.clientWidth || 328)), g = Ink.fit(cv, W, 230), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), px = Math.max(.08, (Math.max(...xs) - Math.min(...xs)) * .18), py = Math.max(.12, (Math.max(...ys) - Math.min(...ys)) * .3), xr = [Math.min(...xs) - px, Math.max(...xs) + px], yr = [Math.min(...ys) - py, Math.max(...ys) + py], sx = Plot.niceStep(xr[1] - xr[0], 4), sy = Plot.niceStep(yr[1] - yr[0], 4), f = s => x => x.toFixed(s < .1 ? 2 : s < 1 ? 1 : 0).replace('-', '−'), ax = Ink.axes(g, { x: 48, y: 28, w: W - 66, h: 152, xr, yr, xs: sx, ys: sy, xl: v === 'T' ? '1000 K / T' : `lg c(${v === 'a' ? 'S₂O₈²⁻' : 'I⁻'})`, yl: v === 'T' ? 'ln k' : 'lg r', grid: 1, fmtx: f(sx), fmty: f(sy) }), L = fit(pts); Ink.curve(g, [Math.min(...xs) - px * .6, Math.max(...xs) + px * .6].map(x => [ax.x(x), ax.y(clamp(L.k * x + L.b, yr[0], yr[1]))]), { w: 1.8 }); g.fillStyle = css(Ink.C.red); pts.forEach(p => { g.beginPath(); g.arc(ax.x(p[0]), ax.y(p[1]), 4.6, 0, TAU); g.fill(); });
        const ea = -L.k * R; math(out, v === 'T' ? `<p>斜率 ${num(L.k, 2)}（横轴已经乘了 1000），等于 $-E_\\mathrm{a}/R$，所以 $E_\\mathrm{a}=${ea.toFixed(1)}\\unit{kJ\\cdot mol^{-1}}$。文献值约 51.8 kJ/mol。${n < 3 ? '再多做一两个温度，直线更可靠。' : ''}</p>` : `<p>斜率 ${num(L.k, 2)}，就是对 ${v === 'a' ? '$\\mathrm{S_2O_8^{2-}}$' : '$\\mathrm{I^-}$'} 的级数，取 ${Math.round(L.k)}。${st.rows[0] ? `这时 $k=\\dfrac{r}{c(\\mathrm{S_2O_8^{2-}})\\,c(\\mathrm{I^-})}=${App.texsci(rate(rows[0]) / (+rows[0].a * +rows[0].i), 3)}\\unit{L\\cdot mol^{-1}\\cdot s^{-1}}$（${rows[0].T} ℃）。` : ''}${n < 3 ? '还可以加第三个浓度，看点是不是在一条直线上。' : ''}</p>`);
      }
      label(); draw(); table();
      return { draw() { draw(); graph(); }, start() { go.on = false; if (ph !== 'idle' && ph !== 'done') wake(); } };
    }
  };

  /* ==================== 四、分光光度计 ==================== */
  const gs = (l, m, s) => Math.exp(-.5 * ((l - m) / s) ** 2), EPS = l => 11000 / 1.2162 * (.95 * gs(l, 517, 20) + .6 * gs(l, 480, 26) + .42 * gs(l, 432, 30));     // 邻二氮菲亚铁的吸收曲线，峰在 510 nm，ε = 1.1×10⁴
  // 一种波长的光是什么颜色
  function ray(l) { const u = (a, b) => clamp((l - a) / (b - a)); let r = 0, g = 0, b = 0; if (l < 440) { r = .55 * u(440, 390); b = .55 + .45 * u(390, 430); } else if (l < 490) { g = u(440, 490); b = 1; } else if (l < 510) { g = 1; b = u(510, 490); } else if (l < 580) { r = u(510, 580); g = 1; } else if (l < 645) { r = 1; g = u(645, 580); } else r = l > 690 ? .8 : 1; return Glass.mix([r, g, b].map(v => 255 * Math.pow(v, .8)), [128, 124, 118], .22); }
  RIG.spectro = {
    name: '分光光度计', short: '一条工作曲线，一份未知样', need: () => App.chem(),
    ask: '用邻二氮菲测铁，在最大吸收波长 510 nm 拉出一条工作曲线。把波长转到 550 nm，再拉一条，新的这条：', opts: ['整条往下平移', '还从原点出发，斜率变小', '不变，浓度没有变'], right: 1,
    todo: '在 510 nm 测三个以上标准样，把波长转到 550 nm 左右再测三个。',
    why: '$A=\\varepsilon bc$ 里，波长只管 $\\varepsilon$。550 nm 处的 $\\varepsilon$ 比峰顶小得多，斜率 $\\varepsilon b$ 跟着变小；$c=0$ 时 $A$ 还是 0，所以直线仍从原点出发。斜率小了，同样的读数误差折合成更大的浓度误差，因此测定选在峰顶。峰顶处 $\\varepsilon$ 随波长变化也最平缓，单色光不够纯时直线弯得最少。',
    at: ['thm-lambert-beer', 'def-molar-absorptivity', 'meth-calibration-curve', 'prop-beer-deviation', 'form-photometric-error'],
    make(box, st, api) {
      const Chem = window.Chem, SETS = { thin: [0, .8, 1.6, 2.4, 3.2, 4], thick: [0, 4, 8, 12, 16, 20] }, BW = { 2: 1, 40: 20 }, STRAY = .004, M = 55.85e3;
      st.l = inR(st.l, 400, 650, 560); st.b = oneOf(+st.b, [.5, 1, 2, 3], 1); st.set = oneOf(st.set, ['thin', 'thick'], 'thin'); st.bw = oneOf(+st.bw, [2, 40], 2); st.at = inR(st.at, 0, 6, 3); st.view = oneOf(st.view, ['abs', 'cal'], 'abs'); st.unk = inR(st.unk, .5, 4.5, 0) || +(1.2 + Math.random() * 2.4).toFixed(2); st.runs = st.runs && typeof st.runs === 'object' && !Array.isArray(st.runs) ? st.runs : {}; st.scan = Array.isArray(st.scan) ? st.scan.filter(p => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])) : []; st.ok = !!st.ok;
      const key = () => [Math.round(st.l), st.b, st.set, st.bw].join('|'), conc = n => n === 6 ? st.unk : SETS[st.set][n], mol = n => conc(n) / M;
      // 仪器读到的：在带宽里对各波长的透过光取平均，再加一点杂散光
      function A(c, l) { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const f = 1 - Math.abs(k) / 5; w += f; s += f * Math.pow(10, -EPS(l + k * BW[st.bw] / 4) * st.b * c); } const T = s / w; return -lg((T + STRAY) / (1 + STRAY)); }
      const read = n => n ? A(mol(n), st.l) : 0, C = canvas(box, 246, '分光光度计的光路：光源、单色器转盘、比色皿、检测器'), keep = still(); let slide = 1, pos = 0;
      const dial = W => [W * .27, 150, 42];
      function draw() {
        const g = C.fit(), W = C.W, I = Ink.C, y = 150, [dx, dy, r] = dial(W), cw = 20 + st.b * 18, cx = W * .62, ex = W - 44, a = read(st.at), T = Math.pow(10, -a), col = ray(st.l), beam = (x0, x1, al, w) => { g.fillStyle = css(col, al); area(g, [[x0, y - w / 2], [x1, y - w / 2], [x1, y + w / 2], [x0, y + w / 2]]); g.fill(); };
        // 光：白光进单色器，出来一种颜色，过比色皿变弱
        g.fillStyle = css(Ink.dark ? [240, 236, 214] : [236, 228, 190], .8); area(g, [[34, y - 5], [dx - r, y - 5], [dx - r, y + 5], [34, y + 5]]); g.fill(); beam(dx + r, cx - cw / 2, .95, st.bw === 2 ? 7 : 13); beam(cx + cw / 2, ex - 14, Math.max(.04, .95 * T), st.bw === 2 ? 7 : 13);
        const liq = Chem.color({ FePhen: mol(st.at) }, st.b * 1.4), tn = Glass.tones({ rgb: liq.rgb, a: Math.max(.05, liq.a) }, dk()), q0 = y - 46 + (1 - slide) * -60, q1 = q0 + 88; g.fillStyle = css(tn.base, Ink.dark ? tn.alpha : 1); area(g, [[cx - cw / 2 + 2, q0 + 16], [cx + cw / 2 - 2, q0 + 16], [cx + cw / 2 - 2, q1 - 3], [cx - cw / 2 + 2, q1 - 3]]); g.fill(); if (slide > .98) { for (let i = 0; i < 10; i++) beam(cx - cw / 2 + 2 + (cw - 4) * i / 10, cx - cw / 2 + 2 + (cw - 4) * (i + 1) / 10, .95 * Math.pow(10, -a * (i + .5) / 10), st.bw === 2 ? 7 : 13); }
        g.fillStyle = css(I.ink); ln(g, path().M(cx - cw / 2, q0).L(cx - cw / 2, q1).L(cx + cw / 2, q1).L(cx + cw / 2, q0), 2, 4, { press: [.8, 1.1, 1.3, .9] }); ln(g, path().M(cx - cw / 2 + 2, q0 + 16).L(cx + cw / 2 - 2, q0 + 16), 1, 5);
        keep(g, W, C.H, 's' + st.bw, q => {
          ln(q, path().E(20, y, 13, 13, 0, TAU), 1.9, 3); ln(q, path().M(14, y + 4).C(16, y - 8, 20, y + 6, 22, y - 6).L(26, y + 3), 1.2, 4); ln(q, path().M(14, y + 14).L(14, y + 22).L(26, y + 22).L(26, y + 14), 1.6, 5);
          const cir = path().E(dx, dy, r, r, 0, TAU); ln(q, cir, 2.3, 6, { press: [1.3, .8, 1.1] }); for (let i = 0; i <= 25; i++) { const an = Math.PI * (.75 + 1.5 * i / 25), m = i % 5 === 0; ln(q, path().M(dx + (r - 1) * Math.cos(an), dy + (r - 1) * Math.sin(an)).L(dx + (r - (m ? 10 : 6)) * Math.cos(an), dy + (r - (m ? 10 : 6)) * Math.sin(an)), m ? 1.4 : .8, i, { tip: [0, 0] }); }
          const s = st.bw === 2 ? 5 : 9, x = dx + r + 9; ln(q, path().M(x, y - 26).L(x, y - s), 3.4, 8); ln(q, path().M(x, y + s).L(x, y + 26), 3.4, 9);
          area(q, path().M(ex - 14, y - 22).L(ex + 2, y - 22).L(ex + 2, y + 22).L(ex - 14, y + 22)); q.fill(); ln(q, path().M(ex + 2, y).C(ex + 22, y, ex + 26, y - 20, ex + 22, y - 62), 1.8, 10);
          ln(q, path().M(W - 142, 12).L(W - 6, 12).L(W - 6, 86).L(W - 142, 86).L(W - 142, 12), 2.1, 11, { press: [.8, 1, 1.4, 1.2, .8], tip: [0, 0] });
        });
        const an = Math.PI * (.75 + 1.5 * (st.l - 400) / 250); g.fillStyle = css(I.ink); ln(g, path().M(dx - 12 * Math.cos(an), dy - 12 * Math.sin(an)).L(dx + (r - 12) * Math.cos(an), dy + (r - 12) * Math.sin(an)), 3, 7); g.beginPath(); g.arc(dx, dy, 5, 0, TAU); g.fill(); g.fillStyle = css(col); g.beginPath(); g.arc(dx, dy + r * .62, 7, 0, TAU); g.fill();
        say(g, `A  ${a.toFixed(3)}`, W - 132, 36, { size: 21, bold: 1 }); say(g, `T  ${(T * 100).toFixed(1)}%`, W - 132, 65, { size: 17 }); say(g, `${Math.round(st.l)} nm`, dx, dy - r - 15, { al: 'center', bold: 1, size: 17 }); for (const [s, x, z] of [['光源', 20, 214], ['单色器', dx, 214], ['比色皿', cx, 214], ['检测器', ex - 6, 214]]) say(g, s, x + (s === '光源' ? 4 : 0), z, { al: 'center', size: 14 }); say(g, '拖着转', dx, 233, { al: 'center', size: 13, col: I.ink2 }); say(g, `${st.b} cm`, cx, 233, { al: 'center', size: 13, col: I.ink2 });
      }
      /* --- 试样架 --- */
      const rack = h('div', 'rack'); rack.setAttribute('role', 'radiogroup'); rack.setAttribute('aria-label', '放哪一份进光路'); box.append(rack);
      function shelf() { rack.innerHTML = [0, 1, 2, 3, 4, 5, 6].map(n => `<button type="button" role="radio" data-n="${n}" aria-checked="${n === st.at}"><canvas></canvas><span>${n === 6 ? '未知' : n ? conc(n) : '空白'}</span></button>`).join(''); $$('canvas', rack).forEach((c, n) => { const g = Ink.fit(c, 30, 58), q = Chem.color({ FePhen: mol(n) }, 1.6); tube(g, 5, 2, 20, 54, dk({ liquid: { rgb: q.rgb, a: Math.max(.05, q.a), level: .72 }, noDash: true, seed: n + 1 })); }); }
      rack.onclick = e => { const b = e.target.closest('button'); if (b) put(+b.dataset.n); };
      function put(n) { if (n === st.at) { mark(); return; } st.at = n; $$('button', rack).forEach(b => b.setAttribute('aria-checked', String(+b.dataset.n === n))); slide = Ink.still ? 1 : 0; save(); run(dt => { slide = Math.min(1, slide + dt * 4); draw(); if (slide >= 1) { mark(); return false; } }); if (Ink.still) mark(); }
      // 放进去就读一次数，记到当前这组条件名下
      function mark() { if (st.view === 'cal') { const k = key(), r = st.runs[k] || (st.runs[k] = {}); r[st.at] = +(read(st.at) + (st.at ? (Math.random() - .5) * .003 : 0)).toFixed(3); const ks = Object.keys(st.runs); if (ks.length > 8) delete st.runs[ks[0]]; const good = Object.keys(st.runs).filter(k => [1, 2, 3, 4, 5].filter(n => st.runs[k][n] != null).length >= 3).map(k => k.split('|')); if (good.some(a => Math.abs(a[0] - 510) <= 6 && good.some(b => b[0] >= 535 && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]))) api.hit(); save(); } plot(); }
      const turn = l => { const v = clamp(Math.round(l), 400, 650); if (v === st.l) return; const a = st.l; st.l = v; if (st.view === 'abs' && st.at) for (let x = a; x !== v;) { x += Math.sign(v - x); trail(x); } wl.set(v); draw(); soon(); save(); }, trail = x => { const i = st.scan.findIndex(p => p[0] === x), y = +A(mol(st.at), x).toFixed(4); if (i < 0) st.scan.push([x, y]); else st.scan[i][1] = y; };
      const soon = (() => { let q = 0; return () => { if (!q) q = requestAnimationFrame(() => { q = 0; plot(); }); }; })();
      const wl = range({ name: '波长', min: 400, max: 650, step: 1, value: st.l, fmt: v => v + ' nm' }, turn), wipe = () => { st.scan = []; };
      const views = seg('记录纸上画', [['abs', '吸收曲线'], ['cal', '工作曲线']], st.view, v => { st.view = v; save(); sync(); }), cu = seg('比色皿 / cm', [.5, 1, 2, 3].map(v => [v, v]), st.b, v => { st.b = +v; wipe(); draw(); plot(); save(); }), se = seg('标准系列', [['thin', '稀的'], ['thick', '浓的']], st.set, v => { st.set = v; wipe(); shelf(); draw(); plot(); save(); }), sl = seg('狭缝', [[2, '窄，2 nm'], [40, '宽，40 nm']], st.bw, v => { st.bw = +v; wipe(); draw(); plot(); save(); });
      const cv = h('canvas', 'gr'), out = h('div', 'say'), un = h('div', 'unk'), acts = h('div', 'pull'); box.append(wl, views, cv, out, acts, un, cu, sl, se);
      let had = null; const btns = s => { if (s !== had) acts.innerHTML = had = s; };          // 每帧都重建，手指底下的按钮会点空
      const nowRun = () => st.runs[key()] || {}, fitRun = r => { const p = [0, 1, 2, 3, 4, 5].filter(n => r[n] != null).map(n => [conc(n), r[n]]); if (p.filter(q => q[0] > 0).length < 2) return null; const n = p.length, x = p.reduce((s, q) => s + q[0], 0) / n, y = p.reduce((s, q) => s + q[1], 0) / n, sxx = p.reduce((s, q) => s + (q[0] - x) ** 2, 0), sxy = p.reduce((s, q) => s + (q[0] - x) * (q[1] - y), 0), syy = p.reduce((s, q) => s + (q[1] - y) ** 2, 0), k = sxy / sxx; return { k, b: y - k * x, r: sxy / Math.sqrt(sxx * syy || 1), n }; };
      function plot() {
        const W = Math.max(300, Math.min(560, cv.parentElement.clientWidth || 328)), g = Ink.fit(cv, W, 236), I = Ink.C;
        if (st.view === 'abs') {
          const p = st.scan.slice().sort((a, b) => a[0] - b[0]), top = Math.max(.4, ...p.map(q => q[1]), read(st.at)) * 1.15, s = Plot.niceStep(top, 4), ax = Ink.axes(g, { x: 44, y: 26, w: W - 62, h: 160, xr: [400, 650], yr: [0, top], xs: 50, ys: s, xl: '波长 / nm', yl: 'A', grid: 1, fmty: v => v.toFixed(s < .1 ? 2 : 1) });
          let seg = []; const segs = [seg]; p.forEach((q, i) => { if (i && q[0] - p[i - 1][0] > 3) { seg = []; segs.push(seg); } seg.push([ax.x(q[0]), ax.y(q[1])]); }); segs.forEach(q => q.length > 1 && Ink.curve(g, q, { w: 2.5, live: 1 })); g.fillStyle = css(I.red); g.beginPath(); g.arc(ax.x(st.l), ax.y(read(st.at)), 4.8, 0, TAU); g.fill(); const m = p.reduce((a, b) => !a || b[1] > a[1] ? b : a, null);
          out.innerHTML = !st.at ? '<p>光路里是空白，吸光度一直是 0。换一份有颜色的再转波长。</p>' : p.length < 4 ? '<p>拖转盘或滑块，走过的波长都会画下来。</p>' : p.length > 200 ? `<p>最高点在 ${m[0]} nm，A = ${m[1].toFixed(3)}。橙红色的溶液吸收蓝绿光，测定就选峰顶这个波长。</p>` : `<p>现在走过的这段里，${m[0]} nm 处最高，A = ${m[1].toFixed(3)}。两边都走一走，看是不是峰顶。</p>`;
          btns('<button type="button" class="box-b" data-scan>从头扫一遍</button>' + (m && p.length > 200 ? '<button type="button" class="box-b" data-peak>去画工作曲线</button>' : '')); un.hidden = true;
        } else {
          const all = SETS[st.set], r = nowRun(), F = fitRun(r), mx = all[5] * 1.12, tops = Object.keys(st.runs).filter(k => k.split('|')[2] === st.set).flatMap(k => Object.values(st.runs[k])), top = Math.max(.3, ...tops) * 1.15, s = Plot.niceStep(top, 4), ax = Ink.axes(g, { x: 44, y: 26, w: W - 62, h: 160, xr: [0, mx], yr: [0, top], xs: all[1], ys: s, xl: 'c(Fe) / mg·L⁻¹', yl: 'A', grid: 1, fmtx: v => String(+v.toFixed(1)), fmty: v => v.toFixed(s < .1 ? 2 : 1) }), cur = key();
          for (const k in st.runs) { const [l, b, z, w] = k.split('|'); if (z !== st.set || k === cur) continue; const f = fitRun(st.runs[k]); if (!f || f.n < 3) continue; Ink.curve(g, [[ax.x(0), ax.y(Math.max(0, f.b))], [ax.x(mx * .96), ax.y(Math.max(0, f.k * mx * .96 + f.b))]], { w: 1.3, color: I.ink2, dash: 1 }); say(g, `${l} nm${+b !== st.b ? ` ${b} cm` : ''}${+w !== st.bw ? ' 宽缝' : ''}`, ax.x(mx * .96), clamp(ax.y(f.k * mx * .96 + f.b) - 9, 34, 182), { al: 'right', size: 13, col: I.ink2 }); }
          if (F) { const e = clamp((top - F.b) / F.k, 0, mx * .97); Ink.curve(g, [[ax.x(0), ax.y(Math.max(0, F.b))], [ax.x(e), ax.y(F.k * e + F.b)]], { w: 1.9 }); } g.fillStyle = css(I.ink); for (let n = 0; n < 6; n++) if (r[n] != null) { g.beginPath(); g.arc(ax.x(conc(n)), ax.y(r[n]), 4.6, 0, TAU); g.fill(); }
          if (F && r[6] != null) { const x = (r[6] - F.b) / F.k; g.fillStyle = css(I.red); if (x > 0 && x < mx && r[6] < top) { Ink.curve(g, [[ax.x(0), ax.y(r[6])], [ax.x(x), ax.y(r[6])], [ax.x(x), ax.y(0)]], { w: 1.4, color: I.red, dash: 1 }); say(g, `A = ${r[6].toFixed(3)}`, ax.x(0) + 8, ax.y(r[6]) - 10, { size: 13, col: I.red }); } }
          const left = [1, 2, 3, 4, 5].filter(n => r[n] == null), bend = F && F.n >= 5 && F.r < .998, th = EPS(st.l) * st.b / M;
          out.innerHTML = left.length === 5 ? `<p>在 ${st.l} nm、${st.b} cm 下还没测过。依次点试样架上的标准样，每放一份就在纸上记一点。</p>` : `<p>${F ? `A = ${F.k.toFixed(4)} c ${F.b < -5e-4 ? '−' : '+'} ${Math.abs(F.b).toFixed(3)}，r = ${F.r.toFixed(4)}。` : '再测一份就能连线。'}${left.length ? `还剩 ${left.map(n => conc(n)).join('、')} mg/L 没测。` : bend ? `点子连起来往下弯，偏离了朗伯–比尔定律。${Math.max(...Object.values(r)) > 1.8 ? '浓的那几份几乎把光吸光了，检测器收到的光里杂散光占了不少，A 上不去。' : ''}${st.bw === 40 ? '狭缝宽，一次进来 40 nm 宽的一段光，各波长的 ε 不一样，合起来就不成直线。' : ''}` : `五点在一条直线上，斜率就是 εb，折合 ε = ${(e => `${(F.k * M / st.b / 10 ** e).toFixed(1)}×10<sup>${e}</sup>`)(Math.floor(lg(F.k * M / st.b)))} L/(mol·cm)。`}</p>`;
          if (F && Math.abs(F.k - th) / th > .15 && !left.length && !bend) out.innerHTML += '<p>斜率比单色光时小，是狭缝太宽的缘故。</p>';
          btns(left.length ? '<button type="button" class="box-b" data-all>剩下的标准样都测了</button>' : ''); un.hidden = false; const rd = r[6]; $('.uq', un).innerHTML = rd == null ? '未知样还没测。把它放进光路。' : `未知样 A = ${rd.toFixed(3)}${rd > 1 ? '，偏高，读数误差大，换薄一点的比色皿' : rd < .15 ? '，偏低，读数误差大，换厚一点的比色皿或转回峰顶' : ''}。它含铁多少？`; $('.urow', un).hidden = rd == null;
        }
      }
      un.innerHTML = '<h3>未知样</h3><p class="uq"></p><div class="row urow"><input class="field" inputmode="decimal" autocomplete="off" placeholder="算出来的数" aria-label="未知样含铁多少，mg/L"><span class="un">mg/L</span><button type="button" class="box-b" data-ck>对一下</button></div><p class="ures" role="status"></p><button type="button" class="txt" data-nu>换一份未知样</button>'; const inp = $('input', un), res = $('.ures', un), keepIn = App.keep(inp, 'rig-spectro');
      const check = () => { const v = Plot.parseNum(inp.value); if (!isFinite(v)) { res.className = 'ures red'; res.textContent = '写一个数，比如 2.35。'; return; } const e = (v - st.unk) / st.unk, good = Math.abs(e) <= .03; st.ok = st.ok || good; save(); res.className = 'ures ' + (good ? 'green' : 'red'); res.textContent = good ? `对。这份样含铁 ${st.unk.toFixed(2)} mg/L，相对误差 ${(Math.abs(e) * 100).toFixed(1)}%。` : `差了 ${(Math.abs(e) * 100).toFixed(0)}%，${e > 0 ? '偏高' : '偏低'}。${Object.keys(nowRun()).length < 4 ? '先把标准样测全，再用直线方程反算。' : '用上面的直线方程，把 A 代进去解 c。'}`; };
      un.onclick = e => { if (e.target.closest('[data-ck]')) check(); if (e.target.closest('[data-nu]')) { st.unk = +(.9 + Math.random() * 2.9).toFixed(2); for (const k in st.runs) delete st.runs[k][6]; keepIn.clear(); res.textContent = ''; save(); shelf(); draw(); plot(); App.toast('换了一份，重新测它的吸光度'); } }; inp.onkeydown = e => { if (e.key === 'Enter') check(); };
      acts.onclick = e => { if (e.target.closest('[data-scan]')) { if (!st.at) put(4); wipe(); let x = 400; run(dt => { const n = Math.max(1, Math.round(dt * 130)); for (let i = 0; i < n && x <= 650; i++) trail(x++); st.l = Math.min(650, x - 1); wl.set(st.l); draw(); plot(); if (x > 650) { save(); return false; } }); } else if (e.target.closest('[data-peak]')) { const m = st.scan.reduce((a, b) => b[1] > a[1] ? b : a); st.l = m[0]; wl.set(st.l); st.view = 'cal'; views.set('cal'); save(); sync(); } else if (e.target.closest('[data-all]')) { const q = [0, 1, 2, 3, 4, 5].filter(n => nowRun()[n] == null); let w = .3; run(dt => { w += dt; if (w > .42) { w = 0; if (!q.length) return false; put(q.shift()); } }); } };
      const sync = () => { draw(); plot(); };
      let hold = null; const k = C.cv, ang = e => { const [x, y] = C.at(e), [dx, dy] = dial(C.W); return [Math.atan2(y - dy, x - dx), Math.hypot(x - dx, y - dy)]; }; k.addEventListener('touchstart', e => { const [, d] = ang(e.touches[0]); if (d < 58) e.preventDefault(); }, { passive: false }); k.addEventListener('pointerdown', e => { const [a, d] = ang(e); if (d < 58) { hold = a; pos = st.l; k.setPointerCapture(e.pointerId); } }); k.addEventListener('pointermove', e => { if (hold == null) return; const [a] = ang(e); let d = a - hold; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; hold = a; pos = clamp(pos + d / (Math.PI * 1.5) * 250, 400, 650); turn(pos); }); const up = () => { hold = null; }; k.addEventListener('pointerup', up); k.addEventListener('pointercancel', up);
      shelf(); sync();
      return { draw() { shelf(); sync(); }, start() { slide = 1; draw(); } };
    }
  };

  /* ==================== 五、分液漏斗 ==================== */
  RIG.funnel = {
    name: '分液漏斗', short: '一次用完，还是分几次', need: () => App.chem(),
    ask: '100 mL 碘水，60 mL 四氯化碳。一次全倒进去萃取，和分成三份、每份 20 mL 萃取三次，水里剩下的碘哪一种少？', opts: ['一次用完剩得少', '两种一样，溶剂总量没变', '分三次剩得少'], right: 2,
    todo: '两只漏斗一起做完，看各剩多少。',
    why: '每萃取一次，水里剩下的比例是 $V_\\text{水}/(DV_\\text{有}+V_\\text{水})$。一次用 60 mL，剩 $100/(85\\times60+100)=1/52$；分三次，每次剩 $100/(85\\times20+100)=1/18$，三次连乘是 $1/5832$。每次换上的都是不含碘的新溶剂，又重新分配一遍，所以少量多次更干净。',
    at: ['form-multiple-extraction', 'thm-distribution-law', 'def-distribution-ratio', 'form-extraction-percent'],
    make(box, st, api) {
      const Chem = window.Chem, VW = 100, M0 = 20, MI = 253.8, KD = 85;
      st.n = inR(st.n, 2, 5, 3) | 0; st.v = inR(st.v, 10, 90, 60); st.ki = !!st.ki; st.log = (Array.isArray(st.log) ? st.log : []).filter(r => r && r.v > 0 && r.n > 1).slice(0, 6);
      const D = () => st.ki ? KD / (1 + Math.pow(10, 2.85) * .1) : KD, part = v => VW / (D() * v + VW); let k = 0, ph = 'idle', u = 0, F = null, auto = false;
      const fresh = () => { k = 0; ph = 'idle'; u = 0; F = [{ w: M0, o: 0, v: 0, e: 0, out: 0, col: 0 }, { w: M0, o: 0, v: 0, e: 0, out: 0, col: 0 }]; }; fresh();
      const C = canvas(box, 356, '左右两只分液漏斗，下面各接一只烧杯'), keep = still();
      // 漏斗的内壁：[半宽, 高度]。算出体积和液面高度的对应
      const W1 = [[8, 0], [8, 10], [15, 20], [31, 40], [41, 62], [43, 84], [39, 108], [30, 132], [19, 156], [9, 178], [4, 192], [4, 200]], half = y => { for (let i = 1; i < W1.length; i++) if (y <= W1[i][1]) { const [a, p] = W1[i - 1], [b, q] = W1[i]; return lerp(a, b, (y - p) / (q - p || 1)); } return 4; }, VOL = (() => { const a = []; let s = 0; for (let y = 200; y >= 0; y--) { s += Math.PI * half(y) ** 2; a[y] = s; } return a; })(), UNIT = VOL[26] / 200, yOf = v => { const t = v * UNIT; let y = 200; while (y > 0 && VOL[y] < t) y--; return y; };
      const shapeOf = (cx, y0) => { const p = [], q = []; for (let y = 0; y <= 200; y += 4) { p.push([cx + half(y), y0 + y]); q.push([cx - half(y), y0 + y]); } return [p, q]; };
      const hue = (m, v, org) => m <= 0 ? { rgb: [240, 246, 248], a: .08 } : Chem.color(org ? { I2o: m / 1000 / MI / v * 1000 } : st.ki ? { I3: m / 1000 / MI / v * 1000 * .986 } : { I2: m / 1000 / MI / v * 1000 }, 3.2);
      function fill(g, cx, y0, a, b, c, top) { if (b - a < .6) return; const t = Glass.tones({ rgb: c.rgb, a: Math.max(.07, c.a) }, dk()), p = []; for (let y = a; y <= b; y += 2) p.push([cx + half(y), y0 + y]); const r = p.concat(path().E(cx, y0 + b, half(b), half(b) * .16, 0, Math.PI).p, p.map(q => [2 * cx - q[0], q[1]]).reverse(), path().E(cx, y0 + a, half(a), half(a) * .16, Math.PI, TAU).p); g.fillStyle = css(t.base, Ink.dark ? t.alpha * .92 : 1); area(g, r); g.fill(); g.save(); area(g, r); g.clip(); g.fillStyle = css(t.shade, Ink.dark ? .3 : .75); area(g, p.map(q => [cx + (q[0] - cx) * .55, q[1]]), p.map(q => [q[0] + 2, q[1]]).reverse()); g.fill(); g.restore(); if (top) { g.fillStyle = css(t.top); area(g, path().E(cx, y0 + a, half(a), half(a) * .16, 0, TAU)); g.fill(); } g.fillStyle = css(Ink.C.ink); ln(g, path().E(cx, y0 + a, half(a), half(a) * .16, Math.PI, 0), 1, 5); if (top) ln(g, path().E(cx, y0 + a, half(a), half(a) * .16, Math.PI, TAU), .8, 6); }
      function draw() {
        const g = C.fit(), W = C.W, I = Ink.C, y0 = 44;
        [W * .26, W * .74].forEach((cx0, j) => {
          const f = F[j], live = j || k === 0, sh = ph === 'shake' && live && f.v ? Math.sin(u * 26) * 6 * Math.sin(Math.min(1, u / 1.4) * Math.PI) : 0, cx = cx0 + sh, yb = yOf(f.v), yt = yOf(f.v + VW), mixd = ph === 'shake' && live && f.v ? Math.sin(Math.min(1, u / 1.5) * Math.PI) : 0;
          const a = hue(f.w, VW), b = hue(f.o, Math.max(f.v, 1), 1); if (mixd > .02) { const m = { rgb: Glass.mix(a.rgb, b.rgb, .5), a: Math.max(a.a, b.a) }; fill(g, cx, y0, yt, lerp(yb, 198, mixd > .15 ? 1 : 0), m, 1); if (mixd <= .15) fill(g, cx, y0, yb, 198, b); const r = Glass.rng(5 + j); g.fillStyle = css(Glass.tones(b, dk()).base); for (let i = 0; i < 46; i++) { const y = lerp(yt + 8, 176, r()), x = cx + (r() * 2 - 1) * (half(y) - 5); g.globalAlpha = mixd; g.beginPath(); g.arc(x + Math.sin(u * 13 + i) * 3, y0 + y + Math.cos(u * 11 + i) * 3, 1.6 + r() * 2.6, 0, TAU); g.fill(); } g.globalAlpha = 1; } else { fill(g, cx, y0, yt, yb, a, 1); fill(g, cx, y0, yb, 198, b); }
          const bw = 92, bx = cx0 - bw / 2, by = 258; Glass.beaker(g, bx, by, bw, 72, dk({ parts: 'liquid', noDash: true, liquid: { rgb: hue(f.col, Math.max(f.out, 1), 1).rgb, a: f.out ? hue(f.col, f.out, 1).a : 0, level: f.out ? clamp(f.out / 100, .06, .9) : 0 }, seed: 6 }));
          if (ph === 'drain' && live && u < .8) { g.fillStyle = css(Glass.tones(b, dk()).base); g.fillRect(cx0 - 2, y0 + 222, 4, by + 58 - y0 - 222); }
          g.save(); g.translate(sh, 0); fun[j](g, W, C.H, 'f' + j, q => { const [p, z] = shapeOf(cx0, y0); ln(q, p, 2.3, 4, { press: [.8, 1.1, 1.4, 1.1] }); ln(q, z, 1.6, 5, { cut: [[.34, .38]] }); area(q, path().M(cx0 - 10, y0 + 2).L(cx0 - 7, y0 - 12).L(cx0 + 7, y0 - 12).L(cx0 + 10, y0 + 2)); q.fill(); ln(q, path().E(cx0, y0 - 14, 11, 3.4, 0, TAU), 1.8, 7); ln(q, path().M(cx0 + 3.6, y0 + 208).L(cx0 + 3, y0 + 226).L(cx0 - 3, y0 + 230).L(cx0 - 3.6, y0 + 208), 1.5, 8); area(q, path().M(cx0 - 9, y0 + 197).L(cx0 + 9, y0 + 197).L(cx0 + 9, y0 + 208).L(cx0 - 9, y0 + 208)); Glass.erase(q); q.fillStyle = css(I.ink); ln(q, path().M(cx0 - 9, y0 + 197).L(cx0 + 9, y0 + 197).L(cx0 + 9, y0 + 208).L(cx0 - 9, y0 + 208).L(cx0 - 9, y0 + 197), 1.5, 9, { tip: [0, 0] }); area(q, path().M(cx0 + 9, y0 + 200).L(cx0 + 18, y0 + 199).L(cx0 + 24, y0 + 194).L(cx0 + 27, y0 + 203).L(cx0 + 24, y0 + 211).L(cx0 + 18, y0 + 206).L(cx0 + 9, y0 + 205)); q.fill(); ln(q, path().M(cx0 - 26, y0 + 60).C(cx0 - 31, y0 + 76, cx0 - 31, y0 + 92, cx0 - 27, y0 + 106), 1, 10); }); g.restore();
          cup[j](g, W, C.H, 'c' + j, q => Glass.beaker(q, bx, by, bw, 72, dk({ parts: 'line', marks: false, seed: 6 })));
          say(g, j ? `每次 ${+(st.v / st.n).toFixed(1)} mL，做完 ${k}/${st.n} 次` : `一次用 ${st.v} mL`, cx0, 12, { al: 'center', bold: 1, size: 15 }); say(g, `水里还有 ${mg(f.w)}`, cx0, C.H - 10, { al: 'center', size: 15 });
          if (f.v > 4 && ph !== 'shake') { say(g, '水', cx0 + (j ? -56 : -56), y0 + (yt + yb) / 2, { al: 'center' }); say(g, 'CCl₄', cx0 - 48, y0 + clamp((yb + 190) / 2, yb + 8, 178), { al: 'center', size: 14 }); }
        });
      }
      const fun = [still(), still()], cup = [still(), still()], mg = m => m >= 1 ? m.toFixed(1) + ' mg' : m >= .01 ? m.toFixed(m >= .1 ? 2 : 3) + ' mg' : (m * 1000).toFixed(m * 1000 >= 1 ? 1 : 3) + ' μg';
      const acts = h('div', 'pull', '<button type="button" class="stamp" data-go></button><button type="button" class="box-b" data-auto>连着做完</button>'), btn = $('[data-go]', acts), au = $('[data-auto]', acts), sn = seg('右边分几次', [2, 3, 4, 5].map(v => [v, v + ' 次']), st.n, v => { st.n = +v; reset(); }), sv = range({ name: '四氯化碳一共', min: 10, max: 90, step: 5, value: st.v, fmt: v => v + ' mL' }, v => { st.v = v; reset(); }), si = seg('碘溶在', [['0', '纯水'], ['1', 'KI 溶液']], +st.ki, v => { st.ki = v === '1'; reset(); }), out = h('div', 'say'); box.append(acts, sn, sv, si, out);
      const reset = () => { if (k || ph !== 'idle') App.toast('换了条件，两只漏斗都从头装'); fresh(); save(); auto = false; label(); draw(); tell(); };
      const label = () => { const b = ph === 'add' || ph === 'shake' || ph === 'drain'; btn.disabled = au.disabled = b; au.hidden = k >= st.n; btn.textContent = k >= st.n ? '倒掉，重新装' : { idle: `加第 ${k + 1} 份四氯化碳`, add: '正在加', added: '塞好，摇', shake: '摇着', split: '放掉下层', drain: '放着' }[ph]; };
      function go(dt) {
        u += dt * (auto ? 1.7 : 1); const who = k ? [F[1]] : F, vOf = f => f === F[0] ? st.v : st.v / st.n;
        if (ph === 'add') { who.forEach(f => { f.v = vOf(f) * sm(u / .7); }); if (u > .7) next('added'); } else if (ph === 'shake') { who.forEach(f => { const t = f.w0 * part(f.v); f.w = f.w0 + (t - f.w0) * sm(u / 1.2); f.o = f.w0 - f.w; }); if (u > 1.5) { who.forEach(f => { f.w = f.w0 * part(f.v); f.o = f.w0 - f.w; }); next('split'); } } else if (ph === 'drain') { who.forEach(f => { const s = 1 - sm(u / .9), v = vOf(f); f.v = v * s; f.out = f.out0 + v * (1 - s); f.col = f.c0 + f.o0 * (1 - s); f.o = f.o0 * s; }); if (u > .95) { who.forEach(f => { f.v = 0; f.o = 0; }); k++; next('idle'); if (k >= st.n) finish(); } }
        draw(); if (['idle', 'added', 'split'].includes(ph)) { if (auto && k < st.n) { press(); return; } auto = false; label(); go.on = false; return false; }
      }
      const next = p => { ph = p; u = 0; label(); tell(); }, wake = () => { if (!go.on) { go.on = true; run(go); } };
      function press() { if (k >= st.n) { fresh(); label(); draw(); tell(); return; } const who = k ? [F[1]] : F; if (ph === 'idle') next('add'); else if (ph === 'added') { who.forEach(f => { f.w0 = f.w; }); next('shake'); } else if (ph === 'split') { who.forEach(f => { f.o0 = f.o; f.out0 = f.out; f.c0 = f.col; }); next('drain'); } else return; wake(); }
      btn.onclick = press; au.onclick = () => { auto = true; press(); };
      function finish() { st.log.unshift({ v: st.v, n: st.n, ki: st.ki, a: F[0].w, b: F[1].w }); st.log.length = Math.min(6, st.log.length); save(); tell(); api.hit(); }
      const tell = later(() => {
        const times = r => r >= 100 ? String(+r.toPrecision(3)) : r.toPrecision(2), d = D(), v = st.v / st.n, x = part(st.v), y = part(v), ds = d >= 10 ? d.toFixed(0) : d.toFixed(2); let s = '';
        if (k >= st.n) s = `<p>一次用完，水里剩 ${mg(F[0].w)}，是原来的 ${pc(x)}；分 ${st.n} 次，剩 ${mg(F[1].w)}，是原来的 ${pc(y ** st.n)}。${F[0].w / F[1].w < 1.1 ? `两种做法差不多。D 只有 ${ds}，这点四氯化碳每次带走的都很少。` : `一次用完剩下的是分次的 ${times(F[0].w / F[1].w)} 倍。`}</p>`; else if (ph === 'split') s = `<p>静置后分两层，四氯化碳比水重，在下面。碘在两相里的浓度比是 D = ${ds}。</p>`; else if (!k && ph === 'idle') s = `<p>每只漏斗里有 100 mL 水，溶着 20.0 mg 碘。碘在四氯化碳和水之间的分配系数约为 85${st.ki ? `；KI 是 0.10 mol/L，大部分碘成了 I₃⁻ 留在水里，D 降到 ${ds}` : ''}。</p>`; else s = `<p>右边做完 ${k} 次，水里还剩 ${pc(F[1].w / M0)}。</p>`;
        s += st.log.length ? `<table class="tab"><tr><th>CCl₄</th><th>水里有</th><th>一次剩</th><th>分次剩</th></tr>${st.log.map(r => `<tr><td>${r.v} mL</td><td>${r.ki ? 'KI' : '纯水'}</td><td>${mg(r.a)}</td><td>${r.n} 次，${mg(r.b)}</td></tr>`).join('')}</table>` : ''; math(out, s + `<p>$\\dfrac{m_n}{m_0}=\\left(\\dfrac{V_\\text{水}}{DV_\\text{有}+V_\\text{水}}\\right)^n=\\left(\\dfrac{100}{${ds}\\times${+v.toFixed(1)}+100}\\right)^{${st.n}}$</p>`);
      }), pc = x => x > .995 ? '100%' : x >= .001 ? (x * 100).toPrecision(2) + '%' : App.sci(x * 100, 2) + '%';
      label(); draw(); tell();
      return { draw, start() { go.on = false; if (['add', 'shake', 'drain'].includes(ph)) wake(); } };
    }
  };

  /* ==================== 首页：一排搁板 ==================== */
  // 搁板上的小样，(x, y) 是底边中点，大约 92 宽、108 高
  const MINI = {
    cell(g, x, y) { for (const [d, c, s] of [[-1, { rgb: [238, 246, 250], a: .1 }, 1], [1, { rgb: [120, 200, 240], a: .8 }, 4]]) { const q = x + d * 25; Glass.beaker(g, q - 21, y - 48, 42, 48, dk({ liquid: Object.assign({ level: .7 }, c), marks: false, noDash: true, seed: s })); ln(g, path().M(q + d * 4, y - 12).L(q + d * 4, y - 66).C(q + d * 4, y - 84, q, y - 86, x + d * 13, y - 86), 1.5, 5); ln(g, path().M(q + d * 4, y - 12).L(q + d * 4, y - 58), 5, 6); } ln(g, path().E(x, y - 86, 13, 13, 0, TAU), 1.9, 7); ln(g, path().M(x - 3, y - 80).L(x + 6, y - 94), 1.7, 8); ln(g, path().M(x - 12, y - 20).L(x - 12, y - 50).C(x - 12, y - 58, x + 12, y - 58, x + 12, y - 50).L(x + 12, y - 20), 3, 9); },
    syringe(g, x, y) { const a = Glass.tones({ rgb: [186, 104, 28], a: .95 }, dk()); g.fillStyle = css(a.base, a.alpha); g.fillRect(x - 13, y - 44, 26, 34); g.fillStyle = css(Ink.C.ink); g.fillRect(x - 13, y - 52, 26, 8); for (const d of [-1, 1]) ln(g, path().M(x + d * 14, y - 76).L(x + d * 14, y - 10).C(x + d * 14, y - 6, x + d * 3, y - 8, x + d * 3, y - 1), d < 0 ? 1.5 : 2, 5 + d); ln(g, path().M(x - 21, y - 76).L(x - 14, y - 76), 2, 3); ln(g, path().M(x + 14, y - 76).L(x + 21, y - 76), 2, 4); for (const d of [-4, 4]) ln(g, path().M(x + d, y - 52).L(x + d, y - 104), 1.3, 7 + d); ln(g, path().M(x - 15, y - 105).L(x + 15, y - 105), 4, 9); for (let i = 0; i < 6; i++) ln(g, path().M(x + (i % 2 ? 7 : 4), y - 16 - i * 9).L(x + 13, y - 16 - i * 9), .9, i, { tip: [0, 0] }); },
    clock(g, x, y) { Glass.beaker(g, x - 46, y - 58, 52, 58, dk({ liquid: { rgb: [24, 30, 96], a: 1, level: .66 }, marks: false, noDash: true, seed: 2 })); const q = x + 27, z = y - 62; ln(g, path().E(q, z, 22, 22, 0, TAU), 2, 3); ln(g, path().M(q, z - 22).L(q, z - 29), 3, 4); ln(g, path().M(q - 5, z - 30).L(q + 5, z - 30), 3.4, 5); ln(g, path().M(q, z).L(q + 9, z - 11), 1.8, 6); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ln(g, path().M(q + 19 * Math.cos(a), z + 19 * Math.sin(a)).L(q + 15 * Math.cos(a), z + 15 * Math.sin(a)), 1, i, { tip: [0, 0] }); } },
    spectro(g, x, y) { [.1, .28, .5, .78, 1].forEach((a, i) => tube(g, x - 50 + i * 21, y - 76, 15, 70, dk({ liquid: { rgb: [232, 78, 24], a: i ? a * .85 : .05, level: .68 }, noDash: true, seed: i + 1 }))); g.fillStyle = css(Ink.C.ink); ln(g, path().M(x - 56, y - 44).L(x + 56, y - 44), 2.6, 4); ln(g, path().M(x - 56, y - 3).L(x + 56, y - 3), 3.6, 5); for (const d of [-54, 54]) ln(g, path().M(x + d, y - 46).L(x + d, y - 2), 2.2, 9 + d); },
    funnel(g, x, y) { const t = y - 104, half = (v) => v < 8 ? 5 : v < 30 ? lerp(5, 24, sm((v - 8) / 22)) : v < 46 ? 24 : lerp(24, 2.4, (v - 46) / 36), p = [], q = []; for (let v = 0; v <= 82; v += 2) { p.push([x + half(v), t + v]); q.push([x - half(v), t + v]); } const lay = (a, b, c) => { const n = Glass.tones(c, dk()); g.fillStyle = css(n.base, n.alpha); area(g, p.slice(a / 2, b / 2 + 1), q.slice(a / 2, b / 2 + 1).reverse()); g.fill(); }; lay(28, 50, { rgb: [214, 150, 40], a: .6 }); lay(50, 82, { rgb: [150, 30, 130], a: .95 }); g.fillStyle = css(Ink.C.ink); ln(g, p, 2, 4); ln(g, q, 1.5, 5); ln(g, path().M(x - half(28), t + 28).L(x + half(28), t + 28), 1, 6); ln(g, path().M(x - 6, t - 2).L(x + 6, t - 2), 4, 7); ln(g, path().M(x - 8, y - 20).L(x + 14, y - 20), 3.4, 8); ln(g, path().M(x, y - 18).L(x, y - 3), 2.6, 9); }
  };
  const ORDER = ['cell', 'syringe', 'clock', 'spectro', 'funnel'], NW = G.w || [], byW = Object.create(null); NW.forEach((w, i) => { byW[w[0]] = i; });

  App.screen('rigs', {
    mount(root) {
      this.root = root; this.api = null; this.at = null; let ft = 0; const again = () => { clearTimeout(ft); ft = setTimeout(() => { if (App.cur() === 'rigs') this.ink(); }, 60); }; addEventListener('fonts', again);
      if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', again);          // 不常用的字在另一个字体文件里，到了再画一遍
      addEventListener('resize', () => { const w = innerWidth; if (w === this.w) return; this.w = w; clearTimeout(this.rz); this.rz = setTimeout(() => { if (App.cur() === 'rigs') this.ink(); }, 120); });
      addEventListener('set', e => { if (this.at !== 'cell' || !/^(phi|c592)$/.test((e.detail || {}).k)) return; this.stop(); this.at = null; if (App.cur() === 'rigs') this.enter('cell', {}); });          // φ/E 或 0.0592/0.059 换了，算式得重写
    },
    leave() { this.stop(); const t = $('.toast.on'); if (t && t.textContent.startsWith('有结论了')) t.classList.remove('on'); },
    stop() { halt(); if (this.api && this.api.stop) this.api.stop(); if (sv) flush(); },
    ink() { GEN++; if (this.at === '') this.shelf(); else if (this.api) this.api.draw(); if (this.box) Ink.icons(this.box); },
    enter(arg, o) {
      GEN++; this.stop(); const w = /^w-(.+)$/.exec(arg); if (arg && !w && !RIG[arg]) { App.toast('装置间里没有这一台'); arg = ''; } if (w && byW[w[1]] == null) { App.toast('没有这张互动图，看看目录'); arg = ''; }
      if (this.at === arg && this.api && RIG[arg]) { this.api.draw(); this.api.start && this.api.start(); return; } if (this.at === arg && w) return;
      this.at = arg; this.api = null; this.root.textContent = ''; if (!arg) this.index(); else if (w && byW[w[1]] != null) this.widget(byW[w[1]]); else this.rig(arg);
    },

    /* ---------- 目录页 ---------- */
    index() {
      const r = this.root; r.append(App.bar({ sub: 'lab', at: 'rig', title: '装置间' })); const b = h('div', 'pad'), last = ST.last && RIG[ST.last] ? ST.last : null; r.append(b);
      b.append(h('div', 'racks', `<canvas aria-hidden="true"></canvas>${ORDER.map(k => { const s = ST[k] || {}; return `<a href="#rig-${k}" data-k="${k}"><b>${RIG[k].mini || RIG[k].name}</b><span>${s.hit ? '做出来了' : s.g != null ? (s.g < 0 ? '没做完' : '猜了，还没做') : RIG[k].short}</span></a>`; }).join('')}`));
      if (last && !(ST[last] || {}).hit) b.append(h('p', 'go', `<a class="box-b" href="#rig-${last}">接着做${RIG[last].name}</a>`));
      const chap = {}; NW.forEach(w => { const c = App.chapOf(w[1]); (chap[c] = chap[c] || []).push(w); }); const wide = innerWidth >= 900;
      b.append(h('h2', 'wh', `书里的互动图，${NW.length} 张`), h('p', 'dim', '每张都能单独打开，也都在书里原来的位置上。标着“练手”的会随机出题，当场对答案。'));
      const ds = h('div', 'dirs', App.CH.filter(c => chap[c.n]).map(c => `<details data-c="${c.n}"${wide || ST.ch === c.n ? ' open' : ''}><summary><b>第 ${c.n} 章 ${esc(c.name)}</b><span>${chap[c.n].length} 张</span></summary><ul>${chap[c.n].map(w => `<li><a href="#rig-w-${w[0]}"><i>${esc((G.sec[w[1]] || {}).num || '')}</i><span>${esc(w[2])}</span></a></li>`).join('')}</ul></details>`).join('')); b.append(ds);
      if (!wide) ds.addEventListener('toggle', e => { const d = e.target; if (d.open) { ST.ch = +d.dataset.c; $$('details', ds).forEach(x => { if (x !== d) x.open = false; }); save(); } }, true); App.tex(ds); this.box = b; this.shelf();
    },
    shelf() {
      const d = $('.racks', this.root), cv = d && $('canvas', d); if (!cv) return; const W = d.clientWidth || 328, one = W >= 620, rows = one ? [ORDER] : [ORDER.slice(0, 3), ORDER.slice(3)], z = one ? 1.4 : 1, RH = 178 + 120 * (z - 1), H = rows.length * RH, g = Ink.fit(cv, W, H); d.style.height = H + 'px';
      rows.forEach((row, i) => { const cw = W / row.length, y = i * RH + 120 * z; g.fillStyle = css(Ink.C.ink); row.forEach((k, j) => { const x = cw * (j + .5); g.fillStyle = css(Ink.C.ink); g.save(); g.translate(x, y); g.scale(z, z); MINI[k](g, 0, 0); g.restore(); const a = $(`[data-k="${k}"]`, d); a.style.cssText = `left:${cw * j}px;top:${i * RH}px;width:${cw}px;height:${RH}px`; }); Ink.shelf(g, 0, W, y + 1, i + 1); });
    },

    /* ---------- 单看一张互动图 ---------- */
    widget(i) {
      const [id, sec, title] = NW[i], s = G.sec[sec] || {}, r = this.root; r.append(App.bar({ back: 1, title: '互动图' })); const b = h('div', 'pad one'); r.append(b); this.box = b;
      const w = h('div', 'widget'); w.dataset.w = id; w.dataset.title = title; b.append(w); const foot = h('div', 'after', `<p class="row"><a class="box-b" data-sec href="#${sec}">回到书里 ${esc(s.short || s.title || '')}</a></p><p class="hop">${i ? `<a class="txt" href="#rig-w-${NW[i - 1][0]}">上一张</a>` : '<span></span>'}<a class="txt" href="#rig">目录</a>${i < NW.length - 1 ? `<a class="txt" href="#rig-w-${NW[i + 1][0]}">下一张</a>` : '<span></span>'}</p>`); b.append(foot);
      // 图注在正文里；顺便找到它前面最近的一站，回书时落在那里
      App.sec(sec).then(C => { const t = document.createElement('template'); t.innerHTML = C.html; const el = [...t.content.querySelectorAll('.widget[data-w]')].find(x => x.dataset.w === id); if (el) { if (el.dataset.caption) w.dataset.caption = el.dataset.caption; let near = null; for (const x of t.content.querySelectorAll('[id]')) { if (x.compareDocumentPosition(el) & 4) { if (G.nodes[x.id]) near = x.id; } else break; } if (near) $('[data-sec]', foot).href = '#' + near; } }, () => { }).then(() => { if (w.isConnected) Plot.mount(w, sec); });
    },

    /* ---------- 一台装置 ---------- */
    async rig(id) {
      const D = RIG[id], st = slot(id), r = this.root, me = id; ST.last = id; save(); r.append(App.bar({ back: 1, title: D.name })); const b = h('div', 'pad bench'), l = h('div', 'lft'), rt = h('div', 'rgt'), ask = h('section', 'ask'), box = h('div', 'ctl'), ans = h('section', 'ans'); l.append(h('p', 'wait', '正在搭装置……')); rt.append(ask, box, ans); b.append(l, rt); r.append(b); this.box = b; box._st = l; box.hidden = true;
      const N = ORDER.length, i = ORDER.indexOf(id), foot = h('p', 'hop', `<a class="txt" href="#rig-${ORDER[(i + N - 1) % N]}">${RIG[ORDER[(i + N - 1) % N]].name}</a><a class="txt" href="#rig">装置间</a><a class="txt" href="#rig-${ORDER[(i + 1) % N]}">${RIG[ORDER[(i + 1) % N]].name}</a>`); r.append(foot);
      if (st.g != null && !(st.g >= -1 && st.g < D.opts.length)) st.g = null;
      const face = () => {
        const g = st.g, un = g == null; box.hidden = un; b.classList.toggle('stick', id === 'cell' && !un); ans.hidden = !st.hit || un;
        if (un) { ask.className = 'ask'; ask.innerHTML = `<h2>先猜</h2><p>${D.ask}</p><div class="opts">${D.opts.map((o, k) => `<button type="button" class="box-b" data-g="${k}">${o}</button>`).join('')}</div><button type="button" class="txt" data-g="-1">先不猜，直接动手</button>`; }
        else { ask.className = 'ask thin'; ask.innerHTML = `<p>${g < 0 ? '' : `你猜：${D.opts[g]}。`}${st.hit ? '' : D.todo}</p>${st.hit ? '<button type="button" class="txt" data-see>看结论</button>' : ''}`; }
        if (st.hit && !un) { const ok = g === D.right; ans.innerHTML = `<div class="hr"></div><h2 class="${g < 0 ? '' : ok ? 'green' : 'red'}">${g < 0 ? '结论' : `<canvas data-icon="${ok ? 'check' : 'cross'}"></canvas>${ok ? '猜对了' : '和猜的不一样'}`}</h2><p class="qq">${D.ask}</p><p><b>${D.opts[D.right]}。</b></p><div class="prose"><p>${D.why}</p></div><p class="chs">${App.chips(D.at.filter(x => G.nodes[x]))}</p><button type="button" class="txt" data-re>重新猜一遍</button>`; Ink.icons(ans); App.tex(ans); }
      };
      const see = () => ans.scrollIntoView({ behavior: Ink.still ? 'auto' : 'smooth', block: 'start' });
      ask.onclick = e => { const t = e.target.closest('[data-g]'); if (t) { st.g = +t.dataset.g; save(); face(); if (this.api) this.api.draw(); } if (e.target.closest('[data-see]')) see(); }; ans.onclick = e => { if (e.target.closest('[data-re]')) { st.g = null; st.hit = 0; save(); face(); scrollTo(0, 0); } }; face();
      const build = async () => {
        try { await D.need(); } catch (e) { if (this.at !== me) return; l.innerHTML = '<p class="wait">化学数据没有取下来，可能是网断了。</p><p class="wait"><button class="stamp" type="button">再试一次</button></p>'; $('button', l).onclick = () => { l.innerHTML = '<p class="wait">正在搭装置……</p>'; build(); }; return; }
        if (this.at !== me || !l.isConnected) return; l.textContent = ''; box.textContent = '';
        try { this.api = D.make(box, st, { save, hit() { if (st.hit) return; st.hit = 1; save(); face(); if (st.g != null) App.toast('有结论了', '看解释', see); } }); Ink.icons(b); if (App.cur() === 'rigs' && this.api.start) this.api.start(); }
        catch (e) { console.error(e); l.innerHTML = '<p class="wait">这台装置没搭起来，存下来的设置可能坏了。</p><p class="wait"><button class="stamp" type="button">清掉设置，重新搭</button></p>'; $('button', l).onclick = () => { delete ST[id]; flush(); this.at = null; this.enter(id, {}); }; }
      }; build();
    }
  });
})();
