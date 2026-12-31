/* lab.js：实验台。手上一只大烧杯（或换上来的试管），旁边一排试管架。
   化学都在内核里，台面上的动作和“为什么”在 lab-m.js；这里管三件事：
   一、次序。每个动作排队交给后台线程算，算完记一步；撤销就是退回上一张台面。
   二、画面。点下去液滴马上落，落到液面时换到新样子；中途再倒，从眼前这一刻接着变。没有东西在动就不画。
   三、下半屏。随便倒、照书上的实验做、闯关，三种面板共用一张台面，各记各的进度。 */
(function () {
  'use strict';
  const { $, $$, esc, G: MAP, LS, clamp } = App, { pen, path, area, css, lerp, smooth, noise, rng, mix } = Glass, PI = Math.PI, TAU = PI * 2;
  let C, M, el, stage, cv, un, G, lit = {}, raf = 0, slow = 0, last = 0, clock = 0, cost = 0, on = false, EX = null;
  const f = s => App.f(s), stem = x => { const n = x && (C.byId[x] || {}); if (!n || !n.f) return ''; const zh = /_\{([\u4e00-\u9fff A-Z]+)\}$/.exec(n.f); return zh && /^H?_?2?In/.test(n.f) ? zh[1] : n.f; };

  /* ==================== 计算：后台线程，起不来就在这里算 ==================== */
  const Eng = { w: null, up: false, ready: null, n: 0, wait: new Map(),
    start() { if (Eng.w || Eng.dead) return; let go; Eng.ready = new Promise(ok => { go = Eng.go = ok; }); setTimeout(go, 2000); try { const w = Eng.w = new Worker('assets/lab-m.js?v=' + App.V); w.onmessage = e => { const { id, r } = e.data; if (!id) { Eng.up = true; go(); return; } const q = Eng.wait.get(id); if (q) { Eng.wait.delete(id); q.ok(r); } }; w.onerror = e => { e.preventDefault && e.preventDefault(); Eng.die(); }; w.onmessageerror = () => Eng.die(); } catch (e) { Eng.die(); } },
    die() { Eng.dead = true; Eng.up = false; Eng.go(); try { Eng.w && Eng.w.terminate(); } catch (e) { } Eng.w = null; const q = [...Eng.wait.values()]; Eng.wait.clear(); q.forEach(x => x.ok(Eng.here(x.S, x.op))); },
    here(S, op) { try { return M.run(C, S, op); } catch (e) { console.error(e); return { S, no: '这一步没有算出来，已经退回去了。换个量再试。' }; } },
    // 线程还没起来就等它一下（最多两秒），别把计算压到页面上
    async run(S, op) { if (!Eng.up && !Eng.dead) await Eng.ready; if (!Eng.up) return new Promise(ok => setTimeout(() => ok(Eng.here(S, op)), 0)); return new Promise(ok => { const id = ++Eng.n, t = setTimeout(() => { if (Eng.wait.has(id)) Eng.die(); }, 9000); Eng.wait.set(id, { S, op, ok: r => { clearTimeout(t); ok(r); } }); Eng.w.postMessage({ id, S, op }); }); }
  };

  /* ==================== 台面的进度 ====================
     一张台面 sess = {key, S 现在, base 开局, steps:[{o 动作, s 现象, e 方程式, b 样子, pre 做之前的台面, R 算出来的全部}]}
     hx-lab = {v, free:[步骤], x:{id, st:[步骤], g 猜了哪个}, m:{id, st:[步骤]}, ui:{cat, id, ph}}，步骤存 [o, s, e, b, x]，x 是做完实验单上的第几步 */
  let box, ui, sess = null, auto = 0, saveT = 0, turn = 0; const LIVE = Object.create(null), MAX = 200;
  const load = () => { box = LS.get('hx-lab', null); if (!box || box.v !== 2) box = { v: 2, free: [], x: null, m: null, ui: {} }; if (!Array.isArray(box.free)) box.free = []; for (const k of 'xm') if (box[k] && !Array.isArray(box[k].st)) box[k] = null; ui = box.ui = Object.assign({ cat: '', id: '', ph: 1 }, box.ui); }; load();
  addEventListener('restore', () => { clearTimeout(saveT); clearTimeout(auto); saveT = 0; for (const k in LIVE) delete LIVE[k]; sess = null; pick = null; load(); if (el) $('.panel', el).dataset.k = ''; });   // 恢复了备份：内存里的旧台面作废
  const pack = s => s.steps.filter(t => !t.start).map(t => t.x ? [t.o, t.s, t.e, t.b, t.x] : [t.o, t.s, t.e, t.b]);
  function save(s) {
    if (s) { if (LIVE[s.key] !== s) return; if (s.key === 'free') box.free = pack(s); else box[s.key[0]] = { id: s.id, st: pack(s), g: s.guess, w: s.tell, skip: s.skip }; if (s === sess) keepLook(); }
    clearTimeout(saveT); saveT = setTimeout(flush, 250);
  }
  const flush = () => { clearTimeout(saveT); saveT = 0; LS.set('hx-lab', box); };
  const byte = a => a.map(x => Math.round(clamp(+x || 0, 0, 255))), unit = x => +clamp(+x || 0).toFixed(3);
  function keepLook() { const t = vis(sess.S); ui.lk = sess.key; LS.set('hx-lab-look', { rgb: byte(t.rgb), a: unit(t.a), level: unit(t.lv), ppt: t.p.amount > .01 ? { rgb: byte(t.p.rgb), amount: unit(t.p.amount) } : null, cn: String(t.cn || '').slice(0, 8) }); }   // 首页的烧杯照这个画
  const ofBox = key => key === 'free' ? box.free : box[key[0]] && box[key[0]].id === key.slice(2) ? box[key[0]].st : null;

  // 打开一张台面：在内存里就接着用；存着步骤就按步骤重放（现象沿用当时记下的，只把状态算回来）
  function openSess(key, start) {
    if (LIVE[key]) return LIVE[key]; const S0 = M.fresh(C), s = LIVE[key] = { key, id: key.slice(2), S: S0, base: S0, steps: [], chain: Promise.resolve(), busy: 0, guess: null, skip: 0 }; if (key[0] === 'x' && ofBox(key)) { s.guess = box.x.g == null ? null : box.x.g; s.skip = box.x.skip || 0; s.tell = box.x.w || ''; }
    const old = (ofBox(key) || []).slice(0, MAX), all = (start || []).map(o => [o, null, null, null, 0, 1]).concat(old); if (!all.length) return s; s.back = true;
    s.chain = (async () => { let n = 0;
      for (const [o, say, e, b, x, st] of all) { const op = o.slice(); if (op[0] === '+') { op[3] = op[3] || null; op[4] = 1; } const pre = s.S, r = await Eng.run(pre, op); if (LIVE[key] !== s) return; if (r.no) { if (!st) { if (s === sess && on) App.toast(`第 ${n + 1} 步用到的试剂换过了，只摆回到它前面。`); break; } continue; } n++; if (n % 8 === 0 && s === sess && on) $('.seen h2', el).textContent = `正在摆回上次的样子，第 ${n} 步，共 ${all.length} 步……`; s.S = r.S; M.keep(r.S.main.v, r.R.look); s.steps.push({ o, s: say == null ? r.R.text : say, e: e || r.R.eqs.slice(0, 4).map(q => M.eqStr(C, q)), b: b || M.brief(C, r.S, r.R, o), pre, R: say == null ? r.R : null, x, start: st }); }
      s.back = false; if (s === sess && on) { settleView(); panel(); judge(); wake(); }
    })().catch(e => { console.error(e); s.back = false; }); return s;
  }

  /* 做一个动作。batch 是正在往下落的那几滴：落到液面才换样子 */
  function act(op, batch, x) {
    const s = sess; clearTimeout(auto); hush(); if (s.steps.length + s.busy >= MAX) { if (batch) batch.off(); App.toast(`已经做了 ${MAX} 步，记录写满了。倒掉重来吧。`); return Promise.resolve(null); } s.busy++;
    return s.chain = s.chain.then(async () => {
      const pre = s.S, r = await Eng.run(pre, op); s.busy--; if (r.no) { if (s === sess && on) App.toast(r.no); if (batch && s === sess) batch.off(); return null; }
      M.keep(r.S.main.v, r.R.look); const o = op.slice(0, op[0] === '+' ? 4 : op[0] === 'T' ? 3 : 2); while (o.length > 1 && o[o.length - 1] == null) o.pop(); const R = r.R, quiet = op[0] === 'wait' && !op[1] && !R.seen.length, t = { o, s: quiet ? '' : R.text, e: R.eqs.slice(0, 4).map(q => M.eqStr(C, q)), b: M.brief(C, r.S, R, op), pre, R }; if (x) t.x = x;
      s.S = r.S; s.steps.push(t); save(s); if (s !== sess || !on) return t; if (batch) batch.got(t); else head(t); buttons(); judge(); wake(); return t;
    }).catch(e => { console.error(e); s.busy = Math.max(0, s.busy - 1); if (batch) batch.off(); return null; });
  }
  // 慢反应：内核说几秒以后才发生的，就等几秒，自己接着变
  function wake() { clearTimeout(auto); const t = sess.steps[sess.steps.length - 1]; if (!t || sess.busy || sess.back || t.o[0] === 'wait' || sess.key[0] === 'x' && exp(sess.id) && atX(sess) < exp(sess.id).s.length) return;   // 实验单没做完就不自己往下等：等也是单子上的一步，常常正好是要猜的那一步
    const p = M.due(sess.S.main.v).filter(x => x <= 12); if (p.length) auto = setTimeout(() => { if (on && !sess.busy) act(['wait']); }, 900 + 1000 * clamp(Math.min(...p), 1.4, 5)); }
  function undo() {
    const s = sess; if (!canUndo()) return; clearTimeout(auto); hush(); s.chain = s.chain.then(() => { let t; do { t = s.steps.pop(); if (!t) break; s.S = t.pre; } while (t.o[0] === 'wait' && !t.o[1]); s.skip = 0; const q = s.key[0] === 'x' && exp(s.id); if (q && q.g && atX(s) <= q.g.at) s.guess = null; s.tell = ''; save(s); if (s === sess && on) { V.drops = []; head(null, true); buttons(); panel(); judge(); } });
  }
  const canUndo = () => sess && sess.steps.some(t => !t.start);
  function dump() {
    const s = sess; if (!canUndo()) return; clearTimeout(auto); hush(); s.chain = s.chain.then(() => {
      const was = s.steps, first = was.find(t => !t.start), S = s.S, g = s.guess, keep = was.filter(t => t.start); if (!first) return; s.steps = keep; s.S = first.pre; s.guess = null; s.tell = ''; s.skip = 0; s.won = 0; save(s); V.drops = []; V.vt = 1.2; head(null, true); buttons(); panel();
      App.toast(s.key === 'free' ? '倒掉了，烧杯洗干净了' : '从头开始', '拿回来', () => { if (LIVE[s.key] !== s) return; s.chain = s.chain.then(() => { s.steps = was; s.S = S; s.guess = g; save(s); if (s === sess && on) { head(null, true); buttons(); panel(); judge(); } }); });
    });
  }

  /* ==================== 样子 ==================== */
  const SOLID = { Zn0: 'lump', Fe0: 'nail', Cu0: 'strip', Al0: 'strip', Mg0: 'strip', CaCO3: 'lump', MnO2: 'grit', BiO3: 'grit' };
  const thrown = s => new Set(s.steps.filter(t => t.o[0] === '+' && SOLID[t.o[1]]).map(t => t.o[1]));   // 整块扔进去的
  const levelOf = (v, k) => { const q = M.ml(v); return q <= 0 ? 0 : k === 'tube' ? clamp(.035 + q / 12.5, 0, .97) : .82 * (1 - Math.exp(-q / 21)) + Math.min(.05, q * .06); };
  const thick = n => n * 1000 < 2e-4 ? 0 : .05 + .43 * smooth(Math.log10(n * 1e3 / 2e-4) / 3.8);
  // 内核给的 rgb 是透过液层看到的颜色，a 是吸收多少。画的时候无色就留白，有色至少上到看得出来
  const vivid = c => { const M = Math.max(...c), k = M - Math.min(...c); return k < 3 || k > 48 ? c : c.map(x => M - (M - x) * 48 / k); };   // 很淡的颜色画上去跟白的一样，拉开一点，淡黄绿看得出黄绿
  const tint = L => L.cn === '无色' || !(L.a > .02) ? { rgb: [232, 240, 243], a: 0 } : { rgb: vivid(L.rgb), a: clamp(.5 + .5 * L.a) };
  function solidsOf(L, lumps, k) {
    const S = L.solids || [], loose = S.filter(s => !lumps.has(s.id)), big = S.filter(s => lumps.has(s.id)); let W = 0, n = 0; const rgb = [0, 0, 0]; for (const s of loose) { const dark = 1 - (s.rgb[0] + s.rgb[1] + s.rgb[2]) / 765, w = Math.pow(s.n, .8) * (1 + 2.4 * dark); W += w; n += s.n; for (let i = 0; i < 3; i++) rgb[i] += w * s.rgb[i]; }
    const top = loose[0], coat = big.length ? loose.find(s => (C.comp[s.id] || {}).phase && s.id !== 'S0') : null;
    return { p: { rgb: W ? rgb.map(x => Math.round(x / W)) : [240, 242, 243], amount: thick(coat ? n * .4 : n) * (k === 'tube' ? .8 : 1), flake: !!(top && /片状|针状/.test(top.look)), fast: !!(top && /晶/.test(top.look) || top && (C.comp[top.id] || {}).phase) }, names: loose.slice(0, 2).map(s => ({ id: s.id, cn: s.cn, look: s.look })), big: big.map(s => ({ id: s.id, n: s.n, rgb: coat ? mix(s.rgb, coat.rgb, .72) : s.rgb, cn: s.cn })) };
  }
  // 一件容器该画成什么样
  function visOf(v, k, L, lumps, pH) {
    const q = solidsOf(L, lumps, k), t = tint(L), org = v.org > 0 ? Object.assign({ f: v.org / (v.org + v.V), cn: L.org ? L.org.cn : '无色', by: L.org && L.org.by }, tint(L.org || { cn: '无色', a: 0 })) : null; let lv = levelOf(v, k); if (lv > 0 && q.p.amount > 0) { lv = Math.max(lv, .05); q.p.amount = Math.min(q.p.amount, lv * (k === 'tube' ? .72 : .88)); }
    return { rgb: t.rgb, a: t.a, lv, p: q.p, names: q.names, big: q.big, org, cn: L.cn, by: L.by, ph: pH, temp: v.temp, k };
  }
  const vis = (S, lumps) => visOf(S.main.v, S.main.k, M.lookOf(C, S.main.v), lumps || thrown(sess), M.pHof(S.main.v));

  const V = { rgb: [232, 240, 243], a: 0, lv: 0, ph: 7, temp: 25, tilt: 0, vt: 0, wave: 0, org: null, p: { rgb: [240, 242, 243], amount: 0, settle: 1, spread: 1, t: 0 }, big: [], drops: [], rings: [], bits: [], plumes: [], bubs: [], fizz: 0, haze: null, steam: 0, sq: 0, held: null, fade: null };
  let goal = null, tl = null, named = '', laid = {};
  const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

  /* 往新样子走。t 是刚做完的一步；没有 t（撤销、倒掉）就直接走到现在的台面 */
  const sigOf = S => S.main.k + S.side.length + '|' + (S.main.v.temp >= 60 ? S.main.v.temp : '');   // 杯还是管、旁边几支、热不热：变了才重新摆放
  function head(t, quick) {
    const S = sess.S, sig = sigOf(S), lumps = thrown(sess), g = vis(S, lumps), R = t && t.R; goal = g; if (t && sess.key[0] === 'x') panel(); else if (t && t.x) recStep(); if (sig !== G.sig || t && /^(spin|take|back|toss|use)$/.test(t.o[0])) { snap(); G.sig = sig; layout(); build(); } side();
    if (Ink.still.matches || !on) { settleView(); return; }
    const fr = []; if (R && R.steps && R.steps.length) { const n0 = V.lv; for (const s of R.steps) { const q = solidsOf(s.look, lumps, S.main.k), c = tint(s.look), o = g.org && s.look.org ? Object.assign({}, g.org, tint(s.look.org), { cn: s.look.org.cn }) : g.org; const l = lerp(n0, g.lv, s.f); q.p.amount = Math.min(q.p.amount, Math.max(l, .05) * .88); fr.push({ rgb: c.rgb, a: c.a, lv: l, p: q.p, org: o, ph: s.pH }); } fr.pop(); } fr.push(g);
    const spin = t && /^(spin|use|take)$/.test(t.o[0]);
    tl = { t: 0, T: quick || spin ? .7 : fr.length > 1 ? (t.o[2] >= 1 ? 2.4 : 2) : 1.6, fr, from: { rgb: V.rgb, a: V.a, lv: V.lv, ph: V.ph, temp: V.temp, org: V.org, p: Object.assign({}, V.p) } }; V.big = g.big; if (spin) { V.p.settle = 1; tl.from.p = Object.assign({}, g.p); V.p.rgb = g.p.rgb; }
    if (R) { let gas = 0; for (const i in R.gas) { gas += R.gas[i]; const q = C.byId[i]; if (q.rgb && R.gas[i] > 2e-6) V.haze = { rgb: q.rgb, a: clamp(.25 + R.gas[i] * 900, 0, .75), t: 0 }; } if (gas > 2e-6) V.fizz = Math.max(V.fizz, 1.6 + 1.2 * clamp(Math.log10(gas / 2e-6) / 2.5, 0, 1.6)); if (t.o[0] === 'T' && t.o[1] >= 60) V.steam = 5; }
    show(); buttons(); run();
  }
  // 不走过程，直接摆成现在的样子
  function settleView() {
    const g = goal = vis(sess.S); G.sig = sigOf(sess.S); tl = null; Object.assign(V, { rgb: g.rgb, a: g.a, lv: g.lv, ph: g.ph == null ? 7 : g.ph, temp: g.temp, org: g.org, big: g.big, drops: [], rings: [], bits: [], plumes: [], bubs: [], fizz: 0, haze: null, steam: 0, sq: 0, held: null, fade: null, wave: 0, tilt: 0, vt: 0 }); V.p = Object.assign({ settle: 1, spread: 1, t: 0 }, g.p, { settle: 1, spread: 1, t: 0 }); named = '';
    if (stage && stage.clientWidth) { layout(); build(); side(); } requestAnimationFrame(perch); show(); names(); buttons(); draw();
  }

  /* ---------- 摆放。宽窄、有没有旁边的试管、手上是杯还是管，位置都从这里定 ---------- */
  const TW = 46, short = () => innerHeight <= 700 && innerWidth < 1000;
  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight, S = sess.S, n = S.side.length, wide = W > 480, low = H < 300, slab = H - (low ? 76 : 86), base = slab + (low ? 23 : 26), room = Math.max(64, base - clamp(H * .28, 46, 98)), tube = S.main.k === 'tube', rackX = W - n * TW - (wide ? 26 : 6); let g;
    if (tube) { const w = Math.min(wide ? 128 : 104, room * .34), h = room, cx = wide ? W * .36 : W * .415, x = cx - w / 2, y = base - 8 - h; g = { x, y, w, h, tip: [cx - w * .16, y - 3], e0: [cx + w * .3, y - w * .34], e1: [cx + w * .2, y + h * .82], er: w * .066, right: x + w }; }
    else { const w = Math.min(W * (n ? wide ? .5 : .585 : wide ? .56 : .69), room / 1.05, 430), h = w * 1.05, x = wide ? (W - w) * (n ? .3 : .38) : Math.max(10, 146 - w * .575), y = base - h; g = { x, y, w, h, tip: [x + w * .575, y - 4], t0: [x + w * .235, y - w * .17], t1: [x + w * .315, base - h * .2], e0: [x + w * .87, y - w * .2], e1: [x + w * .77, base - h * .21], er: w * .036, right: x + w }; }
    G = Object.assign(g, { sig: G ? G.sig : '', W, H, slab, base, tube, n, wide, col: g.right + (wide ? 30 : 12), dl: Math.min(g.y - 6, tube ? 96 : g.w * .5), rack: S.side.map((t, i) => ({ x: rackX + i * TW, y: base - 8 - (t.k === 'tube' ? Math.min(118, room * .46) : 48), w: TW, h: t.k === 'tube' ? Math.min(118, room * .46) : 48, k: t.k })), floor: slab - 3 });
    G.wmax = W - G.col - 4; if (n) { const free = rackX - G.col - 6; if (free < 72) G.floor = Math.min(G.floor, Math.min(...G.rack.map(r => r.y)) - 26); else G.wmax = free; } laid = {}; stage.classList.toggle('low-t', H < 300 || G.floor - G.e0[1] < 130);
    const put = (s, l, t) => { const e = $(s, stage); e.style.left = l + 'px'; e.style.top = t + 'px'; };
    put('.ph', G.col, G.e0[1] - (tube ? 30 : 26)); if (tube) put('.temp', Math.max(8, G.x - 74), G.y + G.h * .5); else put('.temp', wide ? G.t0[0] - 92 : 12, G.t0[1] - 4); put('.sol', G.col, 0); put('.ppt', G.col, 0); put('.org', G.col, 0); named = '';
  }
  let fine = 2; const DPR = () => Math.min(fine, Ink.dark ? 1.6 : 2, window.devicePixelRatio || 1);   // fine：画得慢的手机把画布调粗一档
  function sheet(c, W, H) { const d = DPR(), w = Math.round(W * d), h = Math.round(H * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); return g; }
  // 图层是从公用画布上裁下来的，最边上一列会带进上一次的残迹，裁掉一像素
  const trim = (g, x, y, w, h, fn) => { g.save(); g.beginPath(); g.rect(x + 1.2, y + 1.2, w - 2.4, h - 2.4); g.clip(); const r = fn(); g.restore(); return r; };
  const probe = (g, kind, a, b, o) => { const r = o.r * 3; return trim(g, Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.abs(a[0] - b[0]) + r * 2, Math.abs(a[1] - b[1]) + r * 2, () => Glass.probe(g, kind, ...a, ...b, o)); };
  const beaker = (g, x, y, w, h, o) => trim(g, x - 10, y - 8, w + 20, h + 16, () => Glass.beaker(g, x, y, w, h, o)), gtube = (g, x, y, w, h, o) => trim(g, x - 6, y - 6, w + 12, h + 12, () => Glass.tube(g, x, y, w, h, o));
  const splitInk = (g, W, H, slab, draw) => { const dark = Ink.dark, X = Ink.C; if (dark) return draw({ dark }); for (const [a, b, pal] of [[0, slab, undefined], [slab, H, { ink: X.on, paper: X.slab }]]) { g.save(); g.beginPath(); g.rect(0, a, W, b - a); g.clip(); draw({ dark, pal }); g.restore(); } };

  /* 不动的东西各画一张存着：台面、插着的温度计和电极、玻璃的线（三张轮着用，动的时候线会轻轻跳） */
  function build() {
    const { W, H, slab } = G, dark = Ink.dark, X = Ink.C; for (const c of [cv, un]) { c.style.width = W + 'px'; c.style.height = H + 'px'; } lit = { key: 0 };
    const mk = fn => { const c = document.createElement('canvas'); fn(sheet(c, W, H)); return c; }, hot = sess.S.main.v.temp >= 60, ph = ui.ph;
    const far = $('.far', el), FW = wideBench() ? far.parentNode.clientWidth : W; far.hidden = FW <= W; if (FW > W) { const t = slab - 6; far.style.cssText = `left:${W}px;top:${t}px;width:${FW - W}px;height:${H - t}px`; const g = sheet(far, FW - W, H - t); g.translate(-W, -t); Ink.bench(g, FW, H, slab, 0); el.style.setProperty('--slab', H - slab + 'px'); }   // 宽屏：右栏底下接着画同一张台面
    lit.back = mk(g => {
      Ink.bench(g, FW, H, slab, 0); if (hot) { const cx = G.x + G.w * .52, r = G.tube ? G.w * .62 : G.w * .47, y = G.base + 1; g.fillStyle = css([222, 74, 30]); for (const [k, o] of [[1, 1], [.72, .7]]) { g.globalAlpha = o; pen(g, path().E(cx, y, r * k, r * k * .055, PI * .04, PI * .96), { w: 3.2 * k, seed: 5, tip: [8, 8], chalk: dark }); } g.globalAlpha = 1; }
      if (G.tube) Ink.line(g, W, H, g => { const y = G.y + G.h * .17; g.fillStyle = css(X.ink); Ink.pen(g, path().M(-6, y + 2).L(G.x - 1, y + 1), { w: 5, tip: [0, 1], seed: 4 }); });
    });
    lit.rods = mk(g => {
      if (!G.tube) probe(g, 'temp', G.t0, G.t1, { dark, r: G.w * .019, value: .42 + .38 * clamp((sess.S.main.v.temp - 25) / 55), line: 2 });
      if (ph) { probe(g, 'ph', G.e0, G.e1, { dark, r: G.er, line: G.tube ? 1.7 : 2.2 }); Glass.layer(g, { x: 0, y: 0, w: W, h: H }, dark && 'line', g => { g.fillStyle = css(X.ink); const [x, y] = G.e0, tx = G.col - 5, ty = G.e0[1] - (G.tube ? 17 : 13); pen(g, path().M(x, y).C(x + 1, y - 22, x + 10, y - 34, (x + tx) / 2, y - 25).C(tx - 10, y - 18, tx - 12, ty, tx, ty), { chalk: dark, w: 2.4, tip: [0, 0], seed: 6 }); }); }
    });
    const glass = b => mk(g => { Glass.boil = b; splitInk(g, W, H, slab, o => G.tube ? gtube(g, G.x, G.y, G.w, G.h, Object.assign({ parts: 'line', seed: 11, line: 2.2 }, o)) : beaker(g, G.x, G.y, G.w, G.h, Object.assign({ parts: 'line', marks: 4, seed: 11 }, o))); Glass.boil = 0; if (G.tube) { const x = G.x + G.w / 2, y = G.y + G.h * .17, r = G.w * .43; trim(g, x - r * 3, y - r * 2, r * 6, r * 4, () => Glass.claw(g, x, y, r, { dark })); } });
    lit.glass = [glass(0)]; lit.more = glass;
  }
  // 旁边的试管：不动，只在换了东西时重画
  function side() {
    const S = sess.S, rack = $('.rack', stage); const c = lit.side || (lit.side = document.createElement('canvas')), g = sheet(c, G.W, G.H), dark = Ink.dark, lumps = thrown(sess); lit.has = S.side.length > 0; lit.under = 0; rack.innerHTML = ''; if (!lit.has) return;
    const runs = []; G.rack.forEach((r, i) => { if (r.k !== 'tube') return; const p = runs[runs.length - 1]; if (p && p.i === i - 1) { p.i = i; p.x1 = r.x + TW; } else runs.push({ i, x0: r.x, x1: r.x + TW, y: r.y + r.h, k: Math.min(74, r.h * .64) }); });
    for (const { x0, x1, y, k } of runs) splitInk(g, G.W, G.H, G.slab, o => Glass.layer(g, { x: 0, y: 0, w: G.W, h: G.H }, dark && 'line', g => { g.fillStyle = css(o.pal ? o.pal.ink : Ink.C.ink); for (const [q, w] of [[y - k, 1.5], [y - k + 6, 1.1], [y + 1, 2.6]]) pen(g, path().M(x0 + 1, q).L(x1 - 3, q), { w, tip: [0, 0], seed: q | 0, chalk: dark }); for (const x of [x0 + 2, x1 - 4]) pen(g, path().M(x, y - k - 1).L(x, y + 2), { w: 2, tip: [0, 0], seed: x | 0, chalk: dark }); }));
    G.rack.forEach((r, i) => {
      const t = S.side[i], q = visOf(t.v, t.k, M.lookOf(C, t.v), lumps, null), w = t.k === 'tube' ? 30 : 42, x = r.x + (TW - w) / 2 - .5, o = { dark, seed: 20 + i * 3, liquid: { rgb: q.rgb, a: q.a, level: q.lv }, ppt: Object.assign({ settle: 1, spread: 1, t: 0, shape: q.p.flake ? 'flake' : '' }, q.p), noDash: true, layers: layersOf(q) }; if (!dark && t.k === 'tube') { g.save(); g.fillStyle = css(Ink.C.paper); g.beginPath(); g.roundRect ? g.roundRect(x + 1.5, r.y + 6, w - 3, r.h - 7, w / 2) : g.rect(x + 1.5, r.y + 6, w - 3, r.h - 16); g.fill(); g.restore(); }
      (t.k === 'tube' ? tubeInk : beaker)(g, x, r.y, w, r.h, Object.assign({}, o, { parts: 'liquid' })); splitInk(g, G.W, G.H, dark ? G.H : t.k === 'tube' ? G.H : G.slab, p => (t.k === 'tube' ? gtube : beaker)(g, x, r.y, w, r.h, Object.assign({}, o, p, { parts: 'line', marks: false, line: 1.5 })));
      const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.style.cssText = `left:${r.x}px;top:${r.y - 24}px;width:${TW}px;height:${r.h + 30}px`; b.innerHTML = `<span>${esc(t.tag || (t.k === 'tube' ? '试管' : '烧杯'))}</span>`; b.setAttribute('aria-label', `旁边的${t.k === 'tube' ? '试管' : '烧杯'}，${t.tag || ''}，${q.cn}`); rack.append(b);
    });
  }
  // 圆底的试管，颜色和沉淀自己画：公用的画法要用底部的半宽，圆底收到零就算不出来。交给它的只剩一份无色的液体，画液面的线
  function tubeInk(g, x, y, w, h, o) {
    if (o.parts !== 'liquid') return gtube(g, x, y, w, h, o); const dark = !!o.dark, L = o.layers || [o.liquid], S = L.reduce((s, l) => s + (l.h || 1), 0), more = o.inside, lw = o.line || 1.1 + w * .018, off = dark ? 0 : lw * .34;
    return gtube(g, x, y, w, h, Object.assign({}, o, { noDash: true, ppt: null, liquid: { rgb: o.liquid.rgb, a: 0, level: o.liquid.level }, layers: o.layers && L.map(l => ({ rgb: l.rgb, a: 0, h: l.h })), inside: (g, q) => {
      let y1 = q.y1; const full = q.y1 - q.y0, cx = q.V.cx;
      L.forEach((l, i) => {
        const y0 = y1 - full * (l.h || 1) / S, T = Glass.tones(l, { dark }), last = i === L.length - 1, r = q.half(y0), e = last ? 12 : r * .17;
        if (!T.clear) {
          g.save(); g.beginPath(); g.rect(cx - w, y0 - e, w * 2, y1 - y0 + e + r * .17 + 1); g.clip(); g.translate(off, off * .6); g.globalAlpha = T.alpha; g.fillStyle = css(T.base); g.fillRect(cx - w, y0 - e, w * 2, h);
          if (!dark) { g.fillStyle = css(T.shade); g.beginPath(); g.moveTo(cx + r * .5, y0); g.lineTo(cx + r * .5, Math.max(y0, y1 - r * .7)); g.quadraticCurveTo(cx + r * .4, y1 - r * .12, cx - r * .5, y1); g.lineTo(cx + w, y1 + r); g.lineTo(cx + w, y0); g.fill(); }
          g.globalAlpha = dark ? .5 : 1; g.fillStyle = css(T.top); const p = path(), W = last && o.wave, d = last ? (o.tilt || 0) * r : 0; for (let k = 0; k <= 28; k++) { const t = k / 28 * TAU, c = Math.cos(t); p.p.push([cx + r * c, y0 + d * c + r * .17 * Math.sin(t) + (W ? W.a * Math.sin(c * 3.1 + Math.sin(t) * .8 + W.p) : 0)]); } area(g, p); g.fill(); g.restore();
        }
        y1 = y0;
      });
      if (o.ppt && o.ppt.amount > .003) silt(g, q, o.ppt, w, lw); if (more) more(g, Object.assign({}, q, { T: Glass.tones(L[L.length - 1], { dark }) }));
    } }));
  }
  function silt(g, q, p, w, lw) {
    const { dark, V } = q, T = Glass.tones({ rgb: p.rgb, a: 1 }, { dark }), k = rng(17), cx = V.cx, st = clamp(p.settle), H = q.y1 - q.y0, R = q.half(lerp(q.y0, q.y1, .4)), hs = p.amount * (V.by - V.top) * .62 * smooth(st * 1.3), u = clamp(R * .11, 1.1, 5), flake = p.shape === 'flake', rim = css(dark ? mix(T.base, Ink.C.ink, .85) : T.line), t = p.t || 0;
    const n = Math.round(34 * Math.sqrt(p.amount) * (1 - st) * clamp(w / 60, .3, 1) + (st < 1 ? 1 : 0)), dots = []; for (let i = 0; i < n; i++) { const a = k() * 2 - 1, v = .5 + k() * .8, y = q.y0 + H * clamp(.08 + k() * .5 + st * v * .8, .08, .96), s = u * (.6 + k()); if (y < q.y1 - hs) for (let j = 0; j < (flake ? 1 : 3); j++) dots.push([cx + a * Math.max(0, q.half(y) - s * 2) + Math.sin(t * 1.2 + i) * u * .5 + (j - 1) * s * .9 * (flake ? 0 : 1), y + (j % 2) * s * .7, s * (.7 + k() * .5)]); }
    const circ = (a, e, c) => { g.fillStyle = c; g.beginPath(); for (const d of a) { g.moveTo(d[0] + d[2] + e, d[1]); g.arc(d[0], d[1], d[2] + e, 0, TAU); } g.fill(); }, e = lw * (dark ? .5 : .32); if (dots.length) { circ(dots, e, rim); circ(dots, 0, css(T.base)); }
    if (hs < .8) return; const y = q.y1 - hs, r = q.half(y), ry = r * .15, m = Math.max(6, Math.round(r * 2.2 / u)), row = []; for (let i = 0; i <= m; i++) { const a = PI - i / m * PI; row.push([cx + r * Math.cos(a), y + ry * Math.sin(a) + noise(i * .6, 14) * u * .6, u * (.7 + .5 * k())]); } const back = row.map((d, i) => [d[0], y - ry * .8 * Math.sin(PI - i / m * PI), d[2]]);
    const poly = (rows, c) => { g.fillStyle = c; area(g, rows.map(d => [d[0], d[1]]), [[cx + w, y], [cx + w, q.y1 + 9], [cx - w, q.y1 + 9], [cx - w, y]]); g.fill(); }; circ(back, e, rim); circ(back, 0, css(mix(T.base, dark ? Ink.C.ink : Ink.C.paper, .3))); area(g, back.map(d => [d[0], d[1]]), row.map(d => [d[0], d[1]]).reverse()); g.fill(); circ(row, e, rim); circ(row, 0, css(T.base)); poly(row, css(T.base));
    if (!dark) { const sh = row.filter(d => d[0] > cx + r * .36); g.fillStyle = css(T.shade); area(g, sh.map(d => [d[0], d[1] + u * .7]), [[cx + w, y + u], [cx + w, q.y1 + 9], [cx - r * .4, q.y1 + 2]], path().M(cx - r * .4, q.y1).C(cx + r * .2, q.y1 - r * .06, cx + r * .36, q.y1 - r * .3, cx + r * .36, Math.min(y + u, q.y1 - r * .4))); g.fill(); }
    g.fillStyle = css(T.line); for (let i = 0; i < m * 1.3; i++) { const yy = lerp(y + ry + u, q.y1 - 1, k()), h2 = q.half(yy) * .86; g.beginPath(); g.arc(cx + (k() < .7 ? 1 : -1) * Math.pow(k(), .6) * h2, yy, (.3 + k() * .3) * lw * .6, 0, TAU); g.fill(); }
  }
  const layersOf = q => q.org ? [{ rgb: q.org.rgb, a: q.org.a, h: Math.max(.02, q.org.f) }].concat(q.org.f < .999 ? [{ rgb: q.rgb, a: q.a, h: 1 - q.org.f }] : []) : undefined;

  /* ---------- 引线上的名字 ---------- */
  const tag = (e, html) => { e.innerHTML = html; e.style.transform = ''; const w = e.scrollWidth || 1; if (w > G.wmax) e.style.transform = `scaleX(${Math.max(.62, G.wmax / w).toFixed(3)})`; e.h = e.offsetHeight; };
  function names() {
    const g = goal; if (!g || !G) return; const k = JSON.stringify([g.cn, g.by, g.names, g.org && g.org.cn, g.lv > 0]); if (k === named) return; named = k; const sol = $('.sol', stage), pp = $('.ppt', stage), og = $('.org', stage);
    tag(sol, g.lv > 0 && !(g.org && g.org.f > .999) ? (g.by && g.cn !== '无色' ? `<span class="fx">${f(stem(g.by))}</span><small>${esc(g.cn)}</small>` : '<small>无色溶液</small>') : ''); tag(pp, g.names.concat(g.big.length && !g.names.length ? [{ id: g.big[0].id, cn: g.big[0].cn, look: '' }] : []).map(s => `<span class="li"><span class="fx">${f(stem(s.id))}</span><small>${esc(s.cn)}${/^(絮状|胶状|凝乳状)$/.test(s.look) ? s.look : ''}</small></span>`).join('')); tag(og, g.org ? `<span class="fx">${f('CCl_4')}</span><small>${esc(g.org.cn)}</small>` : '');
  }
  function show() {
    const s = sess, all = s.steps.filter(t => t.s), t = all[all.length - 1], h = $('.seen h2', el), q = $('.eq', el), w = $('.why', el), hot = s.S.main.v.temp >= 60; if (s.back) { h.textContent = '正在摆回上次的样子……'; q.innerHTML = ''; w.hidden = true; h.className = ''; return; }
    h.className = ''; if (!t || t.start) { const free = s.key === 'free'; h.textContent = t ? `杯里备好了：${s.steps.filter(t => t.start).map(t => M.opName(C, t.o).replace(/^加/, '').replace(/ mL/, '\u00a0mL')).join('、')}。` : free && ui.rec ? (s.note || '') + '照这几瓶的顺序一样一样倒。' : free ? '空烧杯。点一瓶试剂，再点倒多少。' : s.key[0] === 'x' ? '空烧杯。照下面写的一步一步倒。' : '空烧杯。先从下面挑一瓶倒进去。'; q.innerHTML = free && ui.rec ? (s.was ? '<button type="button" class="txt" data-was>换回自己原来那杯</button>' : '') : free ? '<button type="button" class="txt" data-open="x">照书上的实验做</button><button type="button" class="txt" data-open="m">闯一关</button>' : ''; w.hidden = true; } else { h.textContent = t.s; h.className = t.s.length > 40 ? 'xl' : t.s.length > 34 ? 'lg' : ''; const e = t.e || []; q.innerHTML = e.length ? eqHtml(e[0]) + (e.length > 1 ? `<span class="and">还有 ${e.length - 1} 条</span>` : '') : ''; if (M.due(s.S.main.v).some(x => x > 12)) q.innerHTML += '<span class="and">还没变完，点“等一会儿”</span>'; w.hidden = !/^(\+|T|air|wait|back)$/.test(t.o[0]) || !(s.S.main.v.V > 0); for (const c of ['lg', 'xl', 'xs']) if (h.scrollHeight - h.clientHeight > 2) h.className = c; } const box = h.parentNode; box.classList.remove('tall'); if (h.scrollHeight - h.clientHeight > 2 || box.scrollHeight - box.clientHeight > 2) box.classList.add('tall');   // 方程式占了两行，话就再小一号，别截断
    if (wideBench()) diary(); $('.temp b', stage).textContent = Math.round(hot ? s.S.main.v.temp : 25); const T = $('[data-do="heat"] span', el); T.textContent = s.S.main.v.temp >= 80 ? '放凉' : '加热'; $('[data-do="air"] span', el).textContent = M.due(s.S.main.v).length ? '等一会儿' : '放着';
  }
  // 宽屏右边有空地，记录直接摊开
  const wideBench = () => window.innerWidth >= 1000;
  function diary() {
    const d = $('.diary', el), L = rows(), x = sess.key[0] === 'x' && exp(sess.id), k = x ? atX(sess) : 0, todo = x ? x.s.slice(k) : []; d.innerHTML = (L.length ? `<h3>做过的</h3><ol class="log">${L.map(r => `<li><b>${esc(r.h)}</b><p>${esc(r.s)}</p></li>`).join('')}</ol>` : '') + (todo.length ? `<h3>${k ? '还要做的' : '要做的'}</h3><ol class="log todo" start="${k + 1}">${todo.map(q => `<li>${esc(sayX(q).replace(/^，/, ''))}</li>`).join('')}</ol>` : '');
    const last = $$('.log:not(.todo) li', d).pop(); d.scrollTop = last && todo.length ? Math.max(0, last.offsetTop - d.offsetTop - 30) : L.length ? d.scrollHeight : 0;
  }
  const eqHtml = e => e.split(' = ').map(x => x.split(' + ').map(y => `<span class="nw">${f(y)}</span>`).join(' + ')).join(' = ');
  function buttons() { const u = canUndo(), S = sess.S, wet = M.ml(S.main.v) > 0, has = goal && (goal.names.length || goal.big.length); $('.undo', el).disabled = !u; $('.dump', el).disabled = !u; for (const [k, ok] of [['heat', wet], ['air', wet], ['spin', wet && has], ['take', wet], ['nose', wet], ['log', sess.steps.length > 0]]) $(`[data-do="${k}"]`, el).toggleAttribute('data-off', !ok); $('[data-do="ph"]', el).setAttribute('aria-pressed', ui.ph ? 'true' : 'false'); $('.ph', stage).hidden = !ui.ph; }

  /* ==================== 画 ==================== */
  function plume(g, q, pl) {
    const { y0, y1, half, lw, dark } = q, t = pl.t / 1.9, H = y1 - y0, R0 = half((y0 + y1) / 2); if (t >= 1 || H < 8) return;
    const T = Glass.tones({ rgb: pl.rgb, a: Math.max(.3, pl.a) }, { dark }), e = 1 - (1 - t) ** 2.4, r = Math.min(R0, H * .9) * (.06 + .46 * Math.pow(t, .74)), cx = G.tip[0] + pl.dx, cy = y0 + H * (.05 + .58 * e);
    const fade = smooth((t - .6) / .4), edge = css(mix(dark ? mix(T.base, Ink.C.ink, .8) : T.line, T.base, clamp(fade * 1.6))); g.globalAlpha = 1 - fade;
    if (pl.floc) {
      const k = rng(pl.seed), dots = []; for (let i = 0; i < 22; i++) { const an = k() * TAU, d = Math.sqrt(k()) * r * 1.15, s = r * (.13 + k() * .26); dots.push([cx + Math.cos(an) * d + noise(i + clock * .8, 5) * r * .1, cy + Math.sin(an) * d * .62, s]); } for (let i = 0; i < 9; i++) { const u = k(); dots.push([cx + (k() * 2 - 1) * r * (.12 + .5 * u), lerp(y0 + 6, cy, u), r * (.06 + k() * .13)]); }
      const circles = d => { g.beginPath(); for (const [x, y, s] of dots) { g.moveTo(x + s + d, y); g.arc(x, y, s + d, 0, TAU); } g.fill(); }; g.fillStyle = edge; circles(lw * (dark ? .55 : .32)); g.fillStyle = css(T.base); circles(0);
    } else {
      const top = (y0 + 3 - cy) / r, neck = lerp(.2, .07, t), wig = s => p => { for (const q of p.p) { const u = (q[1] - cy) / r; q[0] += (noise(u * 1.3 + clock * .9, 3) * .1 * clamp(-u) + s * noise(u * 3 + t * 4, 8 + s) * .035) * r; q[1] += noise((q[0] - cx) / r * 2.4 + t * 5, 12) * .05 * r; } return p; };
      const hf = s => wig(s)(path(cx, cy, r, s).M(neck * 1.5, top).C(neck, top * .7, neck, -.9, .17, -.42).C(.24, -.14, .4, .02, .6, -.02).C(.44, -.24, .56, -.62, .88, -.6).C(1.24, -.56, 1.34, -.04, 1.12, .26).C(.92, .56, .42, .72, 0, .74)), A = hf(1), B = hf(-1);
      g.fillStyle = css(T.base); area(g, A, B.p.slice().reverse()); g.fill(); g.fillStyle = edge;
      for (const [s, p] of [[1, A], [-1, B]]) { pen(g, p, { w: lw * (dark ? .9 : .62), press: [.4, .7, .9, .8, 1, 1.2, .8], tip: [6, 1], seed: 4, chalk: dark }); pen(g, path(cx, cy, r, s).M(.6, -.02).C(.74, .16, 1.02, .1, 1.04, -.14).C(1.06, -.4, .74, -.44, .72, -.2).C(.71, -.08, .86, -.06, .88, -.17), { w: lw * (dark ? .8 : .5), press: [1, .9, .6], tip: [1, r * .12], seed: 5, chalk: dark }); }
    }
    g.globalAlpha = 1;
  }
  // 浸在液体里的一截玻璃：里面不是溶液，颜色浅一档
  function glow(g, q) {
    const rod = ([x0, y0], [x1, y1], r) => { const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a) * r, ny = Math.cos(a) * r; area(g, [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 + Math.cos(a) * r * .5, y1 + Math.sin(a) * r * .5], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]]); g.fill(); };
    g.save(); g.beginPath(); g.rect(0, q.y0 + q.half(q.y0) * .068, G.W, G.H); g.clip(); g.fillStyle = css(q.dark ? Ink.C.paper : mix(q.T.top, Ink.C.paper, .35), .5); if (!G.tube) rod(G.t0, G.t1, G.w * .017); if (ui.ph) rod(G.e0, [G.e1[0], G.e1[1] - G.er * .6], G.er * .92); g.restore();
  }
  // 整块的固体：锌粒、铁钉、铜片，躺在杯底
  function lumps(g, v, list) {
    const dark = Ink.dark, r = v.wall[v.wall.length - 1][0], u = clamp(r * .1, 5, 13); let slot = 0;
    for (const s of list) {
      const q = C.reag(s.id) || {}, mass = s.n * (q.g || 60), kind = SOLID[s.id] || 'lump', k = clamp(Math.ceil(mass / .1 - .02), 1, 7), size = u * clamp(Math.cbrt(mass / (k * .1)), .25, 1.1), rr = rng(41 + s.id.length + s.id.charCodeAt(0)), T = dark ? Glass.tones({ rgb: s.rgb, a: 1 }, { dark }).base : s.rgb, ink = dark ? mix(T, Ink.C.ink, .8) : mix(T, Ink.C.ink, .72);
      if (kind === 'grit') { const n = Math.round(clamp(mass / .1, .3, 6) * 26); g.fillStyle = css(T); g.beginPath(); for (let i = 0; i < n; i++) { const a = (rr() + rr() + rr()) / 1.5 - 1, x = v.cx + a * r * .8, h = (1 - a * a) * u * clamp(mass * 2.2, .35, 1.5), y = v.by + v.bry * .5 - rr() * h, e = 1 + rr() * 1.7; g.moveTo(x + e, y); g.arc(x, y, e, 0, TAU); } g.fill(); continue; }
      for (let i = 0; i < k; i++, slot++) {
        const x = v.cx + r * .74 * (((slot * .618 + .27) % 1) * 2 - 1), y = v.by + v.bry * .35 - size * .5 - (slot > 5 ? size * .9 : 0), an = (rr() - .5) * .9, p = []; if (kind === 'nail') { const L = size * 2.6, c = Math.cos(an), n = Math.sin(an) * .5; g.fillStyle = css(ink); pen(g, [[x - L * c, y - L * n], [x + L * c, y + L * n]], { w: size * .62 + 1.6, tip: [0, 9], seed: i, chalk: dark }); g.fillStyle = css(T); pen(g, [[x - L * c, y - L * n], [x + L * c * .9, y + L * n * .9]], { w: size * .62, tip: [0, 9], seed: i }); g.fillStyle = css(ink); pen(g, [[x - L * c - n * size, y - L * n - size * .62], [x - L * c + n * size, y - L * n + size * .62]], { w: 2.6, tip: [0, 0], seed: 3, chalk: dark }); continue; }
        const m = kind === 'strip' ? 4 : 7, w = kind === 'strip' ? size * 1.9 : size, h = kind === 'strip' ? size * .5 : size * .8; for (let j = 0; j < m; j++) { const a = j / m * TAU + (kind === 'strip' ? PI / 4 : rr() * .5), d = kind === 'strip' ? 1.3 : .78 + rr() * .36, X = Math.cos(a) * w * d, Y = Math.sin(a) * h * d; p.push([x + X * Math.cos(an) - Y * Math.sin(an) * .6, y + X * Math.sin(an) * .5 + Y]); } p.push(p[0]);
        g.fillStyle = css(T); area(g, p); g.fill(); g.fillStyle = css(ink); pen(g, p, { w: 1.5, press: [1, 1.3, .8, 1], tip: [0, 0], seed: i + 2, wob: .1, chalk: dark });
      }
    }
  }
  const bead = (g, x, y, s, col, vy) => {
    const dark = Ink.dark, T = Glass.tones(col, { dark }), k = 1 + clamp(vy / 900) * .5, p = path().M(x, y - s * 1.75 * k).C(x + s * .32, y - s * .9, x + s, y - s * .35, x + s, y + s * .2).C(x + s, y + s * .8, x + s * .5, y + s * 1.12, x, y + s * 1.12).C(x - s * .5, y + s * 1.12, x - s, y + s * .8, x - s, y + s * .2).C(x - s, y - s * .35, x - s * .32, y - s * .9, x, y - s * 1.75 * k);
    g.fillStyle = css(T.clear ? Ink.C.paper : T.base); area(g, p); g.fill(); g.fillStyle = css(Ink.C.ink); pen(g, p, { w: 1.5, press: [.7, 1.2, 1.3, .8], tip: [1, 1], seed: 3, wob: .1, chalk: dark });
  };
  // 滴管也存成图：捏的程度分六档，换了颜色才重画
  const NONE = { rgb: [225, 236, 240], a: 0, level: .15 };
  function drip(g, sq, liq) {
    const k = Math.round(sq * 6), key = [k, liq.rgb, liq.a, liq.level, Ink.dark, G.tip, G.dl, DPR()].join(); lit.drop = lit.drop || new Map(); let c = lit.drop.get(key); const w = G.dl * .5, h = G.dl + 16, x = G.tip[0] - w / 2, y = G.tip[1] - G.dl - 8;
    if (!c) { if (lit.drop.size > 24) lit.drop.clear(); c = document.createElement('canvas'); const q = sheet(c, w, h); const u = G.dl / 170; trim(q, w / 2 - 22 * u, 2, 44 * u, G.dl + 12, () => Glass.dropper(q, w / 2, G.dl + 8, G.dl, { dark: Ink.dark, squeeze: k / 6, liquid: liq, line: 2 })); lit.drop.set(key, c); } g.drawImage(c, x, y, w, h);
  }
  function draw() {
    if (!G || !stage.clientWidth) return; const t0 = performance.now(), { W, H } = G, X = Ink.C, dark = Ink.dark, g = sheet(cv, W, H), d = cv.width / W, im = (c, [x, y, w, h]) => { x = Math.max(0, Math.floor(x * d)); y = Math.max(0, Math.floor(y * d)); w = Math.min(c.width - x, Math.ceil(w * d)); h = Math.min(c.height - y, Math.ceil(h * d)); if (w > 0 && h > 0) g.drawImage(c, x, y, w, h, x / d, y / d, w / d, h / d); }, busy = !!tl || V.drops.length > 0;
    if (!lit.under) { const u = sheet(un, W, H); u.drawImage(lit.back, 0, 0, W, H); if (lit.has) u.drawImage(lit.side, 0, 0, W, H); lit.under = 1; }   // 台面和旁边的试管不动，单独一张垫在下面
    const o = { dark, solo: true, parts: 'liquid', liquid: { rgb: V.rgb, a: V.a, level: V.lv }, layers: layersOf(V), tilt: V.tilt, wave: V.wave > .04 ? { a: V.wave, p: clock * 11 } : null, ppt: { rgb: V.p.rgb, amount: V.p.amount, settle: V.p.settle, spread: V.p.spread, shape: V.p.flake ? 'flake' : '', t: clock }, seed: 11, inside: (g2, q) => { V.plumes.forEach(p => plume(g2, q, p)); glow(g2, q); if (V.bubs.length) bubbles(g2, q); } };
    const B = (G.tube ? tubeInk : beaker)(g, G.x, G.y, G.w, G.h, o), v = B.V, y0 = V.lv > .004 ? v.by - (v.by - v.top) * V.lv : v.by, r = v.wall[0][0]; G.y0 = y0; G.v = v;
    if (V.haze) haze(g, v, y0); im(lit.rods, [Math.min(G.e0[0], G.t0 ? G.t0[0] : 1e4) - G.w * .12, 0, W, G.base]); if (V.big.length) lumps(g, v, V.big);
    const over = fn => fn(g), chalk = dark ? Glass.dust(g, X.ink) : css(X.ink), chalk2 = dark ? Glass.dust(g, X.ink2) : css(X.ink2);   // 夜里会动的线直接用带颗粒的颜色画，不另开图层
    if (V.rings.length) over(g => { for (const q of V.rings) { const u = q.t / 1.1; if (u < 0 || u > 1) continue; const rr = r * (.05 + .85 * u); g.globalAlpha = 1 - u; g.fillStyle = chalk; pen(g, path().E(lerp(G.tip[0], v.cx, u), y0, rr, rr * .17, -PI * .92, PI * 1.02), { w: 1.7 * (1 - u * .6), press: [.6, 1, .7, 1, .6], cut: [[.22, .3], [.62, .68]], seed: q.s, chalk: dark }); } g.globalAlpha = 1; });
    let b = busy ? Math.floor(clock * 7) % 3 : 0; if (b && !lit.glass[b]) { if (lit.more && cost < 12) { lit.glass[b] = lit.more(b); } else b = 0; } im(lit.glass[b] || lit.glass[0], G.tube ? [G.x - G.w, G.y - 10, G.w * 3, G.h + 24] : [G.x - 12, G.y - 10, G.w + 24, G.h + 20]);
    const [tx, ty] = G.tip; if (!V.held) drip(g, 0, NONE); else if (!V.held.solid) drip(g, V.sq, V.held);
    const mk = s => $(s, stage), sol = mk('.sol'), pp = mk('.ppt'), og = mk('.org'), edge = v.cx + r, orgY = V.org ? lerp(v.by, y0, V.org.f) : v.by, wetY = V.org ? orgY : v.by, hs = V.p.amount * (v.by - v.top) * .62;
    // 引线：名字从下往上让位，谁也不压谁
    const want = [], showS = V.lv > .004 && sol.innerHTML, showP = (V.p.amount > .02 || V.big.length) && pp.innerHTML && goal && (goal.names.length || goal.big.length), showO = V.org && og.innerHTML; const set = V.p.amount > .02 ? smooth(V.p.settle * 1.2) : 1, py = V.p.amount > .02 ? lerp(lerp(y0, v.by, .5), v.by - hs * .42, set) : v.by - 3, sy = y0 + Math.min(34, Math.max(4, (wetY - y0) * .4)), oy = (orgY + v.by) / 2;
    if (showS) want.push([sol, sy, 's']); if (showO) want.push([og, oy, 'o']); if (showP) want.push([pp, py, 'p']); let lim = G.floor; const at = want.map(q => q[1] - 12); for (let i = want.length - 1; i >= 0; i--) { at[i] = Math.min(at[i], lim - want[i][0].h); lim = at[i] - 7; } const roof = ui.ph ? G.e0[1] + 6 : 48; for (let i = 0, y = roof; i < want.length; i++) { at[i] = Math.max(at[i], y); y = at[i] + want[i][0].h + 3; }
    pp.classList.toggle('on', !!showP); sol.classList.toggle('on', !!showS); og.classList.toggle('on', !!showO); want.forEach((q, i) => { const y = Math.round(at[i]); if (laid[q[2]] !== y) { laid[q[2]] = y; q[0].style.top = y + 'px'; } });
    over(g => {
      for (const d of V.drops) if (d.t > -.16) { const k = smooth((d.t + .16) / .16); if (d.solid) { const s = 5.4 * k, y = d.t < 0 ? ty - 6 : d.y; g.save(); g.translate(tx + d.dx, y); g.rotate(d.t * 7 + d.dx); const p = [[-s, -s * .4], [-s * .2, -s], [s * .9, -s * .5], [s, s * .5], [0, s], [-s * .9, s * .5]]; p.push(p[0]); g.fillStyle = css(dark ? Glass.tones({ rgb: d.col.rgb, a: 1 }, { dark }).base : d.col.rgb); area(g, p); g.fill(); g.fillStyle = chalk; pen(g, p, { w: 1.4, tip: [0, 0], seed: 3, chalk: dark }); g.restore(); } else bead(g, tx, d.t < 0 ? ty + 5 * k : d.y, 4.8 * d.size * (d.t < 0 ? k : 1), d.col, d.v); }
      for (const b of V.bits) bead(g, b.x, b.y, b.s, { rgb: V.rgb, a: V.a }, 0);
      const lead = (x0, y0, x1, y1) => { g.fillStyle = chalk; pen(g, path().M(x0, y0).L(x1, y1), { w: 1, tip: [0, 0], seed: 8, wob: .15, chalk: dark }); g.fillStyle = css(X.paper); g.beginPath(); g.arc(x1, y1, 3.3, 0, TAU); g.fill(); g.fillStyle = chalk; g.beginPath(); g.arc(x1, y1, 2.1, 0, TAU); g.fill(); };
      want.forEach((q, i) => lead(G.col - 4, at[i] + 11, edge - r * (q[2] === 'p' ? .2 : .13), q[1] + (q[2] === 's' ? 3 : 1)));
      if (!G.tube) { const t = mk('.temp'); lead(t.offsetLeft + t.offsetWidth + 3, t.offsetTop + 13, lerp(G.t0[0], G.t1[0], .1) - G.w * .019, lerp(G.t0[1], G.t1[1], .1)); }
      if (V.temp >= 45 && V.lv > .004) { const a = clamp((V.temp - 45) / 25); g.globalAlpha = a * .8; g.fillStyle = chalk2; for (let i = 0; i < 3; i++) { const x = v.cx + (i - 1) * r * .5 + noise(i, 6) * 8, p = path(), top = Math.max(G.y + 2, y0 - 60), bot = y0 - 9; for (let k = 0; k <= 12; k++) { const u = k / 12, y = lerp(bot, top, u); p.p.push([x + Math.sin(u * 5 + clock * 2.2 + i * 2) * (2 + 5 * u), y]); } pen(g, p, { w: 1.5, press: [.4, 1, .8, .3], tip: [9, 12], seed: 30 + i, chalk: dark }); } g.globalAlpha = 1; }
    });
    const ph = $('.ph b', stage), pt = goal && goal.ph != null && V.lv > .004 ? V.ph.toFixed(2).replace('-', '−') : '—'; if (ph.textContent !== pt) ph.textContent = pt; stage.classList.toggle('no-t', G.tube && V.temp < 45);
    if (V.fade) { g.globalAlpha = 1 - smooth(V.fade.t / .34); g.drawImage(V.fade.c, 0, 0, V.fade.w, V.fade.h); g.globalAlpha = 1; }
    cost = lerp(cost, performance.now() - t0, .2);
  }
  function bubbles(g, q) { const dark = q.dark, ink = css(dark ? Ink.C.ink : mix(q.T.line, Ink.C.ink, .5)), fill = css(mix(q.T.top, Ink.C.paper, .6)); g.lineWidth = 1.1; g.strokeStyle = ink; g.fillStyle = fill; g.beginPath(); for (const b of V.bubs) { g.moveTo(b.x + b.r, b.y); g.arc(b.x, b.y, b.r, 0, TAU); } g.fill(); g.stroke(); }
  function haze(g, v, y0) { const q = V.haze, a = q.a * smooth(q.t / .7) * (1 - smooth((q.t - 3.4) / 2.6)), r = v.wall[0][0], top = G.y - 26; if (a < .01) return; g.save(); g.fillStyle = css(q.rgb, a * .42); for (let i = 0; i < 9; i++) { const x = v.cx + noise(i * 1.7 + q.t * .3, 3) * r * .8, y = lerp(y0 - 6, top, i / 9 * smooth(q.t / 1.6)), s = r * (.34 + .16 * noise(i + q.t * .5, 5)); g.beginPath(); g.ellipse(clamp(x, v.cx - r + s, v.cx + r - s), Math.min(y, y0 - s * .3), s, s * .5, 0, 0, TAU); g.fill(); } g.restore(); }
  function snap() { if (!cv.width || Ink.still.matches) return; const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(un, 0, 0, c.width, c.height); g.drawImage(cv, 0, 0); V.fade = { c, t: 0, w: G.W, h: G.H }; }

  /* ---------- 时间：返回 2 还在大动、1 只剩沉淀在沉、0 停 ---------- */
  function step(dt) {
    clock += dt; const floor = G.y0 || G.base - 14, wet = V.lv > .004;
    V.sq += ((V.drops.some(d => !d.solid && d.t > -.2 && d.t < .06) ? 1 : 0) - V.sq) * Math.min(1, dt * 16);
    for (const d of V.drops) {
      d.t += dt; if (d.t < 0) continue; if (!d.v) d.y = G.tip[1] + 5; d.v += 1900 * dt; d.y += d.v * dt; if (d.y < (d.solid ? G.v.by - 4 : floor)) { if (d.solid && wet && d.y > floor) { d.v = Math.min(d.v, 170); if (!d.in) { d.in = 1; V.wave = Math.min(3, V.wave + 1.2); V.rings.push({ t: 0, s: 4 }); } } continue; }
      d.dead = true; if (!d.solid) { V.wave = Math.min(3.4, V.wave + (wet ? 1.5 * d.size : .3)); V.vt += (Math.random() - .5) * .3; if (V.rings.length < 9) V.rings.push({ t: 0, s: 4 }, { t: -.14, s: 7 }, { t: -.3, s: 9 }); if (V.bits.length < 12) for (let i = 0; i < 3; i++) V.bits.push({ x: G.tip[0] + (i - 1) * 5, y: floor - 3, vx: (i - 1) * 46 + (Math.random() - .5) * 20, vy: -120 - Math.random() * 60, s: 1.5 + Math.random() }); }
      if (d.b) d.b.land(d);
    }
    if (V.drops.some(d => d.dead)) V.drops = V.drops.filter(d => !d.dead); if (!V.drops.length && V.held && (V.held.t += dt) > .5) V.held = null;
    for (const q of V.rings) q.t += dt; V.rings = V.rings.filter(q => q.t < 1.1); for (const b of V.bits) { b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } V.bits = V.bits.filter(b => b.y < floor); for (const p of V.plumes) p.t += dt; V.plumes = V.plumes.filter(p => p.t < 1.9);
    V.wave *= Math.exp(-dt * 1.7); V.vt += (-V.tilt * 60 - V.vt * 2.6) * dt; V.tilt += V.vt * dt;
    if (V.fizz > 0) { V.fizz -= dt; if (G.v && wet && V.bubs.length < 46) for (let k = Math.min(4, Math.round(V.fizz * dt * 60)); k > 0; k--) { const r = G.v.wall[G.v.wall.length - 1][0] || G.w * .4, x = G.v.cx + (Math.random() * 2 - 1) * r * (G.tube ? .5 : .82); V.bubs.push({ x, y: G.v.by - 2 - Math.random() * 6, r: 1 + Math.random() * 2.4, v: 46 + Math.random() * 60, s: Math.random() * 9 }); } } for (const b of V.bubs) { b.y -= b.v * dt; b.x += Math.sin(clock * 7 + b.s) * 9 * dt; b.r += dt * .7; } if (V.bubs.length) V.bubs = V.bubs.filter(b => b.y > floor + b.r);
    if (V.haze && (V.haze.t += dt) > 6) V.haze = null; if (V.steam > 0) V.steam -= dt; if (V.fade && (V.fade.t += dt) > .34) V.fade = null;
    if (tl) {
      tl.t = Math.min(1, tl.t + dt / tl.T); const n = tl.fr.length, u = tl.t * n, i = Math.min(n - 1, Math.floor(u)), q = tl.t >= 1 ? 1 : smooth(u - i), a = i ? tl.fr[i - 1] : tl.from, b = tl.fr[i], pa = a.p, pb = b.p, grow = pb.amount > pa.amount + .004;
      const bare = (x, y) => x.a < .05 && y.a >= .05 ? y.rgb : y.a < .05 && x.a >= .05 ? x.rgb : null; V.rgb = bare(a, b) || mix(a.rgb, b.rgb, q); V.a = lerp(a.a, b.a, q); V.lv = lerp(tl.from.lv, goal.lv, smooth(tl.t * 1.25)); if (b.ph != null) V.ph = a.ph == null ? b.ph : lerp(a.ph, b.ph, q); V.temp = lerp(tl.from.temp, goal.temp, smooth(tl.t));
      V.org = b.org ? a.org ? Object.assign({}, b.org, { rgb: bare(a.org, b.org) || mix(a.org.rgb, b.org.rgb, q), a: lerp(a.org.a, b.org.a, q), f: lerp(a.org.f, b.org.f, q) }) : b.org : null;
      if (pa.amount < .02 && grow && V.p.amount < .03) { V.p.settle = 0; V.p.spread = tl.src ? 0 : .35; } V.p.rgb = pa.amount < .02 ? pb.rgb : pb.amount < .02 ? pa.rgb : mix(pa.rgb, pb.rgb, q); V.p.amount = lerp(pa.amount, pb.amount, q); V.p.flake = pb.amount > .02 ? pb.flake : pa.flake; V.p.fast = goal.p.fast; if (grow) V.p.settle = Math.min(V.p.settle, .5);
      if (tl.t > .3) names(); if (tl.t >= 1) { tl = null; names(); }
    }
    V.p.spread = Math.min(1, V.p.spread + dt / 2.1); const sinking = V.p.amount > .01 && V.p.settle < 1; if (V.p.spread > .45 && sinking) V.p.settle = Math.min(1, V.p.settle + dt / (V.p.fast ? 5 : 12));
    if (V.drops.length || V.rings.length || V.bits.length || V.plumes.length || V.bubs.length || V.fizz > 0 || tl || V.fade || V.haze || V.wave > .06 || Math.abs(V.tilt) > .002 || Math.abs(V.vt) > .006 || V.held || V.sq > .01) return 2; V.wave = V.tilt = V.vt = 0; return sinking || V.steam > 0 ? 1 : 0;
  }
  function frame(now) {
    raf = 0; if (!on || document.hidden || !G) { last = 0; return; } const dt = last ? Math.min(.1, (now - last) / 1000) : .016; last = now; const k = step(dt); draw();
    if (k === 2) raf = cost > 15 ? (slow = setTimeout(() => { slow = 0; raf = requestAnimationFrame(frame); }, 12), 0) : requestAnimationFrame(frame); else if (k === 1) slow = setTimeout(() => { slow = 0; raf = requestAnimationFrame(frame); }, 55); else { last = 0; if (cost > 24 && fine > 1.2) { fine = Math.max(1.2, fine * .75); cost = 10; build(); side(); draw(); } }
  }
  function run() { if (raf) return; if (slow) { clearTimeout(slow); slow = 0; } if (!last) last = 0; raf = requestAnimationFrame(frame); }
  const halt = () => { cancelAnimationFrame(raf); clearTimeout(slow); raf = slow = 0; last = 0; };

  /* ---------- 倒：先让液滴落下去，算好了、又落到了，再变 ---------- */
  const still = () => { App.toast('还在摆回上次的样子，等一两秒。'); };
  function pourIn(id, amt, o, x) {
    const r = C.reag(id); if (!r) { App.toast('架上现在没有这一瓶。'); return; } if (sess.back) return still(); if (!x && ui.rec && !recNow()) ui.rec = null; const S = sess.S, col = colorOf(r), n = r.pure ? clamp(Math.round(amt / .05), 2, 7) : amt < .1 ? 1 : amt < .8 ? clamp(Math.round(amt / .05), 2, 5) : amt < 3 ? 5 : 13, gap = r.pure ? .09 : n > 8 ? .055 : n > 1 ? .12 : 0;
    let mine = [], landed = false, got = null, dead = false; const go = () => { if (got && landed && !dead) { dead = true; head(got); if (tl) tl.src = 1; splash(r, got); } }, batch = { land() { landed = true; go(); }, got(t) { got = t; if (Ink.still.matches) return head(t); if (!V.drops.includes(mine[0])) landed = true; go(); }, off() { dead = true; V.drops = V.drops.filter(d => !mine.includes(d)); if (x && on) panel(); } };
    const busy = V.drops.length + sess.busy > 1; act(['+', id, amt, o || null].concat(busy || r.pure ? [1] : []), batch, x); if (dead || Ink.still.matches) return;
    V.held = Object.assign({ t: 0, level: 1, solid: r.pure }, col); mine = Array.from({ length: n }, (_, i) => ({ t: -.13 - i * gap, y: 0, v: 0, col, size: amt < .1 ? 1 : .84, solid: r.pure, dx: r.pure ? (Math.random() - .5) * 26 : 0, b: i ? null : batch })); V.drops.push(...mine); run();
  }
  // 落进去的那一团：出沉淀是絮，变颜色是涡环
  function splash(r, t) { if (r.pure || V.lv < .02 || V.plumes.length > 3) return; const R = t.R, a = solidsOf({ solids: R.before.solids }, new Set(), 'beaker').p.amount, fr = tl && tl.fr.find(q => q.p.amount > a + .01), g = goal; for (let i = 0; i < (t.o[2] >= 1 ? 2 : 1); i++) V.plumes.push(Object.assign({ t: -i * .3, seed: 3 + V.plumes.length * 5, dx: i * G.w * (G.tube ? .1 : -.16) }, fr ? { rgb: fr.p.rgb, a: 1, floc: true } : g.a > .05 ? { rgb: tl.fr[0].a > .05 ? tl.fr[0].rgb : g.rgb, a: g.a } : colorOf(r).a > .05 ? colorOf(r) : { rgb: [214, 226, 231], a: .5 })); }

  /* ==================== 试剂 ==================== */
  const AMBER = /^(AgNO3|KMnO4|I2|KI|HNO3c?|Cl2|Br2|H2O2|Hg2NO3)$/, colors = Object.create(null), nodes = Object.create(null), CATS = ['酸', '碱', '盐', '金属盐', '氧化还原', '配位与显色', '指示剂', '固体', '水'];
  function colorOf(r) { if (colors[r.id]) return colors[r.id]; if (r.pure) return colors[r.id] = { rgb: (C.byId[Object.keys(r.of)[0]] || {}).rgb && (C.byId[r.id] || C.byId[Object.keys(r.of)[0]]).rgb || [200, 200, 200], a: 1 }; if (r.org) return colors[r.id] = { rgb: [230, 240, 243], a: 0 }; try { const v = C.vessel(); C.add(v, r.id, 5); const s = C.settle(v, { redox: false }); s.org = 0; return colors[r.id] = tint(C.look(s)); } catch (e) { return colors[r.id] = { rgb: [230, 240, 243], a: 0 }; } }
  if (window.Chem) C = window.Chem;
  const label = r => /^浓/.test(r.nm) ? `<i>浓</i> ${f(r.f)}` : r.f.replace(/[_^{}\\]/g, '').length > 9 || /[\u4e00-\u9fff]/.test(r.f) ? esc(r.nm.replace(/(溶液|试液)$/, '')) : f(r.f);
  const stopper = r => r.pure ? 'wide' : r.drop ? 'drop' : r.cat === '碱' || r.id === 'Na2S' || r.id === 'Na2SiO3' ? 'rubber' : r.cat === '酸' ? 'hex' : r.cat === '配位与显色' ? 'ball' : 'disc';
  function node(r) { if (nodes[r.id]) return nodes[r.id]; const li = document.createElement('li'); li.innerHTML = `<button type="button" class="bot" data-id="${esc(r.id)}" aria-pressed="false" aria-label="${esc(r.nm)} ${esc(M.strength(r))}"><canvas></canvas><span class="lab"><b>${label(r)}</b></span></button>`; return nodes[r.id] = li; }
  let painting = 0, BW = 62, BH = 72;
  function paint(ids) {
    clearTimeout(painting); const small = short(); BW = small ? 57 : 62; BH = small ? 58 : 72; const key = (Ink.dark ? 'd' : 'l') + BW, q = ids.filter(i => nodes[i].k !== key); const go = () => {
      const t = performance.now(); while (q.length && performance.now() - t < 9) {
        const id = q.shift(), li = nodes[id], r = C.reag(id), b = $('.bot', li), c = $('canvas', b), L = $('.lab', b), st = stopper(r), h = BH + Glass.HEAD[st] / 100 * BW * .9, H = BH + 22, x = 3, y = H - h - 2, pad = 6, col = colorOf(r), dark = Ink.dark, sd = id.length * 5 + id.charCodeAt(0) % 7, o = { dark, stopper: st, amber: AMBER.test(id), label: true, labelH: small ? 24 : 27, labelAt: .12, seed: sd, liquid: r.pure ? null : { rgb: col.rgb, a: col.a, level: .7 } };
        c.style.cssText = `left:${x - pad}px;top:${y - pad}px`; const g = Ink.fit(c, BW + 2 * pad, h + 2 * pad); if (r.pure) { const Q = Glass.bottle(g, pad, pad, BW, h, Object.assign({}, o, { parts: 'liquid' })); jar(g, Q, r, col.rgb); g.save(); g.restore(); Glass.bottle(g, pad, pad, BW, h, Object.assign({}, o, { parts: 'line' })); } else Glass.bottle(g, pad, pad, BW, h, o);
        const lb = Glass.labelBox(x, y, BW, h, o); L.style.cssText = `left:${lb.x}px;top:${lb.y + lb.sag * .5}px;width:${lb.w}px;height:${lb.h}px`; const n = $('b', L), room = lb.w - 8; n.style.cssText = ''; if (n.offsetWidth > room) n.style.fontSize = '13px'; const ov = n.offsetWidth / room; if (ov > 1) n.style.transform = `scaleX(${Math.max(.6, 1 / ov).toFixed(3)})`; li.k = key;
      } if (q.length && on) painting = setTimeout(go, 0); }; go();
  }
  // 广口瓶里的固体
  function jar(g, Q, r, rgb) { const v = Q.V, R = v.wall[v.wall.length - 1][0], kind = SOLID[r.id] || 'grit', k = rng(9 + r.id.length), dark = Ink.dark, T = dark ? Glass.tones({ rgb, a: 1 }, { dark }).base : rgb, ink = css(dark ? mix(T, Ink.C.ink, .7) : mix(T, Ink.C.ink, .7)), top = lerp(v.by, v.top, .5); g.save(); if (kind === 'grit') { g.fillStyle = css(T); area(g, [[v.cx - R, top + 4], [v.cx - R * .4, top - 1], [v.cx + R * .3, top + 2], [v.cx + R, top + 5], [v.cx + R, v.by], [v.cx, v.by + v.bry], [v.cx - R, v.by]]); g.fill(); } else for (let i = 0; i < 26; i++) { const y = lerp(v.by + 1, top, i / 26), x = v.cx + (k() * 2 - 1) * (R - 5), a = k() * PI, s = kind === 'lump' ? 4.4 : 6, w = kind === 'lump' ? .85 : .3, p = []; for (let j = 0; j < 5; j++) { const u = j / 5 * TAU, X = Math.cos(u) * s * (.8 + k() * .3), Y = Math.sin(u) * s * w; p.push([x + X * Math.cos(a) - Y * Math.sin(a), y + X * Math.sin(a) * .6 + Y * Math.cos(a)]); } p.push(p[0]); g.fillStyle = css(T); area(g, p); g.fill(); g.fillStyle = ink; pen(g, p, { w: .9, tip: [0, 0], seed: i, wob: .05 }); } g.restore(); }

  const DOSE = r => !r ? [['1 滴', .05], ['1 mL', 1], ['5 mL', 5]] : r.pure ? [1, 2, 5].map(k => [M.qty(r, k * .1), k * .1]) : r.drop ? [1, 2, 5].map(k => [`${k} 滴`, k * .05]) : r.org ? [['1 滴', .05], ['1 mL', 1], ['2 mL', 2]] : [['1 滴', .05], ['1 mL', 1], ['5 mL', 5]];
  let pick = null, list = [];
  function select(id, quiet) { const r = id && C.reag(id); pick = r ? r.id : null; ui.id = pick || ''; if (!quiet) save(); $$('.tray .bot', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.id === pick)); dose(); }
  function dose() {
    const d = $('.dose', el); if (!d) return; const r = pick && C.reag(pick); $('.who', d).innerHTML = r ? `<b>${esc(r.nm)}</b><small>${esc([M.strength(r), r.pure ? `每${M.qty(r, .1).replace(/^[\d.\s]+/, '')}约 0.1 g` : ''].filter(Boolean).join('') || (r.org ? '不溶于水，沉在下层' : r.drop ? '' : '纯'))}</small>` : '<b>先点一瓶</b><small>再点倒多少</small>'; const n = recNow(), at = !!(n && r && n.id === r.id); $('.seg', d).hidden = at; $('.rec', d).hidden = !at; if (at) { $('.who', d).innerHTML = `<b>${esc(r.nm)} ${esc(M.qty(r, n.a))}</b><small>第 ${n.k + 1} 样，共 ${n.n} 样</small>`; $('[data-rec]', d).disabled = false; } const L = DOSE(r); $$('.seg button', d).forEach((b, i) => { b.textContent = L[i][0]; b.dataset.a = L[i][1]; b.disabled = !r; });
  }
  function tray(ids) { list = ids; const t = $('.tray', el); t.replaceChildren(...ids.map(i => node(C.reag(i)))); $$('.bot', t).forEach(b => b.setAttribute('aria-pressed', b.dataset.id === pick)); paint(ids); }
  const byCat = c => c === '备好' ? [...new Set((ui.rec || []).map(x => x[0]))].filter(i => C.reag(i)) : c === '用过' ? used() : C.D.reagent.filter(r => r.cat === c).map(r => r.id), used = () => [...new Set(sess.steps.filter(t => t.o[0] === '+').map(t => t.o[1]).reverse())].filter(i => C.reag(i)).slice(0, 12);
  function cat(c, to) { ui.cat = c; $$('.kinds [role="tab"]', el).forEach(b => { const s = b.textContent === c; b.setAttribute('aria-selected', s); if (s) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: Ink.still.matches || !to ? 'auto' : 'smooth' }); }); tray(byCat(c)); const t = $('.tray', el), b = to && to !== 1 && nodes[to]; t.scrollLeft = b ? b.offsetLeft - 60 : 0; }

  /* ==================== 下半屏 ==================== */
  const doneX = () => LS.get('hx-lab-x', {}), doneM = () => LS.get('hx-lab-m', {}), exp = id => EX && EX.find(x => x.id === id), mis = id => M.missions.find(m => m.id === id);
  const seg = '<div class="dose"><p class="who"></p><div class="seg" role="group" aria-label="倒多少"><button type="button"></button><button type="button"></button><button type="button"></button></div><div class="rec" hidden><button type="button" class="txt" data-norec>不照了</button><button type="button" class="stamp" data-rec>倒进去</button></div></div>';
  function panel() {
    const p = $('.panel', el), k = sess.key[0]; el.dataset.mode = k; if (k === 'x') return panelX(p); if (k === 'm') return panelM(p); const cats = CATS.filter(c => C.D.reagent.some(r => r.cat === c)).concat([...new Set(C.D.reagent.map(r => r.cat))].filter(c => !CATS.includes(c))), had = used().length > 1, key = 'f' + had + !!ui.rec; p.style.height = ''; if (!$('.kinds', p) || p.dataset.k !== key) { p.dataset.k = key; p.innerHTML = `<div class="kinds"><button type="button" class="ib" data-do="find" aria-label="找试剂"><canvas data-icon="find"></canvas></button><div class="strip" role="tablist">${(ui.rec ? ['备好'] : []).concat(had ? ['用过'] : [], cats).map(c => `<button type="button" role="tab" aria-selected="false">${esc(c)}</button>`).join('')}</div></div><ul class="tray"></ul>${seg}`; Ink.icons(p); let c = ui.cat; if (!(c === '备好' ? ui.rec : c === '用过' ? had : cats.includes(c))) c = '酸'; cat(c, pick || 1); } const n = recNow(); n ? select(n.id, true) : dose();
  }

  /* ---------- 从提问屏带过来的几瓶：排好顺序，一瓶一瓶倒。ui.rec = [[试剂 id, 量], …]，倒到第几瓶看步骤里记的 x ---------- */
  const recNow = () => { const r = ui.rec; if (!r || !sess || sess.key !== 'free') return null; const k = atX(sess); return k < r.length ? { k, n: r.length, id: r[k][0], a: r[k][1] } : null; };
  function recStep() { const n = recNow(); if (!n) { if (ui.rec) App.toast('照着倒完了，接着可以自己加。'); return dose(); } select(n.id, true); const t = $('.tray', el), b = nodes[n.id]; if (t && b.parentNode === t) t.scrollTo({ left: b.offsetLeft - 60, behavior: Ink.still ? 'auto' : 'smooth' }); }
  function startRec(list) {
    let L = list.filter(x => Array.isArray(x) && C.reag(String(x[0]))).slice(0, 12).map(x => [String(x[0]), clamp(+x[1] || 1, .05, 50)]); const lost = list.length - L.length, sum = L.reduce((t, x) => t + (C.reag(x[0]).pure ? 0 : x[1]), 0), cut = sum > 55; if (!L.length) { App.toast('要用的这几瓶现在不在架上，自己挑着倒吧。'); return false; }
    if (cut) L = L.map(x => [x[0], +(x[1] * 55 / sum).toFixed(2)]); const s = openSess('free'), say = [lost && `有 ${lost} 样不在架上，结果会不一样。`, cut && '一只烧杯装不下，各样按比例减了量。'].filter(Boolean).join(''), show = () => { if (s !== sess || !on) return; settleView(); $('.panel', el).dataset.k = ''; panel(); };
    ui.rec = L; ui.cat = '备好'; s.chain = s.chain.then(() => { const was = s.steps, S = s.S; s.steps = []; s.S = s.base; s.skip = 0; s.note = say; s.was = was.some(t => !t.start) && (() => { s.was = null; s.chain = s.chain.then(() => { s.steps = was; s.S = S; ui.rec = null; save(s); show(); }); }); save(s); show(); }); return true;
  }

  /* ---------- 书上的实验 ---------- */
  // 实验单里“水几滴 + 加热”这种写法，水只是个由头，做的就是加热、放凉、敞口放着或等
  const opX = s => { const [id, a, o] = s; return id === 'H2O' && a <= .5 && o ? (o.temp != null ? ['T', o.temp].concat(o.air ? [1] : []) : o.air ? ['air'] : ['wait', 1]) : id && a > 0 ? ['+', id, a].concat(o ? [{ temp: o.temp, slow: o.slow, air: o.air }] : []) : o && o.temp != null ? (o.air ? ['T', o.temp, 1] : ['T', o.temp]) : o && o.air ? ['air'] : ['wait', 1]; };
  const sayX = s => M.opName(C, opX(s), 1);
  const atX = s => s.steps.reduce((m, t) => Math.max(m, t.x || 0), s.skip || 0);
  function panelX(p) {
    p.style.height = ''; p.dataset.k = 'x'; const s = sess, x = exp(s.id); if (!x) { p.innerHTML = '<p class="dim">这个实验找不到了，可能换了名字。</p><p class="row"><button type="button" class="stamp" data-open="x">看看有哪些</button><a class="box-b" href="#lab">自己随便倒</a></p>'; return; }
    const n = x.s.length, k = Math.min(n, atX(s)), g = x.g, asked = g && g.at === k && s.guess == null && k < n, told = g && s.guess != null && k === g.at + 1, lastT = s.steps.filter(t => t.s).slice(-1)[0], head = `<header><h3>${esc(x.t)}</h3><small>${k < n ? `第 ${k + 1} 步，共 ${n} 步` : '做完了'}</small><button type="button" class="ib" data-x aria-label="不做了，回到自己的烧杯"><canvas data-icon="close"></canvas></button></header>`; let body = '';
    if (told) { const ok = s.guess === g.a, R = lastT && lastT.R; if (R && R.eqs.length && !s.tell) { s.tell = M.because(C, R.eqs[0], R); save(s); } body += `<div class="told ${ok ? 'green' : 'red'}"><b>${ok ? '猜对了' : `你猜的是“${esc(g.o[s.guess])}”`}</b></div><p class="tell">${ok ? '' : `实际上，${f(g.o[g.a])}。`}${k === n && x.say ? esc(x.say) : f(s.tell || '')}${ok ? '' : ' <button type="button" class="txt" data-why>看看数</button>'}</p>`; }
    if (asked) body += `<p class="ask">${f(g.q)}</p><div class="opts">${g.o.map((o, i) => `<button type="button" class="opt" data-g="${i}">${f(o)}</button>`).join('')}</div>`;
    else if (k < n) body += `<div class="next"><p>${k ? '接着' : '先'}${esc(sayX(x.s[k]).replace(/^，/, ''))}</p><button type="button" class="stamp" data-next>${opX(x.s[k])[0] === '+' ? '倒进去' : '做'}</button></div>`;
    else { if (!told && x.say) body += `<p class="tell">${esc(x.say)}</p>`; const all = EX.filter(e => e.sec === x.sec), i = all.indexOf(x), nx = all[i + 1] || EX[EX.indexOf(x) + 1]; const d = doneX(); if (!d[x.id]) { d[x.id] = 1; LS.set('hx-lab-x', d); } body += `<p class="row"><button type="button" class="box-b" data-free>接着自己加</button><button type="button" class="box-b" data-again>再做一遍</button>${nx ? `<a class="txt" href="#lab-x-${esc(nx.id)}">下一个：${esc(nx.t)}</a>` : ''}</p><div>${App.chips((x.n || []).slice(0, 3))}</div>`; }
    p.innerHTML = head + `<div class="run">${body}</div>`; Ink.icons(p); p.scrollTop = 0;
  }
  function nextX() {
    const s = sess, x = exp(s.id), k = atX(s), nb = $('[data-next]', el); if (!x || k >= x.s.length || s.back || s.busy) return; const op = opX(x.s[k]); if (nb) nb.disabled = true; $$('[data-g]', el).forEach(b => { b.disabled = true; });
    if (op[0] === '+' && !C.reag(op[1])) { App.toast('这一步要的试剂现在不在架上，先跳过去。'); s.skip = k + 1; save(s); return panel(); }
    if (op[0] === '+') pourIn(op[1], op[2], op[3], k + 1); else act(op, null, k + 1).then(t => { if (!t && s === sess && on) panel(); });
  }

  /* ---------- 闯关 ---------- */
  let wonT = 0; const wide1 = () => wideBench();
  function panelM(p) {
    const s = sess, m = mis(s.id); if (!m) { p.dataset.k = 'm?'; p.innerHTML = '<p class="dim">没有这一关。</p><p class="row"><button type="button" class="stamp" data-open="m">看看有哪些关</button></p>'; return; } const i = M.missions.indexOf(m), nx = M.missions[i + 1];
    if (s.won === 2) { if (!wide1()) p.style.height = Math.max(p.offsetHeight, 236) + 'px'; p.dataset.k = 'won'; p.innerHTML = `<header><h3>过关：${esc(m.t)}</h3><button type="button" class="ib" data-keep aria-label="收起，接着倒"><canvas data-icon="down"></canvas></button></header><div class="run"><p class="tell">${f(m.tell)}</p><p class="row">${nx ? `<a class="stamp" href="#lab-m-${nx.id}">下一关</a>` : ''}<button type="button" class="box-b" data-again>再来一遍</button></p><div>${App.chips(m.n)}</div></div>`; Ink.icons(p); return; }
    p.style.height = ''; if (p.dataset.k !== 'm' + m.id) { p.dataset.k = 'm' + m.id; p.innerHTML = `<div class="goal"><p>${f(m.ask)}</p><button type="button" class="ib" data-x aria-label="不闯了，回到自己的烧杯"><canvas data-icon="close"></canvas></button></div><p class="say"><span role="status"></span><button type="button" class="txt" data-hint>提示</button><button type="button" class="txt" data-sol>做法</button></p><ul class="tray"></ul>${seg}`; Ink.icons(p); if (pick && !m.kit.includes(pick)) pick = null; tray(m.kit.filter(i => C.reag(i))); } dose();
  }
  function judge() {
    const s = sess; clearTimeout(wonT); if (s.key[0] !== 'm' || s.back) return; const m = mis(s.id); if (!m) return; const j = M.judge(C, m, s.S, s.steps.map(t => t.b)), e = $('.say span', el); if (e) e.innerHTML = j.ok ? '<b class="green">成了</b>' : f(j.say);
    if (!j.ok) { if (s.won === 2) { s.won = 0; panel(); } return; } if (s.won) return; const d = doneM(); if (!d[m.id]) { d[m.id] = Math.floor(Date.now() / 60000); LS.set('hx-lab-m', d); } wonT = setTimeout(() => { if (s === sess && on) { s.won = 2; panel(); const d = $('.diary', el); d.scrollTop = d.scrollHeight; } }, Ink.still.matches ? 300 : 2600);
  }

  /* ==================== 拉起来的纸 ==================== */
  let menuEl = null, menuAt = null; const hush = () => { if (menuEl) { menuEl.remove(); menuEl = menuAt = null; } };
  function menu(at, items) { hush(); menuAt = at; const m = menuEl = document.createElement('div'); m.className = 'pop'; m.setAttribute('role', 'menu'); m.innerHTML = items.map((q, i) => `<button type="button" role="menuitem" data-m="${i}">${esc(q[0])}</button>`).join(''); stage.append(m); const a = at.getBoundingClientRect(), b = stage.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight; m.style.left = clamp(a.left - b.left + a.width / 2 - w / 2, 6, b.width - w - 6) + 'px'; m.style.top = clamp(a.top - b.top - h - 6, 4, b.height - h - 4) + 'px'; m.onclick = e => { const q = e.target.closest('[data-m]'); if (!q) return; e.stopPropagation(); const fn = items[+q.dataset.m][1]; hush(); fn(); }; }

  const sheetList = (title, hint, draw, q0) => { const w = document.createElement('div'); w.className = 'finder'; w.innerHTML = `<input class="field" type="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(hint)}" aria-label="${esc(title)}"><div class="res"></div>`; const s = App.sheet({ title, cls: 'lab-sheet', body: w }), i = $('input', w), go = () => { $('.res', w).innerHTML = draw(i.value.trim()); }; i.value = q0 || ''; i.oninput = go; go(); return s; };
  const plain = s => App.plain(s).toLowerCase().replace(/[₀-₉]/g, d => '₀₁₂₃₄₅₆₇₈₉'.indexOf(d)).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(d)).replace(/⁺/g, '+').replace(/⁻/g, '-').replace(/\s/g, '');
  function find() {
    const ion = r => Object.keys(r.of || {}).map(c => (C.comp[c] || {}).nm + ' ' + plain((C.comp[c] || {}).f || '')).join(' '), row = r => `<li><button type="button" data-pick="${esc(r.id)}"><b>${esc(r.nm)}</b><span class="fx">${f(r.f)}</span><small>${esc(M.strength(r))}</small></button></li>`;
    const s = sheetList('找试剂', '名字或式子：氨水、AgNO3、铜', q => { const k = plain(q); if (!k) return CATS.map(c => { const a = C.D.reagent.filter(r => r.cat === c); return a.length ? `<h3>${esc(c)}</h3><ul>${a.map(row).join('')}</ul>` : ''; }).join(''); const a = C.D.reagent.map(r => { const n = r.nm.toLowerCase(), x = plain(r.f), y = r.id.toLowerCase(); return [r, n.startsWith(k) || x.startsWith(k) || y === k ? 0 : n.includes(k) || x.includes(k) || y.includes(k) ? 1 : ion(r).includes(k) ? 2 : 9]; }).filter(x => x[1] < 9).sort((a, b) => a[1] - b[1]).map(x => x[0]); return a.length ? `<ul>${a.map(row).join('')}</ul>` : '<p class="dim">架上没有这一瓶。换个名字找找，也可以按元素找，比如“铁”。</p>'; });
    s.body.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; s.close(); if (sess.key !== 'free') App.go('lab-r-' + b.dataset.pick); else take(b.dataset.pick); });
  }
  const take = id => { const r = C.reag(id); if (!r) { App.toast('架上没有这一瓶。'); return; } select(id, true); cat(r.cat, id); save(); };
  function exps(sec) {
    const d = doneX(), row = x => `<li><a href="#lab-x-${esc(x.id)}"><b>${esc(x.t)}</b>${d[x.id] ? '<small>做过</small>' : ''}</a></li>`, S = sec && MAP.sec[sec];
    const s = sheetList(S ? `${S.num} ${S.title}` : '书上的实验', '找一个：银、氨水、萃取', q => { if (!EX) return '<p class="dim">实验单没有加载下来，可能是网断了。自己随便倒不受影响。</p><p class="row"><button type="button" class="box-b" data-retry>再试一次</button></p>'; const k = plain(q), a = EX.filter(x => (!S || q || x.sec === sec) && (!k || plain(x.t).includes(k) || (MAP.sec[x.sec] || { title: '' }).title.includes(q) || (x.s || []).some(p => { const r = C.reag(p[0]); return r && (r.nm.includes(q) || plain(r.f).includes(k)); }))); if (!a.length) return S && !q ? `<p class="dim">这一节没有配实验。</p><p class="row"><button type="button" class="box-b" data-all>看全部</button></p>` : '<p class="dim">没有对得上的实验。</p>'; const by = new Map(); a.forEach(x => { const c = (MAP.sec[x.sec] || {}).line; if (!by.has(c)) by.set(c, []); by.get(c).push(x); }); const chs = [...by].sort((a, b) => (a[0] || 0) - (b[0] || 0)); return (chs.length > 2 && a.length > 24 ? `<div class="strip jump">${chs.map(([c, L]) => `<button type="button" data-ch="${c || 0}">${esc((App.CH[c] || { short: '其他' }).short)} <small>${L.length}</small></button>`).join('')}</div>` : '') + chs.map(([c, L]) => `<h3 data-c="${c || 0}">${esc((App.CH[c] || { full: '其他' }).full)}</h3><ul>${L.map(row).join('')}</ul>`).join('') + (S && !q ? '<p class="row"><button type="button" class="box-b" data-all>看全部</button></p>' : ''); });
    s.body.addEventListener('click', e => { const j = e.target.closest('[data-ch]'), h = j && $(`h3[data-c="${j.dataset.ch}"]`, s.body); if (h) h.scrollIntoView({ block: 'start', behavior: Ink.still.matches ? 'auto' : 'smooth' }); else if (e.target.closest('[data-all]')) { s.close(); exps(); } else if (e.target.closest('[data-retry]')) { s.close(); needX().then(() => exps(sec)); } });
  }
  const needX = () => EX ? Promise.resolve(EX) : App.data('exps').then(x => { EX = Array.isArray(x) ? x : []; return EX; }).catch(() => null);
  function missions() { const d = doneM(), n = M.missions.filter(m => d[m.id]).length; App.sheet({ title: '闯关', cls: 'lab-sheet', body: `<p class="dim">每关只给几瓶试剂和一个目标，怎么走都行。${n ? `过了 ${n} 关，共 ${M.missions.length} 关。` : `一共 ${M.missions.length} 关，从哪一关开始都可以。`}</p><ul>${M.missions.map(m => `<li><a href="#lab-m-${m.id}"><b>${esc(m.t)}</b><span class="ask">${f(m.ask)}</span>${d[m.id] ? '<small class="green">过了</small>' : ''}</a></li>`).join('')}</ul>` }); }

  /* ---------- 实验记录 ---------- */
  function rows() { const out = []; sess.steps.forEach(t => { if (!t.s && !t.e.length) return; const k = t.o[0] === '+' && JSON.stringify([t.o[1], t.o[2], t.o[3] || 0]), p = out[out.length - 1]; if (k && p && p.k === k) { p.n++; if (!/看不出变化/.test(t.s) && t.s !== p.s[p.s.length - 1]) p.s.push(t.s); t.e.forEach(e => p.e.includes(e) || p.e.push(e)); return; } out.push({ k, n: 1, o: t.o, s: [t.s], e: t.e.slice(), st: t.start }); }); return out.map(p => { const r = p.o[0] === '+' && C.reag(p.o[1]), op = p.n > 1 && r ? ['+', p.o[1], p.o[2] * p.n, p.o[3]] : p.o; if (p.s.length > 1) p.s = p.s.filter(x => !/看不出变化/.test(x)); return { st: p.st, h: M.opName(C, op, 1), s: p.s.join(' '), e: p.e }; }); }
  function copy(text, btn) { const ok = () => { App.toast('复制好了'); }, bad = () => { const t = document.createElement('textarea'); t.value = text; t.className = 'field raw'; t.readOnly = true; t.rows = 8; btn.closest('.body').append(t); t.focus(); t.select(); let done = false; try { done = document.execCommand('copy'); } catch (e) { } if (done) { t.remove(); ok(); } else App.toast('这里不让直接复制，文字已经选好，长按复制'); }; try { navigator.clipboard.writeText(text).then(ok, bad); } catch (e) { bad(); } }
  function log() {
    const L = rows(), x = sess.key[0] === 'x' && exp(sess.id), m = sess.key[0] === 'm' && mis(sess.id), title = x ? x.t : m ? m.t : '实验记录'; if (!L.length) { App.toast('还没有做过什么'); return; }
    const s = App.sheet({ title, cls: 'lab-sheet', body: `<ol class="log">${L.map(r => `<li><b>${esc(r.h)}</b><p>${esc(r.s)}</p>${r.e.map(e => `<p class="fx">${eqHtml(e)}</p>`).join('')}</li>`).join('')}</ol><p class="row"><button type="button" class="stamp" data-copy>复制</button><button type="button" class="box-b" data-ask>拿去提问</button></p>` }), text = `${title}\n` + L.map((r, i) => `${i + 1}. ${r.h}\n   现象：${r.s}${r.e.length ? '\n   ' + r.e.map(e => App.plain(e)).join('\n   ') : ''}`).join('\n');
    s.body.addEventListener('click', e => { if (e.target.closest('[data-copy]')) copy(text, e.target.closest('button')); if (e.target.closest('[data-ask]')) App.ask({ text: '我在实验台上做了下面几步，帮我讲讲每一步为什么会这样：\n' + text, about: '实验台' }); });
  }

  /* ---------- 为什么 ---------- */
  function ruler(cv, w, Q, K, nm = ['Q', 'K']) { // 数轴：Q 走到 K
    const g = Ink.fit(cv, w, 66), q = Q === -Infinity ? null : Q, inf = Q === Infinity, lo0 = Math.min(K, q == null || inf ? K : q), hi0 = Math.max(K, q == null || inf ? K : q), pad = Math.max(1.5, (hi0 - lo0) * .16), lo = lo0 - pad - (q == null ? 3 : 0), hi = hi0 + pad, X = v => 12 + (v - lo) / (hi - lo) * (w - 24), y = 36, fam = getComputedStyle(document.documentElement).getPropertyValue('--kai'), xq = q == null ? 8 : X(q), xk = X(K);
    Ink.line(g, w, 66, g => { Ink.pen(g, path().M(4, y).L(w - 5, y), { w: 1.5, tip: [0, 0], seed: 2 }); Ink.pen(g, path().M(xk, y - 7).L(xk, y + 7), { w: 2.2, tip: [0, 0], seed: 3 }); if (q != null) Ink.pen(g, path().M(xq, y - 7).L(xq, y + 7), { w: 2.2, tip: [0, 0], seed: 4 }); if (Math.abs(xk - xq) > 18) { const s = Math.sign(xk - xq), a = xq + s * 5, b = xk - s * 5; Ink.pen(g, path().M(a, y - 12).L(b, y - 12), { w: 1.8, tip: [2, 0], seed: 5 }); Ink.pen(g, path().M(b - s * 6, y - 16.4).L(b, y - 12).L(b - s * 6, y - 7.6), { w: 1.8, tip: [1, 1], seed: 6 }); } });
    g.fillStyle = css(Ink.C.ink); g.font = `400 14px ${fam}`; g.textBaseline = 'top'; const put = (t, x) => { const m = g.measureText(t).width; g.textAlign = 'left'; const l = clamp(x - m / 2, 2, w - m - 2); g.fillText(t, l, y + 11); return [l, l + m]; }; const p10 = (v, n) => App.plain(M.p10(v, n).replace('\\times', '×')); const a = put(q == null ? `${nm[0]} = 0` : `${nm[0]} = ${p10(q, 2)}`, xq), t = `${nm[1]} = ${p10(K, 3)}`, m = g.measureText(t).width; let l = clamp(xk - m / 2, 2, w - m - 2); if (l < a[1] + 10 && l + m > a[0] - 10) l = xk > xq ? Math.min(w - m - 2, a[1] + 10) : Math.max(2, a[0] - 10 - m); g.fillText(t, l, y + 11);
  }
  function volts(cv, w, list) { // 电势的梯子：高的在上
    const h = 26 + list.length * 46, g = Ink.fit(cv, w, h), all = list.map(x => x.E), hi = Math.max(...all), lo = Math.min(...all), Y = v => hi === lo ? 30 : lerp(h - 24, 22, (v - lo) / (hi - lo)), ax = 68, fam = getComputedStyle(document.documentElement).getPropertyValue('--kai'); let ys = list.map(x => Y(x.E)); const ord = list.map((_, i) => i).sort((a, b) => ys[a] - ys[b]); ord.forEach((i, k) => { if (k && ys[i] < ys[ord[k - 1]] + 40) ys[i] = ys[ord[k - 1]] + 40; });
    Ink.line(g, w, h, g => { Ink.pen(g, path().M(ax, h - 4).L(ax, 6), { w: 1.6, tip: [0, 1], seed: 2 }); Ink.pen(g, path().M(ax - 4, 13).L(ax, 5).L(ax + 4, 13), { w: 1.5, tip: [1, 1], seed: 3 }); list.forEach((x, i) => Ink.pen(g, path().M(ax, ys[i]).L(ax + 12, ys[i]), { w: 2.2, tip: [0, 0], seed: 5 + i })); }); g.fillStyle = css(Ink.C.ink); g.textBaseline = 'middle'; g.textAlign = 'right'; g.font = `400 14px ${fam}`; list.forEach((x, i) => g.fillText(`${(String(+x.E.toFixed(4)).length < x.E.toFixed(2).length ? x.E.toFixed(2) : String(+x.E.toFixed(4))).replace('-', '−')} V`, ax - 7, ys[i])); return { ys, ax, h };
  }
  async function why() {
    const s = sess, all = s.steps.filter(t => /^(\+|T|air|wait|back)$/.test(t.o[0]) && t.s), t = all[all.length - 1]; if (!t) return; const i = s.steps.indexOf(t), S = i + 1 < s.steps.length ? s.steps[i + 1].pre : s.S, sh = App.sheet({ title: '为什么', cls: 'lab-sheet why-sheet', body: `<p class="lead">${esc(t.s)}</p><p class="dim">正在把数算出来……</p>` });
    if (!t.R) { const op = t.o.slice(), r = await Eng.run(t.pre, op); t.R = r.R || null; } const R = t.R; if (!R) { sh.body.innerHTML = '<p>这一步的数没有算出来。撤销一步，再倒一次试试。</p>'; return; }
    const jj = (R.seen || []).filter(e => /ppt\+|turn/.test(e.t)).flatMap(e => e.ids || e.to || []).map(id => M.ion(C, id, R.before.c)).filter(x => x && !x.soft && x.lg > x.ksp), used = new Set(), jx = p => `$${p.parts.map(([c, n]) => `[\\ch{${c === 'OH' ? 'OH^-' : C.byId[c] ? C.byId[c].f : c}}]${n > 1 ? `^{${n}}` : ''}`).join('')}=${M.p10(p.lg, 2)}$`, ks = p => `$K_{\\mathrm{sp}}(\\ch{${stem(p.id)}})=${M.p10(p.ksp)}$`;
    const v = S.main.v, d = document.createElement('div'), draws = [], c592 = +App.set.c592 || .0592, eqs = R.eqs, at = /^(\+|back)$/.test(t.o[0]) ? '混合的那一瞬间' : '刚开始的时候'; let h = `<p class="lead">${esc(t.s)}</p>`;
    if (R.passing && R.passing.eqs && R.passing.eqs[0]) h += `<p>中途那一阵沉淀：<span class="fx">${eqHtml(M.eqStr(C, R.passing.eqs[0]))}</span>。${f(M.because(C, R.passing.eqs[0], R))}再加，它又被别的反应拿走了。</p>`;
    eqs.slice(0, 3).forEach((q, k) => {
      const x = M.K(C, q, R.redox, c592), Q = M.Qof(C, q, R.before.c); h += `<section><p class="big fx">${eqHtml(M.eqStr(C, q))}</p><p>${f(M.because(C, q, R))}</p>`;
      if (x && x.soft) h += '<p class="dim">这条反应用到的常数，各家书上差得很远，这里只讲方向，不给数。</p>';
      else if (x) { h += `<div class="kx">${x.tex.map(y => `<p>$${y}$</p>`).join('')}</div>`; const J = jj.find(p => !used.has(p.id) && Math.abs(x.lg + p.ksp) < .02); if (J) { used.add(J.id); h += `<p>${at}，离子积 ${jx(J)}，溶度积 ${ks(J)}，离子积大出 ${(J.lg - J.ksp).toFixed(1)} 个数量级，多出来的就沉下去。</p><canvas class="ruler" data-r="${k}"></canvas>`; draws.push(() => ruler($(`[data-r="${k}"]`, d), W(), J.lg, J.ksp, ['离子积', '溶度积'])); } else if (Q !== Infinity && isFinite(x.lg) && !q.l.concat(q.r).some(y => y[1] !== 'H2O' && C.kind(y[1]) === 'g')) { h += `<p>${at}，${Q === -Infinity ? '生成物还没有，$Q=0$' : `$Q=${M.p10(Q, 2)}$`}，${Q < x.lg - .05 ? '比 $\\Ks$ 小，往右走。' : Q > x.lg + .05 ? '比 $\\Ks$ 大。单看这一条该往左，它是被别的反应带着走的。' : '和 $\\Ks$ 差不多，几乎就在平衡上。'}</p><canvas class="ruler" data-r="${k}"></canvas>`; draws.push(() => ruler($(`[data-r="${k}"]`, d), W(), Q, x.lg)); } }
      else if ((q.e || M.kindOf(C, q) === 'redox') && (R.redox || []).some(p => p.A && C.cp[p.A] && C.cp[p.B])) h += '<p class="dim">这条是几步连起来的总账，方向看下面的电势。</p>'; h += '</section>';
    });
    if (draws.length && Math.abs(v.temp - 25) > 2) h += `<p class="dim">算式里的常数都是 25 ℃ 的。现在是 ${Math.round(v.temp)} ℃，平衡常数已经跟着温度变了，方向以台面上看到的为准。</p>`;
    const ppt = jj.filter(p => !used.has(p.id)).slice(0, 2); if (ppt.length) h += `<section><h3>离子积够不够</h3>${ppt.map(p => `<p>${jx(p)}，${ks(p)}，大出 ${(p.lg - p.ksp).toFixed(1)} 个数量级，所以沉淀。</p>`).join('')}</section>`;
    if (!eqs.length) { const N = M.nearest(C, v), fly = Object.keys(R.gas || {}).filter(i => R.gas[i] > 1e-7).map(i => stem(i)); h += `<section><p>${fly.length ? `原来溶在水里的 ${f(fly.join('、'))} 跑了出来${t.o[0] === 'T' ? '，温度一高，气体溶得就少' : ''}。别的反应没有。` : t.o[0] !== '+' ? '这一阵里没有新的反应。' : N.length ? '没有哪一种沉淀的离子积超过溶度积，也没有哪一对电势差大到能反应。' : '倒进去的东西彼此不反应，只是变稀了。'}</p>${N.map(p => `<p>离得最近的是 <span class="fx">${f(stem(p.id))}</span>：离子积 $${M.p10(p.lg, 2)}$，溶度积 $${M.p10(p.ksp)}$，还差 ${(p.ksp - p.lg).toFixed(1)} 个数量级。</p>`).join('')}</section>`; }
    const rx = (R.redox || []).filter(p => p.A && C.cp[p.A] && C.cp[p.B]).slice(0, 2), pH = R.pH == null ? 7 : R.pH; if (rx.length) { const flip = rx.find(p => C.cp[p.A].k.E0 < C.cp[p.B].k.E0), seen = new Set(), L = []; rx.forEach(p => [[p.A, 1], [p.B, 0]].forEach(([k, ox]) => { if (seen.has(k)) return; seen.add(k); L.push({ k: C.cp[k].k, ox, E: C.cp[k].k.E0 }); })); h += `<section><h3>电极电势谁高谁低</h3><div class="volts"><canvas></canvas>${L.map((x, i) => `<p data-v="${i}"><span class="fx">${f(M.fcp(C, x.k))}</span><small>${x.ox ? '氧化型得电子' : '还原型给电子'}${x.k.src === 's' ? '，估计值' : ''}${x.k.h ? `，这里 pH ${pH.toFixed(1)}，折算成 ${(x.k.E0 - c592 * x.k.h / x.k.n * pH).toFixed(2).replace('-', '−')} V` : ''}</small></p>`).join('')}</div><p class="dim">标的是标准电极电势 $\\ph\\st$。${flip ? `这里 ${f(M.fcp(C, C.cp[flip.A].k))} 的标准电势反而低，光比高低不作数：沉淀、配离子和酸碱把实际电势挪了位置，原因看上面那段，能走多远看 K。` : '电子从低的一边往高的一边走，差得越多，走得越彻底。'}</p></section>`; draws.push(() => { const b = $('.volts', d), q = volts($('canvas', b), W(), L); b.style.height = q.h + 'px'; L.forEach((x, i) => { const e = $(`[data-v="${i}"]`, b); e.style.left = q.ax + 22 + 'px'; e.style.top = q.ys[i] - 20 + 'px'; }); }); }
    if (R.pending && R.pending.some(p => p.after > 12)) h += '<p class="dim">还有一条反应电势上走得通，可是很慢，敞口放一阵才看得出来。</p>';
    const top = M.mainly(C, v), max = 0, min = -7; if (top.length) h += `<section><h3>溶液里现在主要有什么</h3><ol class="bars">${top.map(x => `<li><span class="fx">${f(M.fOf(C, x.id))}</span><i><b style="width:${(clamp((Math.log10(x.c) - min) / (max + .5 - min), .02, 1) * 100).toFixed(1)}%"${x.idle ? ' class="idle"' : ''}></b></i><small>${App.sci(x.c, 2)}</small></li>`).join('')}</ol><p class="dim">单位 mol/L，横着每一格差十倍。空心的没有参加反应。</p></section>`;
    const st = M.stations(C, R, S, id => !!MAP.nodes[id]); h += `<section><h3>书里在哪儿讲</h3><div>${App.chips(st.slice(0, 5))}</div></section><p class="row"><button type="button" class="box-b" data-ask>还是不懂，去问</button></p>`; d.innerHTML = h; const W = () => Math.min(560, sh.body.clientWidth - parseFloat(getComputedStyle(sh.body).paddingLeft) * 2);
    sh.body.replaceChildren(d); draws.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); App.tex(d).then(ok => { if (ok === false) return $$('.kx p', d).forEach(p => p.remove()); const fit = () => $$('.kx', d).forEach(k => { for (let i = 0, z = parseFloat(k.style.fontSize) || 1; i < 3 && z > .68 && k.scrollWidth > k.clientWidth; i++) { z = Math.max(.68, z * k.clientWidth / k.scrollWidth * .99); k.style.fontSize = z.toFixed(3) + 'em'; } }); fit(); if (document.fonts) document.fonts.ready.then(fit); });   // 长算式缩到一屏放得下，还放不下才横着拖
    $('[data-ask]', d).onclick = () => { const L = rows(); App.ask({ text: `我在实验台上做到这一步：${L.map(r => r.h).join('；')}。看到的是：${t.s}${t.e.length ? '方程式是 ' + t.e.map(e => App.plain(e)).join('；') + '。' : ''}为什么会这样？`, about: '实验台' }); };
  }

  /* ==================== 按钮 ==================== */
  // 提示条摆在“看到了什么”那一条上，别盖住下面的剂量键
  function perch() { const r = document.documentElement, b = el && $('.seen', el); if (!on || !b || !b.offsetWidth) return; const q = b.getBoundingClientRect(); r.classList.add('at-lab'); r.style.setProperty('--lab-tx', Math.round(q.left + q.width / 2) + 'px'); r.style.setProperty('--lab-ty', Math.round(Math.max(8, innerHeight - q.bottom + Math.max(0, (q.height - 64) / 2))) + 'px'); }
  const DO = {
    heat(b) { const t = sess.S.main.v.temp, to = x => () => act(['T', x]); if (t >= 80) return to(25)(); menu(b, t >= 60 ? [['加热到 80 ℃', to(80)], ['放凉', to(25)]] : [['水浴 65 ℃', to(65)], ['加热到 80 ℃', to(80)]]); },
    air(b) { const w = () => act(['wait', 1]); if (M.due(sess.S.main.v).length) return w(); menu(b, [['等一会儿', w], ['敞口放一阵', () => act(['air'])]]); }, take() { act(['take']); }, log, find,
    spin(b) { if (!goal || !(goal.names.length || goal.big.length)) return App.toast('没有沉淀，离心也分不出东西。'); menu(b, [['留清液', () => act(['spin', 'liq'])], ['留沉淀', () => act(['spin', 'sol'])]]); },
    ph() { ui.ph = ui.ph ? 0 : 1; save(); buttons(); build(); side(); draw(); }, nose() { const s = M.smell(C, sess.S.main.v), h = $('.seen h2', el); h.innerHTML = f(s); h.className = ''; }
  };
  function tube(i, b) { const t = sess.S.side[i]; if (!t) return; menu(b, [['拿它来做', () => act(['use', i])], [t.k === 'beaker' && sess.S.main.k === 'tube' ? '倒进这只烧杯' : '倒回去', () => act(['back', i])], ['倒掉', () => act(['toss', i])]]); }
  function onclick(e) {
    if (!sess) return; const q = s => e.target.closest(s); let b; if (menuEl && !q('.pop')) { const same = menuAt && menuAt.contains(e.target); hush(); if (same || q('.stage') && !q('button')) return; }   // 同一个按钮再点一次就是收起
    if (q('.low')) { const t = $('.toast.on'); if (t) t.classList.remove('on'); }   // 提示条正好盖在剂量上，手往下半屏一点它就让开
    if (q('[data-was]')) return sess.was && sess.was(); if ((b = q('.bot'))) { select(b.dataset.id); return; } if ((b = q('.dose .seg button'))) { if (!b.disabled && pick) { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); pourIn(pick, +b.dataset.a); } return; }
    if ((b = q('.undo'))) return undo(); if ((b = q('.dump'))) return dump(); if ((b = q('.why,[data-why]'))) return why(); if ((b = q('.rack button'))) return tube(+b.dataset.i, b); if ((b = q('.kinds [role="tab"]'))) return cat(b.textContent, 1);
    if ((b = q('[data-open]'))) return b.dataset.open === 'x' ? needX().then(() => exps()) : missions(); if ((b = q('[data-rec]'))) { const n = recNow(); if (!n) return dose(); if (sess.back) return still(); b.disabled = true; return pourIn(n.id, n.a, null, n.k + 1); } if (q('[data-norec]')) { ui.rec = null; save(); return panel(); }
    if ((b = q('[data-do]'))) { if (sess.back) return still(); if (b.hasAttribute('data-off')) return App.toast(b.dataset.do === 'spin' ? '没有沉淀，离心也分不出东西。' : b.dataset.do === 'log' ? '还没有做过什么' : '里面还没有溶液，先倒一点。'); return DO[b.dataset.do](b); }
    if (q('[data-next]')) return nextX(); if ((b = q('[data-g]'))) { sess.guess = +b.dataset.g; save(sess); return nextX(); } if (q('[data-x]')) return App.go('lab'); if (q('[data-again]')) { sess.won = 0; return dump(); } if (q('[data-keep]')) { sess.won = 1; $('.panel', el).dataset.k = ''; panel(); return judge(); }
    if (q('[data-free]')) { const from = sess, f0 = openSess('free'), was = f0.steps, S = f0.S; f0.chain = f0.chain.then(() => { f0.steps = from.steps.map(t => Object.assign({}, t, { start: 0 })); f0.S = from.S; ui.rec = null; save(f0); App.go('lab'); if (was.length) App.toast('自己那杯收起来了，换成了这一杯', '换回来', () => { f0.steps = was; f0.S = S; save(f0); if (sess === f0 && on) { head(null, true); buttons(); panel(); } }); }); return; }
    if (q('[data-hint]')) { const m = mis(sess.id); App.sheet({ title: '提示', body: `<p>${f(m.hint)}</p>` }); return; } if (q('[data-sol]')) { const m = mis(sess.id), L = m.sol.map(o => M.opName(C, o)); App.sheet({ title: '一条走得通的做法', cls: 'lab-sheet', body: `<ol class="log">${L.map(x => `<li><b>${esc(x)}</b></li>`).join('')}</ol><p class="dim">别的走法只要到了目标也算过关。</p>` }); }
  }

  /* ==================== 图标：离心、取样、电极、鼻子、记录 ==================== */
  Object.assign(Ink.ICON, {
    'lab-spin': (g, p) => { p(path().E(13, 14, 9.6, 8.6, -PI * .35, PI * 1.28), 1.7, [.7, 1.1, 1.2, .9]); p(path().M(5.4, 4.6).L(6.6, 9.6).L(11.4, 8.4), 1.6); for (const a of [0, TAU / 3, TAU * 2 / 3]) { const c = Math.cos(a - .5), s = Math.sin(a - .5); p(path().M(13 + c * 1.6, 14 + s * 1.6).L(13 + c * 5.6, 14 + s * 5.2), 3, [.8, 1.2]); } },
    'lab-take': (g, p) => { p(path().M(6, 3.6).L(6, 18.6).C(6, 23.6, 13, 23.6, 13, 18.6).L(13, 3.6), 1.7, [.8, 1, 1.3, 1.2, .9]); p(path().M(4.4, 3.6).L(14.6, 3.6), 2); area(g, path().M(7, 12.6).L(12, 12.6).L(12, 18.6).C(12, 22, 7, 22, 7, 18.6)); g.fill(); p(path().M(20, 6).C(23, 10, 23.2, 13, 20, 13.2).C(16.8, 13, 17, 10, 20, 6), 1.5); },
    'lab-ph': (g, p) => { p(path().M(10, 8.4).L(10, 19.4).C(10, 23.6, 16, 23.6, 16, 19.4).L(16, 8.4), 1.7, [.8, 1, 1.3, 1.2, .9]); area(g, path().M(9.2, 4).L(16.8, 4).L(16.8, 9).L(9.2, 9)); g.fill(); p(path().M(13, 4).C(13, 1.6, 16, 2, 19, 2.4), 1.5); area(g, path().E(13, 19.6, 1.8, 1.8, 0, TAU)); g.fill(); },
    'lab-nose': (g, p) => { p(path().M(13.4, 3.4).C(13, 8, 8, 13, 6.4, 16.4).C(5.4, 19, 8.6, 20.4, 11, 19.4).C(12.6, 21.8, 16.4, 21.4, 17, 18.6), 1.8, [.7, .9, 1.2, 1.3, .9]); for (const x of [19.6, 22.8]) p(path().M(x, 20).C(x + 2, 17.4, x - 2, 14.6, x, 12), 1.3); },
    'lab-log': (g, p) => { p(path().M(5.4, 3.6).L(20.6, 3.6).L(20.6, 22.6).L(5.4, 22.6).L(5.4, 3.6), 1.7, [.8, .9, 1.3, 1.2, .9]); for (const [y, x] of [[8.6, 17.4], [12.8, 17.4], [17, 13.6]]) p(path().M(8.6, y).L(x, y), 1.4); }
  });
  const TOOLS = [['heat', 'heat', '加热'], ['air', 'air', '放着'], ['spin', 'lab-spin', '离心'], ['take', 'lab-take', '取样'], ['ph', 'lab-ph', '测 pH'], ['nose', 'lab-nose', '闻'], ['log', 'lab-log', '记录']];

  App.screen('lab', {
    mount(root) {
      C = window.Chem; M = window.LabM; Eng.start(); root.append(App.bar({ sub: 'lab', at: 'lab', title: '实验台', right: ['<button type="button" class="tx" data-open="x">实验</button>', '<button type="button" class="tx" data-open="m">闯关</button>'] })); el = root;
      const w = document.createElement('div'); w.className = 'bench'; w.innerHTML = `<section class="stage" aria-label="台面"><canvas class="un" aria-hidden="true"></canvas><canvas class="cv" aria-hidden="true"></canvas><div class="acts"><button type="button" class="undo" disabled><canvas data-icon="undo"></canvas>撤销</button><button type="button" class="dump" disabled><canvas data-icon="dump"></canvas>倒掉</button></div><span class="mark temp"><b>25</b> ℃</span><span class="mark ph">pH <b>—</b></span><span class="mark sol"></span><span class="mark org"></span><span class="mark ppt"></span><div class="rack"></div><div class="tools" role="toolbar" aria-label="台面工具">${TOOLS.map(([k, i, t]) => `<button type="button" data-do="${k}"><canvas data-icon="${i}"></canvas><span>${t}</span></button>`).join('')}</div></section><canvas class="far" aria-hidden="true" hidden></canvas><section class="low"><div class="seen"><h2 aria-live="polite"></h2><div class="line"><div class="eq fx"></div><button type="button" class="stamp why" hidden>为什么</button></div></div><div class="panel"></div><div class="diary"></div></section>`; root.append(w); stage = $('.stage', w); cv = $('.cv', stage); un = $('.un', stage);
      root.addEventListener('click', onclick); root.addEventListener('contextmenu', e => { if (e.target.closest('.stage')) e.preventDefault(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (saveT) flush(); } else if (on) run(); }); addEventListener('pagehide', () => { if (saveT) flush(); }); addEventListener('keydown', e => { if (e.key === 'Escape') hush(); }); needX();
      addEventListener('resize', () => { if (on) requestAnimationFrame(perch); });
      let rh = 0; const fit = () => { clearTimeout(rh); rh = setTimeout(() => { if (on && G && G.W && stage.clientWidth && (stage.clientHeight !== G.H || stage.clientWidth !== G.W)) redo(); }, 120); }; window.ResizeObserver ? new ResizeObserver(fit).observe(stage) : addEventListener('resize', fit);
    },
    async enter(arg, o) {
      const [, k, id] = /^([a-z])(?:-(.+))?$/.exec(arg || '') || [], me = ++turn, rec = App.recipe; App.recipe = null; on = true; clearTimeout(wonT); let key = 'free', start = null; if (k === 'x' && id) { if (!EX) { $('.seen h2', el).textContent = '正在取实验单……'; await needX(); if (me !== turn) return; } key = 'x-' + id; if (!exp(id)) { if (EX) App.toast('没有找到这个实验，先从这里挑一个。'); key = 'free'; } } else if (k === 'm' && id) { const m = mis(id); if (m) { key = 'm-' + id; start = m.start; } else App.toast('没有这一关。'); }
      if (box.x && key[0] === 'x' && box.x.id !== id) box.x = null; if (box.m && key[0] === 'm' && box.m.id !== id) box.m = null; for (const q in LIVE) if (q !== 'free' && q !== key && q[0] === key[0]) delete LIVE[q];
      const was = sess; sess = openSess(key, start); el.dataset.mode = key[0]; if (was !== sess) $('.panel', el).dataset.k = ''; G = G || { sig: '' }; pick = pick || (ui.id && C.reag(ui.id) ? ui.id : null); $('.has-sub h1', el).textContent = key === 'free' ? '实验台' : key[0] === 'x' ? exp(id).t : mis(id).t;
      if (sess.back) first(); else { settleView(); panel(); judge(); wake(); } if (sess.back) panel(); if (k === 'r' && Array.isArray(rec) && rec.length && startRec(rec)) return; if (k === 'r' && id && !(ui.rec && ui.rec[0][0] === id)) { if (C.reag(id)) take(id); else App.toast('架上没有这一瓶。'); }
      if (!o.back) { if (k === 's') needX().then(() => { if (on) exps(id); }); else if (k === 'x' && (!id || key === 'free')) exps(); else if (k === 'm' && (!id || key === 'free')) missions(); }
    },
    leave() { on = false; document.documentElement.classList.remove('at-lab'); turn++; halt(); hush(); clearTimeout(auto); clearTimeout(wonT); clearTimeout(painting); if (saveT) flush(); V.drops = []; V.fade = null; },
    ink() { if (el && sess) redo(); }
  });
  function redo() { settleView(); $$('.panel canvas[data-icon],.stage canvas[data-icon]', el).forEach(c => c.offsetWidth && Ink.icon(c)); if (list.length) { list.forEach(i => { if (nodes[i]) nodes[i].k = ''; }); paint(list); } }
  // 重放还没算完：先照上次存下的样子画出来
  function first() { const L = LS.get('hx-lab-look', null), g = { rgb: [232, 240, 243], a: 0, lv: 0, p: { rgb: [240, 242, 243], amount: 0 }, names: [], big: [], org: null, cn: '无色', by: null, ph: null, temp: 25 }; if (L && Array.isArray(L.rgb) && (ui.lk || 'free') === sess.key) Object.assign(g, { rgb: L.rgb.map(Number), a: +L.a || 0, lv: clamp(+L.level || 0), p: L.ppt && Array.isArray(L.ppt.rgb) ? { rgb: L.ppt.rgb.map(Number), amount: clamp(+L.ppt.amount || 0) } : g.p }); goal = g; Object.assign(V, { rgb: g.rgb, a: g.a, lv: g.lv, temp: 25, org: null, big: [], drops: [], plumes: [], rings: [], bits: [], bubs: [], fizz: 0, haze: null, held: null, fade: null }); Object.assign(V.p, g.p, { settle: 1, spread: 1 }); tl = null; layout(); build(); side(); show(); names(); buttons(); draw(); }

  window.Lab = { V, ahead(s) { halt(); for (let i = 0; i < s * 60; i++) step(1 / 60); draw(); }, get sess() { return sess; }, get goal() { return goal; }, eng: Eng, pourIn: (a, b, c) => pourIn(a, b, c), act: op => act(op), get cost() { return cost; }, get idle() { return !raf && !slow; } };   // 给测试和截图用
})();
