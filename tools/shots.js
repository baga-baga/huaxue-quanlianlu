// shots.js — draw every interactive figure of the built site to PNG without a browser or a canvas module.
// Stage 1 (this file): load the site in jsdom like smoke.js does, replace the canvas 2D context by a recorder that
// keeps every method call and property assignment, drive each widget through a few states, and write one JSON
// (the recorded calls) and one .txt (the visible text of the widget frame) per widget and state.
// Stage 2 (shots_pil.py, started from here): replay each JSON with Pillow into a PNG and write the index.
//   WIDTH=900 node tools/shots.js      (WIDTH=380 for the phone layout; see tools/SHOTS.md)
// env: SITE_DIR (built site, default docs/), WIDTH (viewport width, default 900), OUT_DIR (default /tmp/shots),
//      ONLY=s53-distribution,s57-titration (just these sections), NO_PNG=1 (skip stage 2), SEED (Math.random seed).
'use strict';
const path = require('path'), fs = require('fs'), cp = require('child_process');
const NM = (process.env.NODE_TOOLS || __dirname + '/../node_modules').replace(/\/?$/, '/');
const { JSDOM, requestInterceptor, VirtualConsole } = require(NM + 'jsdom');
const SITE = (process.env.SITE_DIR || __dirname + '/../docs').replace(/\/?$/, '/');
const OUT = (process.env.OUT_DIR || '/tmp/shots').replace(/\/$/, '');
const W = +(process.env.WIDTH || 900);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const ORIGIN = 'https://site.test/';
const TYPES = { js: 'application/javascript', css: 'text/css', html: 'text/html' };

// ---- layout numbers jsdom cannot compute (no layout engine); derived from assets/style.css ---------------------
//   .main padding: max(16px,3vw) each side, 16px at <=600;  .doc max-width 800;  .widget has a 1px border;
//   above 900 the side bar takes 272px and above 1180 the rail takes 230px + 28px gap.
//   .w-fig height: inline style (Plot.make height option) or 340px; at <=600 the stylesheet caps it at 300px.
function figWidth(vw) {
  const pad = vw <= 600 ? 16 : Math.max(16, 0.03 * vw);
  let col = vw - (vw > 900 ? 272 : 0) - 2 * pad - (vw > 1180 ? 230 + 28 : 0);
  return Math.round(Math.min(800, col) - 2);
}
const FIG_W = figWidth(W);
function figHeight(fig) {
  let h = parseFloat(fig && fig.style && fig.style.height) || 340;
  if (W <= 600) h = Math.min(h, 300);
  return Math.round(h);
}

// ---- CSS custom properties: parse :root of style.css so colours never come out empty or as "var(--x)" ---------
function rootVars(cssText) {
  const m = /:root\s*\{([^}]*)\}/.exec(cssText); const raw = {};
  if (m) m[1].replace(/(--[\w-]+)\s*:\s*([^;]+)/g, (_, k, v) => { raw[k] = v.trim(); });
  const res = (v, depth) => depth > 8 ? v : v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (_, k, fb) => k in raw ? res(raw[k], depth + 1) : (fb || ''));
  const out = {}; for (const k in raw) out[k] = res(raw[k], 0);
  return out;
}
const VARS = rootVars(fs.existsSync(SITE + 'assets/style.css') ? fs.readFileSync(SITE + 'assets/style.css', 'utf8') : '');
const resolveVar = v => typeof v === 'string' && v.indexOf('var(') >= 0 ? v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (_, k, fb) => VARS[k] || fb || '') : v;

// ---- text width estimate for measureText (the replay in shots_pil.py uses real font metrics for drawing) ------
function charW(ch) {
  const c = ch.codePointAt(0);
  if (c >= 0x2e80 || (c >= 0x2190 && c <= 0x21ff)) return 1.0;              // CJK, full-width forms, arrows
  if (c === 32 || c === 0xa0) return 0.28;
  if ("iljI.,:;'|!".indexOf(ch) >= 0) return 0.28;
  if ('ftr()[]{}-/\\"*'.indexOf(ch) >= 0) return 0.38;
  if (c >= 0x2070 && c <= 0x209f) return 0.42;                                // unicode super/subscripts
  if (c === 0xb2 || c === 0xb3 || c === 0xb9 || c === 0xb7 || c === 0xb0) return 0.42;
  if ('mwMW@%'.indexOf(ch) >= 0) return 0.86;
  if (c >= 48 && c <= 57) return 0.62;
  if (c >= 65 && c <= 90) return 0.68;
  if (c >= 97 && c <= 122) return 0.56;
  return 0.62;                                                                // − + = × Greek and other symbols
}
const fontPx = f => { const m = /(\d+(?:\.\d+)?)\s*px/.exec(String(f)); if (m) return +m[1]; const p = /(\d+(?:\.\d+)?)\s*pt/.exec(String(f)); return p ? +p[1] * 4 / 3 : 10; };
function textWidth(s, font) { let w = 0; for (const ch of String(s)) w += charW(ch); return w * fontPx(font); }

// ---- the recorder ---------------------------------------------------------------------------------------------
const DEFAULTS = { fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', miterLimit: 10, lineDashOffset: 0,
  font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', direction: 'ltr', globalAlpha: 1, globalCompositeOperation: 'source-over',
  shadowBlur: 0, shadowColor: 'rgba(0, 0, 0, 0)', shadowOffsetX: 0, shadowOffsetY: 0, imageSmoothingEnabled: true, imageSmoothingQuality: 'low',
  filter: 'none', letterSpacing: '0px', wordSpacing: '0px', fontKerning: 'auto', textRendering: 'auto' };
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
function makeRecorder(canvas) {
  let st = Object.assign({}, DEFAULTS, { dash: [], m: [1, 0, 0, 1, 0, 0] }), stack = [];
  const rec = { ops: [], nonfinite: 0, frames: 0 };
  const ser = a => {
    if (typeof a === 'number') { if (!isFinite(a)) { rec.nonfinite++; return null; } return Math.round(a * 1000) / 1000; }
    if (typeof a === 'string' || typeof a === 'boolean' || a == null) return a;
    if (a && a.__grad) return a.__grad;
    if (Array.isArray(a)) return a.map(ser);
    return { obj: (a && a.constructor && a.constructor.name) || typeof a };
  };
  const push = (name, args) => { rec.ops.push([name].concat(Array.prototype.map.call(args, ser))); };
  const prelude = () => {             // the state a fresh frame starts from, so a truncated list still replays right
    const o = [['setTransform'].concat(st.m.map(ser))];
    for (const k in DEFAULTS) if (st[k] !== DEFAULTS[k]) o.push(['=', k, ser(st[k])]);
    if (st.dash.length) o.push(['setLineDash', st.dash.slice()]);
    return o;
  };
  rec.hardReset = () => { st = Object.assign({}, DEFAULTS, { dash: [], m: [1, 0, 0, 1, 0, 0] }); stack = []; rec.ops = []; };
  const grad = (kind, a) => { const g = { __grad: { grad: kind, at: Array.prototype.map.call(a, ser), stops: [] } }; g.addColorStop = (o, c) => { g.__grad.stops.push([ser(o), resolveVar(String(c))]); }; return g; };
  const special = {
    save() { stack.push(Object.assign({}, st, { dash: st.dash.slice(), m: st.m.slice() })); push('save', []); },
    restore() { if (stack.length) st = stack.pop(); push('restore', []); },
    setLineDash(d) { st.dash = Array.isArray(d) ? d.filter(x => typeof x === 'number' && isFinite(x)) : []; push('setLineDash', [st.dash.slice()]); },
    getLineDash() { return st.dash.slice(); },
    measureText(s) { const fs_ = fontPx(st.font), w = textWidth(s, st.font); return { width: w, actualBoundingBoxLeft: 0, actualBoundingBoxRight: w, actualBoundingBoxAscent: 0.74 * fs_, actualBoundingBoxDescent: 0.2 * fs_, fontBoundingBoxAscent: 0.97 * fs_, fontBoundingBoxDescent: 0.24 * fs_, emHeightAscent: 0.8 * fs_, emHeightDescent: 0.2 * fs_ }; },
    createLinearGradient() { return grad('linear', arguments); },
    createRadialGradient() { return grad('radial', arguments); },
    createConicGradient() { return grad('conic', arguments); },
    createPattern() { return { __grad: { grad: 'pattern', at: [], stops: [] } }; },
    getTransform() { const m = st.m; return { a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5], is2D: true, isIdentity: m.join() === '1,0,0,1,0,0' }; },
    setTransform(a, b, c, d, e, f) { if (a && typeof a === 'object') { f = a.f; e = a.e; d = a.d; c = a.c; b = a.b; a = a.a; } if (a === undefined) { a = 1; b = 0; c = 0; d = 1; e = 0; f = 0; } st.m = [a, b, c, d, e, f]; push('setTransform', st.m); },
    resetTransform() { st.m = [1, 0, 0, 1, 0, 0]; push('setTransform', st.m); },
    translate(x, y) { st.m = mul(st.m, [1, 0, 0, 1, x, y]); push('translate', arguments); },
    scale(x, y) { st.m = mul(st.m, [x, 0, 0, y, 0, 0]); push('scale', arguments); },
    rotate(t) { const c = Math.cos(t), s = Math.sin(t); st.m = mul(st.m, [c, s, -s, c, 0, 0]); push('rotate', arguments); },
    transform(a, b, c, d, e, f) { st.m = mul(st.m, [a, b, c, d, e, f]); push('transform', arguments); },
    clearRect(x, y, w, h) {
      // a clear that covers the whole canvas starts a new frame: drop what was drawn before (plot.js redraws this way)
      const m = st.m, P = (px, py) => [m[0] * px + m[2] * py + m[4], m[1] * px + m[3] * py + m[5]];
      const c = [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)], xs = c.map(p => p[0]), ys = c.map(p => p[1]);
      const axis = Math.abs(m[1]) < 1e-9 && Math.abs(m[2]) < 1e-9;
      if (axis && !stack.length && Math.min(...xs) <= 0.5 && Math.min(...ys) <= 0.5 && Math.max(...xs) >= canvas.width - 0.5 && Math.max(...ys) >= canvas.height - 0.5) { rec.ops = prelude(); rec.frames++; }
      push('clearRect', arguments);
    },
    reset() { rec.hardReset(); },
    getImageData(x, y, w, h) { return { width: w, height: h, data: new Uint8ClampedArray(Math.max(0, w * h * 4) || 0) }; },
    createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(Math.max(0, w * h * 4) || 0) }; },
    isPointInPath() { return false; }, isPointInStroke() { return false; },
    getContextAttributes() { return { alpha: true }; }
  };
  rec.ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'canvas') return canvas;
      if (typeof k !== 'string') return undefined;
      if (k in special) return special[k];
      if (k in st && k !== 'dash' && k !== 'm') return st[k];
      return function () { push(k, arguments); };              // every other method: just record it
    },
    set(t, k, v) {
      if (typeof k !== 'string') return true;
      if (v && v.__grad) { st[k] = v; rec.ops.push(['=', k, v.__grad]); return true; }
      if (typeof v === 'string') v = resolveVar(v);
      st[k] = v; rec.ops.push(['=', k, ser(v)]); return true;
    },
    has(t, k) { return k === 'canvas' || k in special || k in st; }
  });
  return rec;
}

// ---- visible text of a DOM subtree (KaTeX: the TeX source between $…$, not the three copies textContent gives) --
function vis(n) {
  if (n.nodeType === 3) return n.nodeValue;
  if (n.nodeType !== 1) return '';
  const tag = n.tagName, cl = n.classList;
  if (tag === 'CANVAS' || tag === 'SCRIPT' || tag === 'STYLE') return '';
  if (n.hidden || cl.contains('hidden') || (n.style && n.style.display === 'none')) return '';
  if (cl.contains('katex')) { const a = n.querySelector('annotation'); if (a) return '$' + a.textContent + '$'; const h = n.querySelector('.katex-html'); return h ? h.textContent : n.textContent; }
  if (cl.contains('katex-error')) return '【KaTeX 出错】' + n.textContent;
  if (tag === 'BR') return '\n';
  if (tag === 'INPUT') return n.type === 'range' ? '〔滑块 ' + n.value + '〕' : n.type === 'checkbox' ? (n.checked ? '☑' : '☐') : '〔输入框：' + (n.value || n.placeholder || '') + '〕';
  if (tag === 'SELECT') return '〔下拉：' + (n.selectedOptions[0] ? n.selectedOptions[0].textContent : '') + '〕';
  let s = ''; n.childNodes.forEach(c => { s += vis(c); });
  if (/^(DIV|P|LI|TR|H[1-6]|UL|OL|TABLE)$/.test(tag)) s = '\n' + s + '\n';
  return s;
}
const tidy = s => s.replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n\s*/g, '\n').trim();
const one = s => tidy(s).replace(/\n+/g, ' ⏎ ');

function describe(el, canv) {
  const L = []; let ci = 0;
  const part = (c) => {
    const cl = c.classList;
    if (cl.contains('w-title')) L.push('[标题] ' + one(vis(c)));
    else if (cl.contains('w-cap')) L.push('[说明] ' + one(vis(c)));
    else if (cl.contains('widget-error')) L.push('[出错] ' + one(vis(c)));
    else if (cl.contains('w-fig')) {
      const k = canv[ci++];
      if (!k) { L.push('[画布] （没有记录到）'); return; }
      L.push('[画布 ' + ci + '] ' + k.cssW + '×' + k.cssH + ' CSS 像素，本帧 ' + k.ops.length + ' 次调用' + (k.nonfinite ? '，其中 ' + k.nonfinite + ' 个参数不是有限数' : ''));
      k.overlay.forEach(o => L.push('[画布 ' + ci + ' 上叠的公式] $' + o.tex + '$ 位于 (' + o.left + ', ' + o.top + ')'));
      const seen = new Set(), txt = [];
      k.ops.forEach(o => { if (o[0] === 'fillText' && !seen.has(o[1])) { seen.add(o[1]); txt.push(String(o[1])); } });
      L.push('[画布 ' + ci + ' 里的文字，按绘制顺序，去重] ' + (txt.length ? txt.join(' | ') : '（无）'));
    }
    else if (cl.contains('w-ctl')) {
      Array.prototype.forEach.call(c.children, ch => {
        const r = ch.querySelector && ch.querySelector('input[type=range]'), s = ch.querySelector && ch.querySelector('select'), k = ch.querySelector && ch.querySelector('input[type=checkbox]');
        if (ch.tagName === 'BUTTON') L.push('[按钮] ' + one(vis(ch)));
        else if (r) { const val = ch.querySelector('.val'); L.push('[滑块] ' + one(vis(ch.firstElementChild)) + ' ＝ ' + (val ? one(vis(val)) : r.value) + '   （范围 ' + r.min + ' … ' + r.max + '，步长 ' + r.step + '，内部值 ' + r.value + '）'); }
        else if (s) L.push('[下拉] ' + one(vis(ch.firstElementChild)) + '：当前「' + (s.selectedOptions[0] ? s.selectedOptions[0].textContent : '') + '」   （全部选项：' + Array.prototype.map.call(s.options, o => o.textContent).join(' / ') + '）');
        else if (k) L.push('[勾选] ' + (k.checked ? '☑ ' : '☐ ') + one(vis(ch).replace(/[☑☐]/g, '')));
        else { const t = one(vis(ch)); if (t) L.push('[控件旁文字] ' + t); }
      });
    }
    else if (cl.contains('w-read')) L.push('[读数] ' + tidy(vis(c)).replace(/\n/g, '\n       '));
    else if (cl.contains('w-drill')) {
      const q = c.querySelector('.dq'), inp = c.querySelector('.drow input'), unit = c.querySelector('.dunit'), res = c.querySelector('.dres'), sol = c.querySelector('.dsol');
      L.push('[练手题·题目] ' + (q ? tidy(vis(q)).replace(/\n/g, '\n       ') : ''));
      L.push('[练手题·答案框] ' + (inp ? '占位字「' + inp.placeholder + '」，已填「' + inp.value + '」' : '（无）') + '；单位：' + (unit ? one(vis(unit)) || '（无）' : '（无）'));
      L.push('[练手题·按钮] ' + Array.prototype.map.call(c.querySelectorAll('button'), b => b.textContent).join(' / '));
      L.push('[练手题·判定] ' + (res ? one(vis(res)) || '（空）' : '（空）'));
      if (sol) { const was = sol.hidden; sol.hidden = false; L.push('[练手题·解法' + (was ? '（折叠着，点「看解法」才显示）' : '') + '] ' + tidy(vis(sol)).replace(/\n/g, '\n       ')); sol.hidden = was; }
    }
    else if (cl.contains('w-body')) Array.prototype.forEach.call(c.children, part);
    else { const t = tidy(vis(c)); if (t) L.push('[其他文字] ' + t.replace(/\n/g, '\n       ')); }
  };
  Array.prototype.forEach.call(el.children, part);
  return L;
}

// ---- main -----------------------------------------------------------------------------------------------------
const missing = [], errors = [];
const loader = requestInterceptor((request) => {
  const url = request.url; let p = null;
  if (url.includes('katex.min.js')) p = NM + 'katex/dist/katex.min.js';
  else if (url.includes('auto-render.min.js')) p = NM + 'katex/dist/contrib/auto-render.min.js';
  else if (url.startsWith(ORIGIN)) p = SITE + decodeURIComponent(url.slice(ORIGIN.length).split(/[?#]/)[0]);
  if (p && fs.existsSync(p)) return new Response(fs.readFileSync(p), { headers: { 'Content-Type': TYPES[p.split('.').pop()] || 'text/plain' } });
  if (p) { missing.push(url); return new Response('', { status: 404 }); }
  return new Response('', { headers: { 'Content-Type': url.includes('.css') || url.includes('css2') ? 'text/css' : 'text/plain' } });
});
const vc = new VirtualConsole();
vc.on('error', e => errors.push('console.error: ' + String(e && e.stack || e).slice(0, 500)));
vc.on('jsdomError', e => errors.push('jsdomError: ' + String(e && e.stack || e).slice(0, 500)));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let where = '';

(async () => {
  const dir = OUT + '/' + W, jdir = dir + '/_json';
  fs.mkdirSync(jdir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (/__.*\.(png|txt)$/.test(f)) fs.unlinkSync(dir + '/' + f);      // stale output of an earlier run at this width
  for (const f of fs.readdirSync(jdir)) if (/\.json$/.test(f)) fs.unlinkSync(jdir + '/' + f);

  const dom = new JSDOM(fs.readFileSync(SITE + 'index.html', 'utf8'), {
    url: ORIGIN + 'index.html', runScripts: 'dangerously', resources: { interceptors: [loader] }, pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      let seed = (+process.env.SEED || 20261220) >>> 0;                         // repeatable drills and random figures
      w.Math.random = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      w.matchMedia = q => { const mx = /max-width:\s*(\d+)/.exec(q), mn = /min-width:\s*(\d+)/.exec(q); return { matches: mx ? W <= +mx[1] : mn ? W >= +mn[1] : false, media: q, addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { } }; };
      w.ResizeObserver = class { observe() { } unobserve() { } disconnect() { } };
      w.IntersectionObserver = class { constructor(cb) { this.cb = cb; } observe() { this.cb([{ isIntersecting: true }]); } unobserve() { } disconnect() { } };
      w.scrollTo = () => { }; w.Element.prototype.scrollIntoView = function () { };
      Object.defineProperty(w, 'innerWidth', { value: W, configurable: true });
      // custom properties: answer from the parsed :root block (jsdom does not resolve var() inside them)
      const gcs = w.getComputedStyle.bind(w);
      w.getComputedStyle = function (el, pseudo) {
        const cs = gcs(el, pseudo);
        return new Proxy(cs, { get(t, k) { if (k === 'getPropertyValue') return n => { if (typeof n === 'string' && n.slice(0, 2) === '--') { if (n in VARS) return VARS[n]; return resolveVar(t.getPropertyValue(n)); } return t.getPropertyValue(n); }; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
      };
      w.HTMLCanvasElement.prototype.getContext = function (type) { if (type !== '2d') return null; if (!this.__rec) this.__rec = makeRecorder(this); return this.__rec.ctx; };
      for (const k of ['width', 'height']) {                                   // assigning canvas.width resets the context state
        const d = Object.getOwnPropertyDescriptor(w.HTMLCanvasElement.prototype, k);
        if (d && d.set) Object.defineProperty(w.HTMLCanvasElement.prototype, k, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); if (this.__rec) this.__rec.hardReset(); } });
      }
      const figOf = el => el.closest ? el.closest('.w-fig') : null;
      Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return FIG_W; } });
      Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', { get() { return FIG_W; } });
      Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get() { return figHeight(figOf(this)); } });
      Object.defineProperty(w.HTMLElement.prototype, 'offsetHeight', { get() { return figHeight(figOf(this)); } });
      w.Element.prototype.getBoundingClientRect = function () { const h = figHeight(figOf(this)); return { left: 0, top: 0, right: FIG_W, bottom: h, width: FIG_W, height: h, x: 0, y: 0 }; };
      w.addEventListener('error', e => errors.push('window error @' + where + ': ' + String(e.error && e.error.stack || e.message).slice(0, 500)));
    }
  });
  const w = dom.window, d = w.document;
  await sleep(1200);
  const G = w.GRAPH;
  const sections = (ONLY || G.sections.map(s => s.id));
  const fire = (el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true }));
  let nFiles = 0, nWidgets = 0; const perSec = [];

  for (const sid of sections) {
    where = sid; w.location.hash = '#' + sid; await sleep(650);
    const main = d.querySelector('#main');
    const widgets = [...main.querySelectorAll('.widget[data-w]')];
    if (!widgets.length) continue;
    await sleep(150);
    for (const el of widgets) {
      const name = el.dataset.w; nWidgets++; where = sid + '/' + name;
      const snap = (state, note) => {
        const canv = [...el.querySelectorAll('.w-fig')].map(fig => {
          const cv = fig.querySelector('canvas'), rec = cv && cv.__rec;
          const overlay = [...fig.querySelectorAll('.ov .tx')].map(t => {
            const a = t.querySelector('annotation'), tr = t.style.transform || '';
            return { left: Math.round(parseFloat(t.style.left) * 100) / 100, top: Math.round(parseFloat(t.style.top) * 100) / 100,
              anchor: /translate\(0(px)?,/.test(tr) ? 'l' : /translate\(-100%, ?-50%\)/.test(tr) ? 'r' : /translate\(-50%, ?0(px)?\)/.test(tr) ? 't' : /translate\(-50%, ?-100%\)/.test(tr) ? 'b' : 'c',
              color: resolveVar(t.style.color || '') || VARS['--ink'] || '#16181d', size: parseFloat(t.style.fontSize) || 14, tex: a ? a.textContent : t.textContent };
          });
          return { w: cv ? cv.width : 0, h: cv ? cv.height : 0, cssW: FIG_W, cssH: figHeight(fig), ops: rec ? rec.ops.slice() : [], frames: rec ? rec.frames : 0, nonfinite: rec ? rec.nonfinite : 0, overlay };
        });
        const head = ['节: ' + sid + '    图: ' + name + '    状态: ' + state + '    视口宽度: ' + W + '    图框内宽: ' + FIG_W, '状态说明: ' + note, ''];
        const text = head.concat(describe(el, canv)).join('\n') + '\n';
        const base = sid + '__' + name + '__' + state;
        fs.writeFileSync(dir + '/' + base + '.txt', text);
        fs.writeFileSync(jdir + '/' + base + '.json', JSON.stringify({ section: sid, widget: name, state, width: W, figW: FIG_W, bg: VARS['--card'] || '#ffffff', ink: VARS['--ink'] || '#16181d', canvases: canv, text }));
        nFiles++;
      };
      try {
        const ranges = [...el.querySelectorAll('input[type=range]')], init = ranges.map(r => r.value);
        snap('init', '刚打开页面时的样子');
        if (ranges.length) {
          const setAll = async (f) => { ranges.forEach((r, i) => { r.value = f == null ? init[i] : String(f ? r.max : r.min); fire(r, 'input'); fire(r, 'change'); }); await sleep(60); };
          await setAll(0); snap('min', '全部 ' + ranges.length + ' 个滑块拨到最小值');
          await setAll(1); snap('max', '全部 ' + ranges.length + ' 个滑块拨到最大值');
          await setAll(null);
        }
        // one button state: a "next"-type button if there is one, otherwise the first control-bar button that changes the picture
        // (the first preset button usually just restores the opening state)
        const btns = [...el.querySelectorAll('button')].filter(b => !b.disabled);
        const next = btns.filter(x => /换一题|下一步|下一个|下一|再测|再抽|再来/.test(x.textContent));
        const cand = next.length ? [next[0]] : btns.filter(b => b.closest('.w-ctl'));
        const sig = () => JSON.stringify([...el.querySelectorAll('.w-fig canvas')].map(c => c.__rec ? c.__rec.ops : [])) + '|' + [...el.querySelectorAll('.w-read, .ov, .dq')].map(e => e.textContent).join('|');
        if (cand.length) {
          const before = sig(); const tried = []; let changed = false;
          for (const b of cand) { b.click(); await sleep(80); tried.push('「' + b.textContent.trim() + '」'); if (sig() !== before) { changed = true; break; } }
          snap('btn', (ranges.length ? '滑块回到初始值后，' : '') + '依次点了按钮 ' + tried.join('、') + ' 各一次' + (changed ? '（最后这个按钮让画面变了）' : '（画面和点之前一样）'));
        }
      } catch (e) { errors.push('shots.js @' + where + ': ' + String(e && e.stack || e).slice(0, 500)); }
    }
    perSec.push(sid + ':' + widgets.length);
  }
  const log = ['width ' + W + '  figure width ' + FIG_W + '  site ' + SITE, 'sections with widgets ' + perSec.length + '  widgets ' + nWidgets + '  states written ' + nFiles,
    'missing files ' + missing.length + ' ' + missing.slice(0, 5).join(' '), 'errors ' + errors.length].concat(errors.slice(0, 40).map(e => ' - ' + e));
  fs.writeFileSync(dir + '/_log.txt', log.join('\n') + '\n');
  console.log(log.slice(0, 4).join('\n')); errors.slice(0, 6).forEach(e => console.log(' - ' + e.slice(0, 300)));
  if (!process.env.NO_PNG) {
    const r = cp.spawnSync('python3', [path.join(__dirname, 'shots_pil.py'), OUT, String(W)], { stdio: 'inherit' });
    if (r.status !== 0) { console.log('shots_pil.py failed, status ' + r.status); process.exit(1); }
  }
  process.exit(0);
})();
