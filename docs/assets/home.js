/* home.js：试剂架。十二瓶是十二章，地基是台面上的洗瓶。
   每只瓶子一块画布，只重画变了的；画布多的时候排队，一帧画不完下一帧接着画。瓶子不晃的时候没有循环在跑。 */
(function () {
  'use strict';
  const { $, $$, esc, clamp, G, LS } = App, L = App.learn, { pen, path, area, css, lerp, noise } = Glass, PI = Math.PI, hex = Ink.hex;
  const WATER = [235, 243, 246], DAY = 1440, mins = () => Math.floor(Date.now() / 60000);

  /* ---------- 十二只瓶子的样子（颜色和式子在 App.CH） ---------- */
  const LOOK = [
    {}, { stopper: 'disc' }, { stopper: 'plate', gas: true }, { stopper: 'hex', amber: true }, { stopper: 'disc' }, { stopper: 'drop' }, { stopper: 'wide', sink: 1 }, { stopper: 'disc', amber: true },
    { stopper: 'ball' }, { stopper: 'drop' }, { stopper: 'wide' }, { stopper: 'drop' }, { stopper: 'ball', two: hex('#8c2f9b') }
  ];
  const DRAWERS = [['拍题', 'ask-photo'], ['解题机', 'solve'], ['周期表', 'el'], ['立体模型', 'model'], ['公式', 'sheet'], ['依赖图', 'map'], ['追问', ''], ['盲样', 'sleuth']];
  const levelOf = (c, n) => c.fresh ? (n ? .94 : .8) : .12 + .76 * clamp(c.m);
  const pct = m => Math.floor(m * 100 + 1e-6) + '%';                                      // 往下取整：49.8% 写成 50% 会和“分析纯从 50% 起”对不上

  let el, rack, shelf, bench, stage, tools, chest, note, wash, cup, stand, bots, hold, cur = null, laid = false, on = false;

  /* ---------- 排队画 ---------- */
  const todo = new Map(); let pid = 0;
  function job(k, fn) { todo.delete(k); todo.set(k, fn); if (on && !pid) pid = requestAnimationFrame(pump); }
  function pump() { pid = 0; const t0 = performance.now(); for (const [k, fn] of todo) { todo.delete(k); fn(); if (performance.now() - t0 > 4) break; } if (todo.size && on) pid = requestAnimationFrame(pump); }

  // 夜里的粉笔颗粒要逐点磨，三倍屏按两倍画，肉眼看不出，省一半多时间
  function fit(cv, w, h) { const d = Math.min(Ink.dark ? 2 : 3, devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } cv.style.width = w + 'px'; cv.style.height = h + 'px'; const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return g; }
  // 大小、位置、内容都没变的画布不重画
  const once = (cv, key, fn) => { key += Ink.dark; if (cv.key === key) return; cv.key = key; fn(); };

  /* ---------- 一只瓶子 ---------- */
  const vesselHtml = '<canvas aria-hidden="true"></canvas><span class="lab"><b></b><i class="fx"></i><u></u></span>';
  function vessel(box, n) { box.innerHTML = vesselHtml; return { box, cv: $('canvas', box), lab: $('.lab', box), name: $('b', box), f: $('i', box), band: $('u', box), n, lv: null, to: 0, fresh: true, tilt: 0, v: 0, t: n || 0, lines: null }; }
  function optOf(b) {
    const k = LOOK[b.n], col = hex(App.CH[b.n].col), o = { stopper: k.stopper, gas: k.gas, amber: k.amber, label: true, labelH: b.g.lh, labelAt: 0, seed: b.n * 7 - 4, dark: Ink.dark, liquid: { rgb: col, a: 1, level: b.lv } };
    if (k.sink) { o.liquid = { rgb: [238, 246, 250], a: 0, level: b.lv }; o.ppt = { rgb: col, amount: .5 * Math.max(.3, b.lv), settle: .8, shape: 'flake', t: b.t }; }
    if (k.two) o.layers = [{ rgb: k.two, a: 1, h: 1 }, { rgb: col, a: 1, h: 1.2 }]; return o;
  }
  const headOf = (n, w) => n ? Glass.HEAD[LOOK[n].stopper] / 100 * w : 0;
  const bodyOf = w => w * 1.4;
  // 摆好大小和标签；w 是瓶宽
  function size(b, w) {
    const c = App.CH[b.n], fs = clamp(w * .158, 13, 19), h = b.n ? bodyOf(w) + headOf(b.n, w) : w * 1.62, W = b.n ? w : w * 1.02, lh = Math.max(fs * 2.55 + 7, w * .4); b.g = { w: W, h, pad: 8, up: 22, lh }; b.lines = null;
    b.box.style.width = W + 'px'; b.box.style.height = h + 'px'; b.lab.style.setProperty('--fs', fs.toFixed(1) + 'px');
    b.name.innerHTML = b.n ? `<em>${b.n}</em>${esc(c.short)}` : esc(c.short); b.f.innerHTML = App.f(c.f);
    const q = b.n ? Glass.labelBox(0, 0, W, h, { stopper: LOOK[b.n].stopper, labelH: lh, labelAt: 0 }) : Glass.washLabel(0, 0, W, h, { labelH: lh, labelUp: 24 });
    b.q = q; Object.assign(b.lab.style, { left: q.x + 'px', top: q.y + q.sag * .55 + 'px', width: q.w + 'px', height: q.h + 'px' });
  }
  function squeeze(b) { for (const t of [b.name, b.f]) t.style.transform = ''; return () => { const r = [b.name, b.f].map(t => t.offsetWidth / (b.q.w - 5)); return () => [b.name, b.f].forEach((t, i) => { if (r[i] > 1) t.style.transform = `scaleX(${(1 / r[i]).toFixed(3)})`; }); }; }   // 标签上放不下就压窄一点
  const fitText = bs => bs.map(squeeze).map(f => f()).forEach(f => f());
  function draw(b, live) {
    if (!b.g || b.n == null) return; const { w, h, pad, up } = b.g, W = w + 2 * pad, H = h + pad + up, g = fit(b.cv, W, H);
    if (!b.n) { Glass.wash(g, pad, up, w, h, { dark: Ink.dark, label: true, labelH: b.g.lh, labelUp: 24, liquid: { rgb: WATER, a: 0, level: b.lv }, seed: 2, tilt: b.tilt, wave: live && { a: b.v * 1.2, p: b.t * 9 } }); return; }
    const o = optOf(b);
    if (!live) { b.lines = null; Glass.bottle(g, pad, up, w, h, o); if (b.fresh) seal(g, pad, up, w, b.n); return; }
    if (!b.lines) { b.lines = document.createElement('canvas'); const k = fit(b.lines, W, H); Glass.bottle(k, pad, up, w, h, { ...o, parts: 'line' }); if (b.fresh) seal(k, pad, up, w, b.n); }
    Glass.bottle(g, pad, up, w, h, { ...o, parts: 'liquid', solo: true, tilt: b.tilt, wave: { a: b.v * 1.2, p: b.t * 9 }, t: b.t }); g.drawImage(b.lines, 0, 0, W, H);
  }
  const sealH = (fs, u, n, w) => Math.max(fs * 3 + 7, headOf(n, w) + 20 * u);
  // 没开过的瓶子，瓶口贴一条纸封
  function seal(g, x, y, w, n) {
    const u = w / 100, cx = x + w / 2, fs = Math.max(13, 14.5 * u), sw = fs + 5, H = sealH(fs, u, n, w), y0 = y + headOf(n, w) + 29 * u - H, C = Ink.C, p = path().M(cx - sw / 2, y0).L(cx + sw / 2, y0 + .8).L(cx + sw / 2 + .8, y0 + H).L(cx - sw / 2 - .6, y0 + H - .8).L(cx - sw / 2, y0);
    g.save(); g.fillStyle = css(C.note); area(g, p); g.fill(); g.fillStyle = css(C.noteInk); pen(g, p, { w: 1.1, tip: [0, 0], seed: n + 3, chalk: Ink.dark, wob: .3 });
    for (const t of [2.6, H - 3.4]) pen(g, path().M(cx - sw / 2 + 1, y0 + t).L(cx + sw / 2 - 1, y0 + t), { w: .6, tip: [0, 0], seed: n + t, wob: .1 });
    g.font = `700 ${fs}px ${getComputedStyle(document.documentElement).getPropertyValue('--kai')}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = (H - 9) / 3; ['未', '开', '封'].forEach((t, i) => g.fillText(t, cx, y0 + 5 + s * (i + .5))); g.restore();
  }

  /* ---------- 晃 ---------- */
  const live = new Set(); let raf = 0, last = 0, turn = 0;
  function kick(b, v) { if (Ink.still.matches || !on) return; b.v = clamp(b.v + v, -2.4, 2.4); live.add(b); wake(); }
  function wake() { if (!raf && on && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }
  function rest(b) { b.v = b.tilt = 0; b.lv = b.to; live.delete(b); }
  function tick(now) {
    raf = 0; if (!on || document.hidden) return; const dt = last ? Math.min(.04, (now - last) / 1000) : .016; last = now; turn ^= 1; let k = 0;
    for (const b of live) {
      b.v += (-b.tilt * 210 - b.v * 4.2) * dt; b.tilt += b.v * dt; b.t += dt; b.lv += clamp(b.to - b.lv, -.9 * dt, .9 * dt);
      const done = Math.abs(b.v) < .02 && Math.abs(b.tilt) < .003 && Math.abs(b.to - b.lv) < .002; if (done) rest(b); if (b === cupB) { if (done || live.size < 4 || (k++ & 1) === turn) paintCup(); } else if (done) draw(b); else if (live.size < 4 || (k++ & 1) === turn) draw(b, true);
    }
    if (live.size) raf = requestAnimationFrame(tick);
  }
  function settle() { cancelAnimationFrame(raf); raf = 0; for (const b of [...live]) { rest(b); if (b === cupB) job('cup', paintCup); else jobOf(b); } }
  const jobOf = b => job(b, () => draw(b));

  /* ---------- 架子 ---------- */
  function layRack() {
    const W = shelf.clientWidth, n = getComputedStyle(shelf).gridTemplateColumns.split(' ').length, cell = W / n, bw = Math.min(cell - 7, 150);
    bots.forEach((b, i) => { size(b, bw); const r = Math.floor(i / n), up = Math.max(sealH(Math.max(13, bw * .145), bw / 100, 2, bw) - bw * .29, ...bots.slice(r * n, r * n + n).map(x => headOf(x.n, bw))); b.btn.style.height = Math.ceil(bodyOf(bw) + up + 4) + 'px'; });
    fitText(bots);
    const rows = Math.ceil(bots.length / n), pk = $$('.plank', rack); while (pk.length < rows) { const c = document.createElement('canvas'); c.className = 'plank'; c.setAttribute('aria-hidden', 'true'); rack.prepend(c); pk.push(c); } pk.splice(rows).forEach(c => c.remove());
    const RW = rack.clientWidth, x0 = shelf.offsetLeft - 7, x1 = shelf.offsetLeft + W + 7, ys = [];
    pk.forEach((c, r) => { const li = shelf.children[r * n], y = shelf.offsetTop + li.offsetTop + li.offsetHeight - 11; ys.push(y); c.style.top = y - 6 + 'px'; job('plank' + r, () => once(c, [RW, x0, x1], () => Ink.shelf(fit(c, RW, 22), x0 - 5, x1 + 5, 6, r + 1))); });
    const top = Math.max(0, ys[0] - bodyOf(bw) - 4), H = rack.clientHeight - top; $$('.post', rack).forEach((c, i) => { const x = i ? x1 : x0; c.style.left = x - 7 + 'px'; c.style.top = top + 'px'; job('post' + i, () => { once(c, H, () => { const g = fit(c, 14, H); Ink.line(g, 14, H, g => { Ink.pen(g, path().M(4.4, 1).L(4.4, H), { w: 1.1, tip: [2, 0], seed: 5 + i }); Ink.pen(g, path().M(9.6, 1).L(9.6, H), { w: 1.9, tip: [2, 0], seed: 6 + i }); Ink.pen(g, path().M(2.6, 1.6).L(11.4, 1.6), { w: 2.6, tip: [1, 1], seed: 7 + i }); }); }); }); });
    // 先画看得见的
    bots.forEach(jobOf);
  }

  /* ---------- 台面 ---------- */
  function layBench() {
    const W = bench.clientWidth, C = Ink.C, a = $('.edge', bench), z = $('.front', bench);
    job('edge', () => once(a, W, () => { const g = fit(a, W, 8); Ink.line(g, W, 8, g => pen(g, path().M(-4, 3).L(W + 4, 3), { w: Ink.dark ? 2.4 : 2.2, seed: 3, wob: .5, chalk: Ink.dark })); }));
    job('front', () => once(z, W, () => { const g = fit(z, W, 16); Ink.line(g, W, 16, g => { g.fillStyle = css(C.on); pen(g, path().M(-4, 3).L(W + 4, 3), { w: Ink.dark ? 1.6 : 1, press: [1, .8, 1.1, .7, 1], cut: [[.31, .33], [.74, .75]], seed: 4, chalk: Ink.dark }); if (Ink.dark) { pen(g, path().M(-4, 14).L(W + 4, 14), { w: 2.6, seed: 5, chalk: true }); g.globalAlpha = .2; g.fillRect(0, 4, W, 10); } }); }));
    job('note', paintNote); layWash(); job('cup', () => once($('canvas', cup), spot(cup) + lookKey, paintCup)); if (stand.offsetWidth) job('stand', paintStand);
  }
  function paintNote() { const c = $('.paper', note), w = note.offsetWidth, h = note.offsetHeight; once(c, [w, h], () => Ink.paper(c, w, h)); }
  const spot = o => [o.offsetLeft, o.offsetTop, o.offsetWidth, o.offsetHeight, tools.offsetTop, note.offsetLeft, note.offsetTop, note.offsetWidth, note.offsetHeight].join();
  function layWash() {
    const w = wash.offsetWidth, h = wash.offsetHeight, t = $('.lab', wash); if (!w) return; const fs = clamp(w * .14, 13, 18), lh = Math.max(fs * 2.55 + 7, w * .4), q = Glass.washLabel(0, 0, w, h, { labelH: lh, labelUp: 24 }); t.style.setProperty('--fs', fs.toFixed(1) + 'px');
    Object.assign(t.style, { left: q.x + 'px', top: q.y + q.sag * .6 + 'px', width: q.w + 'px', height: q.h + 'px' }); wash.lh = lh; job('wash', paintWash);
  }
  // 站在台面上的东西：背后是墙就用墨线，背后是黑台面就换白线，压着纸条的地方再换回墨线
  function onBench(o, fn, over, mirror) {
    const cv = $('canvas', o), pad = 10, low = 26, w = o.offsetWidth, h = o.offsetHeight, W = w + 2 * pad, H = h + pad + low, g = fit(cv, W, H), C = Ink.C, dark = Ink.dark, edge = clamp(-(tools.offsetTop + o.offsetTop) + pad, 0, H);
    const go = (pal, clip) => { g.save(); g.beginPath(); clip(); g.clip(); fn(g, pad, pad, w, h, { dark, pal }); g.restore(); };
    if (dark) go(undefined, () => g.rect(0, 0, W, H));
    else {
      const nx = note.offsetLeft - o.offsetLeft + pad, ny = note.offsetTop - o.offsetTop + pad, nw = note.offsetWidth, nh = note.offsetHeight, a = -.8 * PI / 180, cx = nx + nw / 2, cy = ny + nh / 2;
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const X = i * nw / 2, Y = j * nh / 2; return [cx + X * Math.cos(a) - Y * Math.sin(a), cy + X * Math.sin(a) + Y * Math.cos(a)]; }), sheet = () => { g.moveTo(...q[0]); q.slice(1).forEach(p => g.lineTo(...p)); g.closePath(); };
      if (edge > 0) go(undefined, () => g.rect(0, 0, W, edge));
      if (edge < H) { g.save(); if (over) { g.beginPath(); g.rect(0, 0, W, H); sheet(); g.clip('evenodd'); } go({ ink: C.on, paper: C.slab }, () => g.rect(0, edge, W, H - edge)); g.restore(); }
      if (over) go(undefined, sheet);
    }
    if (mirror) {                                       // 台面有点亮：脚下几道倒影
      const x0 = pad + w * mirror[0], x1 = pad + w * mirror[1], n = Math.round((x1 - x0) / 7), y = pad + h + 3; Glass.layer(g, { x: 0, y: h + pad, w: W, h: low }, dark && 'line', g => { g.fillStyle = css(C.on); for (let i = 0; i <= n; i++) { const u = i / n, l = 19 * (.25 + .75 * Math.abs(noise(i * .9, 6))) * (1 - .5 * Math.abs(u * 2 - 1)), b = y + 2 * Math.sin(u * PI); pen(g, path().M(lerp(x0, x1, u), b).L(lerp(x0, x1, u), b + l), { chalk: dark, w: .8, press: [.9, .6, .3], tip: [1, l * .6], seed: i + 3 }); } });
    }
  }
  function paintWash() { if (wash.offsetWidth) once($('canvas', wash), spot(wash) + levelOf(L.chap(0), 0), washNow); }
  function washNow() {
    const c = L.chap(0), w = wash.offsetWidth, h = wash.offsetHeight;
    onBench(wash, (g, x, y, w, h, o) => Glass.wash(g, x, y, w, h, { ...o, liquid: { rgb: WATER, a: 0, level: levelOf(c, 0) }, seed: 2 }), false, [.06, .74]);
    const g = $('canvas', wash).getContext('2d'), q = Glass.washLabel(10, 10, w, h, { labelH: wash.lh, labelUp: 24 }); g.fillStyle = css(Ink.C.note); Glass.labelPath(g, q, 0); g.fill();
    Glass.layer(g, { x: q.x - 4, y: q.y - 4, w: q.w + 8, h: q.h + q.sag * 2 + 8 }, Ink.dark && 'line', g => { g.fillStyle = css(Ink.C.noteInk); Glass.labelFrame(g, q, 2, Ink.dark, w / 100); });
  }
  /* 烧杯：上次在实验台上留下的样子 */
  const cupB = { tilt: 0, v: 0, t: 0, lv: .5, to: .5 }; let look = null, lookKey = '';
  function readLook() {
    const o = LS.get('hx-lab-look', null), num = (v, d) => typeof v === 'number' && isFinite(v) ? clamp(v) : d, rgb = a => Array.isArray(a) && a.length === 3 && a.every(v => typeof v === 'number' && isFinite(v)) ? a.map(v => Math.round(clamp(v, 0, 255))) : null;
    const r = o && rgb(o.rgb), p = o && o.ppt && rgb(o.ppt.rgb); if (!r) return { rgb: WATER, a: 0, level: .5, ppt: null, cn: '' };
    return { rgb: r, a: num(o.a, 1), level: num(o.level, .5), ppt: p ? { rgb: p, amount: num(o.ppt.amount, .3), settle: 1 } : null, cn: typeof o.cn === 'string' ? o.cn.slice(0, 8) : '' };
  }
  function paintCup() { const b = cupB; onBench(cup, (g, x, y, w, h, o) => Glass.beaker(g, x, y, w, h, { ...o, liquid: { rgb: look.rgb, a: look.a, level: b.lv }, ppt: look.ppt, seed: 5, tilt: b.tilt, wave: b.v ? { a: b.v, p: b.t * 9 } : undefined }), true); }
  function paintStand() { once($('canvas', stand), spot(stand), standNow); }
  function standNow() {
    onBench(stand, (g, x, y, w, h, o) => {
      const bw = clamp(w * .26, 30, 60), ax = x + w * .62, fw = w * .56, fh = fw * 1.24, fy = y + h - h * .05 - fh, bh = h * .955 - fh - h * .05 + 6;
      Glass.stand(g, x, y + 4, w, h - 4, { ...o, rod: .16, arm: ax - x - w * .16, hold: .2, grip: bw * .2, seed: 4 }); Glass.flask(g, ax - fw / 2, fy, fw, fh, { ...o, liquid: { rgb: hex('#e85aa5'), a: .3, level: .4 }, seed: 9 });
      Glass.burette(g, ax - bw / 2, y, bw, bh, { ...o, liquid: { rgb: WATER, a: 0, level: .74 }, seed: 6 }); Glass.claw(g, ax, y + 4 + (h - 4) * .2, bw * .2, o);
    });
  }

  /* ---------- 便签 ---------- */
  // 离考试几天、考哪几章、今天先补哪一站，都在 core.js 的 App.learn 里算，刷题和依赖图用的是同一份
  const examDays = () => L.exam(), range = () => L.range(), spell = a => L.spell(a), next = () => L.next();
  function fillNote() {
    const t = next(), R = range(), d = examDays(), k = L.days(), none = !L.all().length && !App.done.size, fresh = t.kind === 'new', lead = fresh ? (none ? '第一站：' : '下一站：') : t.id ? '先补这一站：' : '', w = [], why = none ? `书里一个知识点叫一站，一共 ${G.order.length} 站。架上一瓶是一章，学会多少，液面就有多高。` : t.why.replace(/^0 地基：/, '地基，');
    if (R) { const x = spell(R); w.push(x.length > 11 ? `只考 ${R.length} 章` : x); } if (d != null && d >= 0) w.push(d === 0 ? '今天考试' : d === 1 ? '明天考试' : `离考试 ${d} 天`); if (k >= 2) w.push(`连着学了 ${k} 天`);
    $('.say', note).innerHTML = `<h2>${lead}<span>${App.f(t.title)}</span></h2><p>${esc(why)}</p><div class="go"><a class="stamp" href="#${esc(t.hash)}"${t.kind === 'sum' ? ` data-pts="${t.ch}"` : ''}>${{ mock: '来一套', due: '去复习', new: '去学', sum: '看要点' }[t.kind] || '去补'}</a>${w.length ? `<p class="when">${w.map(x => `<span>${x}</span>`).join('')}</p>` : ''}</div>${none ? '<a class="map" href="#quiz-map">学过一些的话，先做一份摸底</a>' : !App.set.exam && !App.set.noExam && L.all().length ? '<button class="map" type="button" data-when>哪天考，考哪几章</button>' : ''}`;
  }

  /* ---------- 台面上展开的那一章 ---------- */
  const ago = c => { if (!c.last) return ''; const a = new Date(c.last * 60000), t = new Date(), d = Math.max(0, Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5)); return d === 0 ? '今天刷过' : d === 1 ? '昨天刷过' : `${d} 天没动`; };
  const unread = n => { const s = App.CH[n].secs; return s.find(x => { const r = L.sec(x.id).read; return r > 0 && r < x.nodes.length; }) || s.find(x => !L.sec(x.id).read) || null; };
  function fillStage() {
    const n = hold.n, c = L.chap(n), ch = App.CH[n], u = unread(n), tx = $('.tx', stage), idle = c.last && mins() - c.last > 7 * DAY;
    const hint = c.fresh ? '还没开封。读一站或者答一题就算开了，液面从瓶底往上涨，学会多少涨多少。' : !c.seen ? `读过 ${c.read} 站，还没刷过题，液面要靠答题往上涨。` : idle ? '放久了，液面在挥发，刷几题就续上。' : '';
    tx.innerHTML = `<h2>${n ? `第 ${n} 章<br>${esc(ch.name)}` : '地基'}</h2><p class="meta">${App.gradeTag(c)}${c.fresh ? '' : ` <span class="nw">掌握 ${pct(c.m)}</span>`}${c.last ? ` <span class="nw">${ago(c)}</span>` : ''}</p>${hint ? `<p class="hint">${hint}</p>` : ''}<p class="acts"><a class="box-b" href="#${(u || ch.secs[0]).id}">${u ? (n ? `翻开 ${esc(u.num)}` : '翻开') : '从头再翻'}</a><a class="box-b" href="#${n ? 'quiz-c' + n : 'quiz-' + ch.secs[0].id}">刷这一章</a></p><p class="over"><a href="#sheet" data-pts="${n}">考前过一遍，一站一句话</a></p>`;
    $('.secs', stage).innerHTML = ch.secs.map(s => { const x = L.sec(s.id), t = x.seen ? pct(x.m) : x.read ? `读了 ${x.read}/${s.nodes.length}` : x.m > .01 ? '别的章考到过' : '没碰过'; return `<li><a href="#${s.id}"><span>${esc(n ? s.short : '粒子怎么数，原子守恒')}</span><i>${t}</i><canvas aria-hidden="true"></canvas></a></li>`; }).join('');
    const cv = $$('.secs canvas', stage); job('gauge', () => cv.forEach((c, i) => { const s = L.sec(ch.secs[i].id); gauge(c, s.m, n ? hex(ch.col) : WATER, i, !n); }));
  }
  // 一节一支横放的量筒，液柱长短是掌握度
  function gauge(cv, m, rgb, i, clear) {
    const w = 66, h = 16, g = fit(cv, w, h), x0 = 3, x1 = w - 7, t = Glass.tones({ rgb, a: 1 }, { dark: Ink.dark }), l = lerp(x0 + 1, x1 - 1, clamp(m)); if (m > .004) { g.fillStyle = css(clear ? Ink.C.ink2 : t.base, clear ? .35 : 1); g.beginPath(); g.moveTo(l, 4); g.lineTo(x0 + 4, 4); g.quadraticCurveTo(x0 + 1, 4, x0 + 1, 8); g.quadraticCurveTo(x0 + 1, 12, x0 + 4, 12); g.lineTo(l, 12); g.fill(); }
    g.fillStyle = css(Ink.C.ink); Ink.pen(g, path().M(x1 + 3, 2).L(x1, 3.2).L(x0 + 4, 3.2).C(x0, 3.2, x0, 12.8, x0 + 4, 12.8).L(x1, 12.8).L(x1 + 3, 14), { w: 1.2, press: [.8, .7, .8, 1.2, 1.1], tip: [1, 1], seed: i + 3 }); for (const k of [.25, .5, .75]) { const x = lerp(x0 + 1, x1 - 1, k); Ink.pen(g, path().M(x, 12.8).L(x, k === .5 ? 8 : 10), { w: .8, tip: [0, 0], seed: 5 }); }
  }
  const slotOf = n => n ? bots[n - 1].box : wash;
  function layStage() { if (cur == null) return; const w = clamp(stage.clientWidth * .3, 104, 158); size(hold, w); fitText([hold]); jobOf(hold); }
  function setLevel(b, move) {
    const c = L.chap(b.n), was = b.lv, g = L.grade(c), fr = b.fresh; b.to = levelOf(c, b.n); b.fresh = c.fresh; b.band.style.background = c.fresh ? 'none' : g.col; b.band.hidden = !b.n; if (fr !== b.fresh) b.lines = null;
    if (was == null || !move || Ink.still.matches || !on) { b.lv = b.to; return was !== b.to || fr !== b.fresh; }
    if (Math.abs(was - b.to) > .004) { b.lines = null; kick(b, .5); return false; } return fr !== b.fresh;
  }
  let later = 0;
  function pick(n, quiet) {
    if (n === cur) n = null; const was = cur, from = n != null && slotOf(n).getBoundingClientRect(), back = was != null && !quiet && hold.box.getBoundingClientRect(); cur = n; LS.set('hx-home', n == null ? null : { n, t: mins() });
    hold.box.getAnimations().forEach(a => a.cancel()); live.delete(hold); hold.v = hold.tilt = 0;
    bots.forEach(b => { const out = b.n === n; b.btn.setAttribute('aria-pressed', out); b.btn.classList.toggle('out', out); }); wash.classList.toggle('out', n === 0); wash.setAttribute('aria-pressed', n === 0);
    stage.hidden = n == null; const flip = (n == null) !== (was == null); bench.classList.toggle('open', n != null);
    if (n != null) { hold.n = n; hold.lv = null; hold.t = n; setLevel(hold); fillStage(); const w = clamp(stage.clientWidth * .3, 104, 158); size(hold, w); fitText([hold]); todo.delete(hold); if (quiet) jobOf(hold); else draw(hold); if (flip) Ink.icons(stage); $('.vh', stage).textContent = `${App.CH[n].full}放到台面上了`; }
    clearTimeout(later); if (flip && laid) { if (innerWidth < 600 && !quiet && !Ink.still) later = setTimeout(() => { later = 0; if (on) layBench(); else laid = false; }, 320); else layBench(); }   // 手机上便签在屏幕下面，等瓶子落稳再画
    if (quiet || Ink.still.matches) { if (!quiet && n != null) reveal(); return; }
    if (n != null) { fly(hold.box, from, () => { if (cur === n) kick(hold, n % 2 ? 1.9 : -1.9); }); reveal(); }
    if (was != null && back.width) { const s = slotOf(was); rack.classList.add('over'); clearTimeout(rack.t); rack.t = setTimeout(() => rack.classList.remove('over'), 300); fly(s, back, () => { if (was && cur !== was) kick(bots[was - 1], -1); }); }
  }
  function fly(box, from, landed) {                         // 飞的时候只挪不重画，落下再晃
    box.getAnimations().forEach(a => a.cancel()); const r = box.getBoundingClientRect(); if (!r.width || !from.width) return landed(); const a = box.animate([{ transformOrigin: '0 0', transform: `translate(${from.left - r.left}px,${from.top - r.top}px) scale(${from.width / r.width})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.35,.1,.25,1)' }); a.onfinish = landed; }
  function reveal() { const r = $('.hd', stage).getBoundingClientRect(), d = r.bottom + 6 - (document.documentElement.clientHeight - $('.tabs').offsetHeight); if (d > 0) scrollBy({ top: d, behavior: Ink.still.matches ? 'auto' : 'smooth' }); }

  /* ---------- 抽屉 ---------- */
  function whyStop() {                                   // 追问从一个没掌握的核心站开始：先挑答错过的，再挑没学的
    const core = G.order.filter(id => G.nodes[id].tier === 'core' && G.nodes[id].d.length && !/^(law|def|bor|emp)$/.test(G.nodes[id].k)), weak = core.filter(id => { const x = L.node(id); return x && x.bad && x.m < .7; }).sort((a, b) => L.node(a).m - L.node(b).m), low = weak.length ? weak : core.filter(id => { const x = L.node(id); return !x || x.m < .7; }), pool = (low.length ? low : core).slice(0, 5); return pool[Math.floor(Math.random() * pool.length)];
  }
  function paintDrawer(d, i) {
    const f = $('.face', d), w = f.offsetWidth, h = f.offsetHeight; if (!w || !h) return; const g = fit($('canvas', d), w, h), cx = w / 2, cw = Math.min(w - 26, Math.max(84, 17 * DRAWERS[i][0].length + 30)), x = cx - cw / 2, y = h / 2 - 28, hh = 34;
    Ink.line(g, w, h, g => {
      const box = (a, wt, s) => { Ink.pen(g, path().M(a, a * .8).L(a, h - a * .8).L(w - a, h - a * .8), { w: wt * 1.25, press: [.7, .9, 1.2, 1.2, 1.1], tip: [1, 1], seed: s }); Ink.pen(g, path().M(a, a * .8).L(w - a, a * .8).L(w - a, h - a * .8), { w: wt * .85, press: [.8, .7, .8, 1.1], tip: [1, 1], seed: s + 1 }); }; box(4, 1.7, i * 5 + 3); box(8.5, .8, i * 5 + 4);
      Ink.pen(g, path().M(x, y).L(x + cw, y).L(x + cw, y + hh).L(x, y + hh).L(x, y), { w: 2, press: [.8, 1, 1.2, 1.2, .9], tip: [0, 0], seed: i + 40 }); Ink.pen(g, path().M(x + 4, y + 4).L(x + cw - 4, y + 4).L(x + cw - 4, y + hh - 4).L(x + 4, y + hh - 4).L(x + 4, y + 4), { w: .7, tip: [0, 0], seed: i + 50 });
      const p = path().M(cx - 24, y + hh + 1).C(cx - 24, y + hh + 15, cx - 12, y + hh + 19, cx, y + hh + 19).C(cx + 12, y + hh + 19, cx + 24, y + hh + 15, cx + 24, y + hh + 1).L(cx - 24, y + hh + 1); area(g, p); if (Ink.dark) { g.globalAlpha = .35; g.fill(); g.globalAlpha = 1; } else g.fill(); Ink.pen(g, p, { w: 1.4, tip: [0, 0], seed: i + 60 });
      if (!Ink.dark) { g.fillStyle = css(Ink.C.paper); pen(g, path().M(cx - 17, y + hh + 9).C(cx - 12, y + hh + 14, cx - 6, y + hh + 15, cx + 2, y + hh + 15.4), { w: 1, tip: [4, 6], seed: 3 }); }
    });
  }
  let pulling = 0;
  function pull(d) { if (pulling) return; d.classList.add('pull'); const h = d.getAttribute('href').slice(1); pulling = setTimeout(() => { pulling = 0; App.go(h); }, Ink.still.matches ? 0 : 170); }

  /* ---------- 设置 ---------- */
  const radio = (k, list, v) => `<div class="seg" role="radiogroup" data-set="${k}">${list.map(([x, t]) => `<button type="button" role="radio" data-v="${x}" aria-checked="${String(x) === String(v)}">${t}</button>`).join('')}</div>`;
  function settings(at) {
    const S = App.set, s = App.sheet({ title: '设置', cls: 'home-set', body: `
      <section><h3>电极电势写成</h3>${radio('phi', [[1, '<i class="v">φ</i>'], [0, '<i class="v">E</i>']], S.phi ? 1 : 0)}<p class="dim">选老师板书用的那个，全书一起换。电动势一直写 <i class="v">E</i>。</p></section>
      <section><h3>能斯特方程的系数</h3>${radio('c592', [['0.0592', '0.0592 V'], ['0.059', '0.059 V']], S.c592)}<p class="dim">算题时用的数。考试按卷子上给的来。</p></section>
      <section><h3><label for="hs-exam">考试日期</label></h3><div class="line"><input id="hs-exam" class="field" type="date" value="${esc(S.exam)}"><button class="txt" type="button" data-noexam>不设</button></div><p class="dim" data-exam aria-live="polite"></p><p class="sub" id="hs-ch">考哪几章</p><div class="chs" role="group" aria-labelledby="hs-ch">${App.CH.slice(1).map(c => `<button type="button" data-xc="${c.n}">${c.n} ${esc(c.short)}</button>`).join('')}</div><p class="dim" data-exch aria-live="polite"></p></section>
      <section><h3>看理由之前</h3>${radio('guess', [[1, '先猜'], [0, '直接看']], S.guess ? 1 : 0)}<p class="dim">选了先猜，书和追问里会先盖住理由，想好了再揭开。刷题不受影响。</p></section>
      <section><h3>进度备份</h3><p class="dim">进度只存在这个浏览器里，清缓存、换手机就没了。复制成一串字，存到备忘录或者发给自己。</p><p class="row"><button class="box-b" type="button" data-copy>复制备份</button><button class="txt" type="button" data-paste>粘回来恢复</button></p><div data-io aria-live="polite"></div></section>
      <section><h3>清空答题记录</h3><p class="dim" data-clear-say></p><p><button class="box-b" type="button" data-clear>清空</button></p></section>
      <section><h3>关于这一版</h3><p class="row"><button class="txt" type="button" data-news>这一版有什么</button><a class="txt" href="#audit">每一节的核对记录</a></p><p class="dim">第 1、2 章照课本原文一页一页对过。第 3 到 12 章的正文出版社没有公开，照它公布的目录、页码和二维码清单写，数据用手册值，末位可能和课本不同。书里每节开头点“对着看”，能拍课本来逐条比。</p></section>` }), b = s.body;
    const exam = () => { const d = examDays(); $('[data-exam]', b).textContent = d == null ? '设了以后，便签上会写还剩几天。' : d < 0 ? '这一天已经过了。' : d === 0 ? '就是今天。' : `还有 ${d} 天。`; }, count = () => { const n = L.all().length; $('[data-clear-say]', b).textContent = n ? `现在有 ${n} 条。清空以后液面和错题都从头算，读过的站、自己拍的题和提问都留着。` : '现在没有答题记录。'; $('[data-clear]', b).disabled = !n; }; exam(); count();
    const chs = () => { const a = Array.isArray(App.set.examCh) ? App.set.examCh : []; $$('[data-xc]', b).forEach(x => x.setAttribute('aria-pressed', String(a.includes(+x.dataset.xc)))); $('[data-exch]', b).textContent = !a.length ? '一个都不选就是全书。' : examDays() == null ? '选好了。再填上日期，便签才会只推荐这几章。' : examDays() < 0 ? '日期已经过了，便签照全书推荐。' : '考完以前，便签只推荐这几章里的站。'; }; chs();
    if (at === 'exam') setTimeout(() => { if (b.isConnected) { $('#hs-exam', b).closest('section').scrollIntoView({ block: 'start' }); $('#hs-exam', b).focus({ preventScroll: true }); } }, 60);
    $('#hs-exam', b).addEventListener('change', e => { App.put('exam', /^\d{4}-\d\d-\d\d$/.test(e.target.value) ? e.target.value : ''); exam(); chs(); });
    let arm = 0; const calm = () => { clearTimeout(arm); arm = 0; const c = $('[data-clear]', b); c.textContent = '清空'; c.classList.remove('hot'); };
    b.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return; const seg = t.closest('[data-set]');
      if (seg) { $$('button', seg).forEach(x => x.setAttribute('aria-checked', x === t)); const k = seg.dataset.set, v = t.dataset.v; App.put(k, k === 'c592' ? v : +v); if (k === 'guess') LS.set('hx-chal', v === '1'); }
      else if ('news' in t.dataset) { s.close(); news(); }
      else if (t.dataset.xc) { const n = +t.dataset.xc, a = Array.isArray(App.set.examCh) ? App.set.examCh : []; App.put('examCh', a.includes(n) ? a.filter(x => x !== n) : a.concat(n).sort((x, y) => x - y)); chs(); }
      else if ('noexam' in t.dataset) { $('#hs-exam', b).value = ''; App.put('noExam', 1); App.put('exam', ''); App.put('examCh', []); exam(); chs(); }
      else if ('clear' in t.dataset) { if (!arm) { t.textContent = `再点一次，清掉 ${L.all().length} 条`; t.classList.add('hot'); arm = setTimeout(calm, 5000); return; } calm(); const old = L.all().slice(); L.reset(); count(); App.toast('记录清空了', '恢复', () => { const a = L.all(); a.unshift(...old); LS.set('hx-log', a); nudge(); if (b.isConnected) count(); }); }
      else if ('copy' in t.dataset) { if (t.disabled) return; t.disabled = true; try { await copyOut($('[data-io]', b)); } finally { t.disabled = false; } }
      else if ('paste' in t.dataset) pasteIn($('[data-io]', b), () => { s.close(); });
    });
    b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], r = e.target.closest('[data-set]'); if (!d || !r) return; e.preventDefault(); const a = $$('button', r), n = a[(a.indexOf(e.target) + d + a.length) % a.length]; n.focus(); n.click(); });
  }
  /* ---------- 这一版有什么。老用户第一次进来，试剂架上面贴一张条，点开是这张单子；设置最底下也能翻到 ---------- */
  const NEWS = [['book', '对课本', '每一节都标了课本的页码，书上的小标题在这里是哪几站也列出来了。拍下书页，还能逐条对一遍有没有漏讲、写法和数字一不一样。'], ['lab', '实验台', () => `${window.ChemData ? ChemData.reagent.length : '近一百'}瓶试剂随便往烧杯里倒，看到什么、方程式怎么写，当场算出来。`], ['titr', '滴定台', '自己拧活塞滴到终点，曲线跟着手走，也能考一次。'], ['sleuth', '盲样', '一管不知道是什么的溶液，自己定步骤把离子找出来。'], ['rig', '装置', '原电池、针筒里的二氧化氮、碘钟、分光光度计、分液漏斗。'], ['why', '追问', () => `从一个结论往下问，一路问到实验定律。${LS.get('hx-quiz', null) ? '原来的接链练习和成绩也搬到了这里。' : ''}`],
    ['quiz', '题库', '近一千九百道选择和判断，答错了告诉你是哪一站没站稳。'], ['solve', '解题机', '填上数，写出能照着抄的步骤。'], ['ask-photo', '拍题', '小测题拍下来，一题一题解，答案能存进错题本。'], ['el', '周期表', '看性质怎么变，哪几个元素不守规矩，电子自己填一遍。'], ['model', '立体模型', '分子、轨道、晶胞、配离子，拿在手里转着看。']];
  function news() {
    const s = App.sheet({ title: '这一版有什么', cls: 'home-news', body: `<ul>${NEWS.map(([h, t, w]) => `<li><a href="#${h}"><b>${t}</b><span>${typeof w === 'function' ? w() : w}</span></a></li>`).join('')}</ul><p class="dim">书还是原来那本，十二章都在底下“书”那一格里，站和收藏的地址没有变。</p>` }); return s;
  }
  function moved(root) {                                  // 用过旧版的人看一次“搬家”；已经在用新版的人看一次“对着课本看”
    const old = ['hx-done', 'hx-quiz', 'hx-asks', 'hx-quiz-scope', 'hx-ask-set', 'hx-chal'].some(k => LS.get(k, null) != null); const log = LS.get('hx-log', null), v = +LS.get('hx-new', 0) || 0, first = !v && old && !log; if (v > 1 || !(old || log)) return;
    const n = App.done.size, q = LS.get('hx-asks', []), k = Array.isArray(q) ? q.length : 0, had = [n && `读过的 ${n} 站`, k && `问过的 ${k} 条`].filter(Boolean).join('、');
    const d = document.createElement('aside'); d.className = 'moved'; d.innerHTML = `<p>${first ? `<b>搬进实验室了。</b>${had ? had + '都带过来了。' : '旧的设置都带过来了。'}` : '<b>能对着课本看了。</b>每一节标了课本的页码，拍下书页可以逐条对。'}<button class="txt" type="button" data-news>${first ? '看看多了什么' : '看看怎么用'}</button></p>${App.ib('close', '收起这张条', 'data-moved')}`; root.insertBefore(d, $('.rack', root));
    d.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; LS.set('hx-new', 2); d.remove(); if ('news' in t.dataset) news(); });
  }
  const nudge = () => { const x = G.order[0]; App.mark(x, App.done.has(x)); };           // 让壳子把掌握度重新算一遍

  /* ---------- 备份：HX1z.<校验>.<压过的 base64>，HX1j 是没压过的 ---------- */
  const KEY = /^hx-[\w-]{1,80}$/, crc = s => { let c = -1; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i); for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } return ((c ^ -1) >>> 0).toString(16).padStart(8, '0'); };
  const own = () => { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (KEY.test(k)) o[k] = localStorage.getItem(k); } } catch (e) { } return o; };
  const through = (bytes, T) => new Response(new Blob([bytes]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer().then(a => new Uint8Array(a));
  async function pack() {
    let u = new TextEncoder().encode(JSON.stringify({ t: Date.now(), d: own() })), k = 'j'; if (window.CompressionStream) try { u = await through(u, CompressionStream); k = 'z'; } catch (e) { }
    let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); s = btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return `HX1${k}.${crc(s)}.${s}`;
  }
  async function unpack(txt) {
    const m = /HX1([zj])\.([0-9a-f]{8})\.([\w-]*)/.exec(String(txt).replace(/[\s\u200b-\u200f\ufeff]/g, '')); if (!m) throw new Error('这串字不是这里复制出去的备份。备份以 HX1 开头，要整段粘进来。');
    if (crc(m[3]) !== m[2]) throw new Error('这串字缺了一截，或者被改过。回到存它的地方，重新整段复制。'); if (m[1] === 'z' && !window.DecompressionStream) throw new Error('这个浏览器太旧，解不开这份备份。换新版的 Chrome 或 Edge 再粘。');
    try { const b = atob(m[3].replace(/-/g, '+').replace(/_/g, '/')); let u = Uint8Array.from(b, c => c.charCodeAt(0)); if (m[1] === 'z') u = await through(u, DecompressionStream); const o = JSON.parse(new TextDecoder().decode(u)), d = {}; for (const k in o.d) { if (!KEY.test(k) || typeof o.d[k] !== 'string') continue; const v = clean(k, o.d[k]); if (v != null) d[k] = v; } return { t: +o.t || 0, d }; } catch (e) { throw new Error('这份备份打不开，里面的内容坏了。'); }
  }
  function clean(k, s) {                                 // 坏掉的条目不放进来，免得下次打开出错
    let v; try { v = JSON.parse(s); } catch (e) { return null; }
    if (k === 'hx-log') return Array.isArray(v) ? JSON.stringify(v.filter(x => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[3]))) : null;
    if (k === 'hx-done') return Array.isArray(v) ? JSON.stringify(v.filter(x => typeof x === 'string')) : null; if (k === 'hx-mine') return Array.isArray(v) ? JSON.stringify(v.filter(x => x && typeof x === 'object' && /^my-[\w-]+$/.test(x.id))) : null;
    if (k === 'hx-set') return v && typeof v === 'object' && !Array.isArray(v) ? s : null; return s;
  }
  const NAMES = [['hx-log', '答题记录', '条'], ['hx-done', '读过的站', '站'], ['hx-mine', '自己拍的题', '道'], ['hx-asks', '提问', '条']];
  const count = (d, k) => { try { const v = JSON.parse(d[k] || '[]'); return Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : 0; } catch (e) { return 0; } };
  async function toClip(s, ta) { try { await navigator.clipboard.writeText(s); return true; } catch (e) { } try { ta.focus(); ta.select(); return document.execCommand('copy'); } catch (e) { return false; } }
  async function copyOut(io) {
    if (!Object.keys(own()).length) { io.innerHTML = '<p>这里还没有进度，存了也是空的。</p>'; return; } const s = await pack(); io.innerHTML = `<p data-r></p><textarea class="field" readonly rows="3" aria-label="备份"></textarea>`; const ta = $('textarea', io); ta.value = s; ta.onfocus = () => ta.select();
    $('[data-r]', io).textContent = await toClip(s, ta) ? `复制好了，一共 ${s.length} 个字符。存的时候别拆开。` : '浏览器没让复制。长按下面这串字，全选，再复制。'; io.scrollIntoView({ block: 'nearest' });
  }
  function pasteIn(io, done) {
    io.innerHTML = '<textarea class="field" rows="3" placeholder="把备份那串字整段粘在这里" aria-label="粘贴备份"></textarea><div data-r></div>'; const ta = $('textarea', io), r = $('[data-r]', io); let my = 0; ta.focus();
    ta.addEventListener('input', async () => {
      const k = ++my; if (!ta.value.trim()) { r.innerHTML = ''; return; } let p; try { p = await unpack(ta.value); } catch (e) { if (k === my) r.innerHTML = `<p class="red">${esc(e.message)}</p>`; return; } if (k !== my) return;
      const now = own(), t = p.t ? new Date(p.t) : null, rows = NAMES.map(([key, name, u]) => key in p.d ? `<tr><td>${name}</td><td>${count(now, key)} ${u}</td><td>${count(p.d, key)} ${u}</td></tr>` : ''), rest = Object.keys(p.d).filter(x => !NAMES.some(y => y[0] === x)).length;
      r.innerHTML = `<p>${t ? `这份备份是 ${t.getFullYear()} 年 ${t.getMonth() + 1} 月 ${t.getDate()} 日存的。` : ''}恢复以后，下面这些会换成备份里的，现在的不再保留。</p><table><tr><th></th><th>现在</th><th>备份里</th></tr>${rows.join('')}</table>${rest ? '<p class="dim">设置、草稿和各屏上次停的地方也一起换。备份里没有的不动。</p>' : ''}<p class="row"><button class="stamp" type="button" data-yes>换成备份里的</button><button class="txt" type="button" data-no>先不换</button></p>`;
      $('[data-no]', r).onclick = () => { io.innerHTML = ''; }; $('[data-yes]', r).onclick = () => { if (!apply(p.d)) { r.innerHTML = '<p class="red">手机上存不下这份备份，原来的进度没动。清一点浏览器数据再试。</p>'; return; } done(); App.toast('恢复好了', '换回去', () => apply(now, true)); }; r.scrollIntoView({ block: 'nearest' });
    });
  }
  // 写进去；中途存不下就退回原样。exact：连多出来的键也删掉
  function apply(d, exact) {
    const old = own(), put = o => { for (const k in o) localStorage.setItem(k, o[k]); }, wipe = o => { for (const k in own()) if (!(k in o)) localStorage.removeItem(k); };
    try { for (const k in d) if (d[k].length < (old[k] || '').length) localStorage.setItem(k, d[k]); put(d); if (exact) wipe(d); } catch (e) { try { wipe(old); for (const k in d) localStorage.removeItem(k); put(old); } catch (x) { } return false; }
    const all = own(), get = (k, x) => { try { const v = JSON.parse(all[k]); return v == null ? x : v; } catch (e) { return x; } };   // 壳子手里也有一份，跟着换
    const mine = get('hx-mine', []), log = get('hx-log', []), done = get('hx-done', []), set = Object.assign({ phi: 1, c592: '0.0592', exam: '', guess: 0, examCh: [], noExam: 0 }, get('hx-set', {})); App.mine.list().slice().forEach(m => App.mine.del(m.id)); mine.slice().reverse().forEach(m => App.mine.add(m));
    L.reset(); L.all().push(...log); LS.set('hx-log', L.all()); App.done.clear(); done.forEach(x => App.done.add(x)); for (const k in set) App.put(k, set[k]); nudge(); dispatchEvent(new CustomEvent('restore')); return true;
  }

  /* ---------- 对一遍记录 ---------- */
  let sig = '';
  function refresh() {
    bots.forEach(b => {
      if (setLevel(b, laid && cur !== b.n)) jobOf(b); const c = L.chap(b.n); b.btn.setAttribute('aria-label', `第 ${b.n} 章${App.CH[b.n].name}，${c.fresh ? '未开封' : `${L.grade(c).name}，掌握 ${pct(c.m)}`}`);
    });
    const w = L.chap(0); wash.setAttribute('aria-label', `地基，${w.fresh ? '还没学' : `${L.grade(w).name}，掌握 ${pct(w.m)}`}`);
    const s0 = [levelOf(w, 0).toFixed(3), examDays(), L.days(), JSON.stringify([next(), App.set.examCh, App.set.exam, App.set.noExam]), !L.all().length && !App.done.size].join(); if (s0 !== sig) { sig = s0; fillNote(); if (laid) layBench(); }
    look = readLook(); const k = JSON.stringify(look); if (k !== lookKey) { const first = !lookKey; lookKey = k; cupB.to = look.level; $('.cap b', cup).textContent = '实验台'; $('.cap i', cup).textContent = look.cn && look.a > .03 ? `上次：${look.cn}` : ''; cup.setAttribute('aria-label', `去实验台${look.cn ? `，烧杯里是上次留下的，${look.cn}` : ''}`); if (first || !laid || Ink.still.matches) cupB.lv = cupB.to; if (laid) { job('cup', paintCup); if (!first) kick(cupB, 1.4); } }
    if (cur != null) { fillStage(); if (setLevel(hold, laid)) jobOf(hold); }
    const y = whyStop(); drawers[6].href = '#why-' + y; drawers[6].setAttribute('aria-label', `追问：${App.plain(App.title(y))}`);
  }
  let drawers;
  function layout() { laid = true; layRack(); layStage(); layBench(); drawers.forEach((d, i) => job('dr' + i, () => paintDrawer(d, i))); if (cur != null) fillStage(); }

  App.screen('home', {
    mount(root) {
      el = root; root.append(App.bar({ title: '无机及分析化学', right: [App.ib('find', '搜索', 'data-find'), App.ib('gear', '设置', 'data-gear')] }));
      const d = document.createElement('div'); d.innerHTML = `<section class="rack" aria-label="试剂架，十二瓶是十二章"><canvas class="post" aria-hidden="true"></canvas><canvas class="post" aria-hidden="true"></canvas><ol class="shelf">${App.CH.slice(1).map(c => `<li><button class="bot" type="button" data-n="${c.n}" aria-pressed="false"><span class="vs"></span><span class="gone" aria-hidden="true"><b>${esc(c.short)}</b>在台面上</span></button></li>`).join('')}</ol></section>
        <section class="bench" aria-label="台面"><canvas class="edge" aria-hidden="true"></canvas>
          <article class="card" hidden><p class="vh" role="status"></p><div class="hd"><span class="vs"></span><div class="tx"></div>${App.ib('close', '放回去', 'data-back-up')}</div><ol class="secs"></ol></article>
          <div class="tools"><button class="obj wash" type="button" data-n="0" aria-pressed="false">${vesselHtml}</button><article class="note" aria-label="今天先补什么"><canvas class="paper" aria-hidden="true"></canvas><div class="say"></div></article><a class="obj cup" href="#lab"><canvas aria-hidden="true"></canvas><span class="cap"><b></b><i></i></span></a><a class="obj titr" href="#titr" aria-label="去滴定台"><canvas aria-hidden="true"></canvas><span class="cap"><b>滴定台</b></span></a></div>
          <canvas class="front" aria-hidden="true"></canvas></section>
        <nav class="chest" aria-label="抽屉柜">${DRAWERS.map(([t, h]) => `<a class="drawer" href="#${h}"><span class="face"><canvas aria-hidden="true"></canvas><b>${t}</b></span></a>`).join('')}</nav>`; root.append(...d.children);
      moved(root); rack = $('.rack', root); shelf = $('.shelf', root); bench = $('.bench', root); stage = $('.card', root); tools = $('.tools', root); chest = $('.chest', root); note = $('.note', root); wash = $('.wash', root); cup = $('.cup', root); stand = $('.titr', root); drawers = $$('.drawer', root);
      bots = $$('.bot', root).map((btn, i) => Object.assign(vessel($('.vs', btn), i + 1), { btn })); hold = vessel($('.vs', stage), null); $('.lab b', wash).textContent = '地基'; $('.lab i', wash).innerHTML = App.f('H_2O'); $('.lab u', wash).hidden = true;
      root.addEventListener('click', e => {
        const t = e.target.closest('button,a'); if (!t || e.ctrlKey || e.metaKey || e.shiftKey) return; if (t.dataset.pts) App.sheetAt = { m: 'y', ch: +t.dataset.pts }; if ('when' in t.dataset) return settings('exam');
        if (t.dataset.n) pick(+t.dataset.n); else if ('backUp' in t.dataset) { const s = cur; pick(cur); const f = s ? bots[s - 1].btn : wash; f.focus({ preventScroll: true }); } else if ('find' in t.dataset) App.go('search'); else if ('gear' in t.dataset) settings(); else if (t.classList.contains('drawer')) { e.preventDefault(); pull(t); }
      });
      shelf.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const t = e.target.closest('.bot'), b = t && !t.contains(e.relatedTarget) && bots[t.dataset.n - 1]; if (b && b.n !== cur && !live.has(b)) kick(b, e.movementX < 0 ? -1 : 1); });
      addEventListener('learn', () => { if (on) refresh(); }); addEventListener('set', () => { if (on) refresh(); }); addEventListener('fonts', () => { if (!on) laid = false; });
      document.addEventListener('visibilitychange', () => { if (!on) return; if (document.hidden) settle(); else refresh(); });
      if (LS.get('hx-set', {}).guess == null && LS.get('hx-chal', false)) App.put('guess', 1);   // 旧站的“先猜”开关
      const p = LS.get('hx-home', null); if (p && Number.isInteger(p.n) && App.CH[p.n] && mins() - p.t < 180) { on = true; look = readLook(); pick(p.n, true); on = false; }   // 三小时内刷新，摆出来的那瓶还在台面上
    },
    enter() { on = true; drawers.forEach(d => d.classList.remove('pull')); refresh(); if (!laid) layout(); if (todo.size) job('_', () => { }); },
    leave() { settle(); on = false; cancelAnimationFrame(pid); pid = 0; clearTimeout(pulling); pulling = 0; clearTimeout(later); if (later) laid = false; later = 0; },
    ink() { layout(); }
  });
})();
