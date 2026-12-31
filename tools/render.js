// jsdom smoke test of the built site: loads every section, renders KaTeX, mounts widgets, moves every control.
const path = require('path'), fs = require('fs');
const NM = __dirname + '/../node_modules/';
const { JSDOM, requestInterceptor, VirtualConsole } = require(NM + 'jsdom');
const SITE = (process.env.SITE_DIR || __dirname + '/../docs').replace(/\/?$/, '/');   // SITE_DIR=/tmp/site-ch5 tests a private build
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;   // ONLY=s51-x,s52-y visits just these sections
const ORIGIN = 'https://site.test/';
const missing = [];
const TYPES = { js: 'application/javascript', css: 'text/css', html: 'text/html' };
const loader = requestInterceptor((request) => {
  const url = request.url;
  let p = null;
  if (url.includes('katex.min.js')) p = NM + 'katex/dist/katex.min.js';
  else if (url.includes('auto-render.min.js')) p = NM + 'katex/dist/contrib/auto-render.min.js';
  else if (url.startsWith(ORIGIN)) p = SITE + decodeURIComponent(url.slice(ORIGIN.length).split(/[?#]/)[0]);
  if (p && fs.existsSync(p)) return new Response(fs.readFileSync(p), { headers: { 'Content-Type': TYPES[p.split('.').pop()] || 'text/plain' } });
  if (p) { missing.push(url); return new Response('', { status: 404 }); }
  return new Response('', { headers: { 'Content-Type': url.includes('.css') || url.includes('css2') ? 'text/css' : 'text/plain' } });
});
const errors = [];
const vc = new VirtualConsole();
vc.on('error', e => errors.push('console.error: ' + (e && e.stack || e)));
vc.on('jsdomError', e => errors.push('jsdomError: ' + (e && e.stack || e).toString().slice(0, 600)));
const W = +(process.env.WIDTH || 900);
(async () => {
  const dom = new JSDOM(fs.readFileSync(SITE + 'index.html', 'utf8'), {
    url: ORIGIN + 'index.html', runScripts: 'dangerously', resources: { interceptors: [loader] }, pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.matchMedia = q => ({ matches: /max-width:\s*(\d+)/.test(q) ? W <= +RegExp.$1 : false, addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { } });
      w.ResizeObserver = class { observe() { } unobserve() { } disconnect() { } };
      w.IntersectionObserver = class { constructor(cb) { this.cb = cb; } observe() { this.cb([{ isIntersecting: true }]); } unobserve() { } disconnect() { } };
      w.scrollTo = () => { }; w.Element.prototype.scrollIntoView = function () { };
      Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return W - 40; } });
      Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get() { return 320; } });
      Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', { get() { return W - 40; } });
      w.Element.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, right: W - 40, bottom: 320, width: W - 40, height: 320, x: 0, y: 0 }; };
      w.addEventListener('error', e => errors.push('window error: ' + (e.error && e.error.stack || e.message)));
    }
  });
  const w = dom.window, d = w.document;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(1200);
  const G = w.GRAPH; console.log('graph sections', G.sections.length, 'nodes', Object.keys(G.nodes).length);
  console.log('home text length', d.querySelector('#main').textContent.length, '| side items', d.querySelectorAll('#side a').length);
  const routes = ONLY ? ONLY : G.sections.map(s => s.id);
  const OUT = (process.env.SHOTS || __dirname + '/../shots').replace(/\/?$/, '/'); fs.mkdirSync(OUT, { recursive: true });
  const dump = (tag) => { [...d.querySelectorAll('#main .widget[data-w]')].forEach(el => { const c = el.querySelector('canvas'); if (!c) return; const u = c.toDataURL('image/png'); fs.writeFileSync(OUT + el.getAttribute('data-w') + '-' + tag + '-' + W + '.png', Buffer.from(u.split(',')[1], 'base64')); console.log('saved', el.getAttribute('data-w'), tag, c.width + 'x' + c.height); }); };
  for (const r of routes) {
    w.location.hash = '#' + r; await sleep(900);
    const main = d.querySelector('#main');
    if (!main.querySelector('.widget[data-w]')) continue;
    dump('a');
    main.querySelectorAll('.widget input[type=range]').forEach(inp => { inp.value = String(+inp.min + 0.8 * (+inp.max - +inp.min)); inp.dispatchEvent(new w.Event('input', { bubbles: true })); inp.dispatchEvent(new w.Event('change', { bubbles: true })); });
    await sleep(100); dump('b');
    main.querySelectorAll('.widget button').forEach(b => b.click());
    await sleep(100); dump('c');
  }
  console.log('MISSING FILES', missing.length, missing.slice(0, 8));
  console.log('ERRORS', errors.length); errors.slice(0, 12).forEach(e => console.log(' -', String(e).slice(0, 700)));
  process.exit(0);
})();
