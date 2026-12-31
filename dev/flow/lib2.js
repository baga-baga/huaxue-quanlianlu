// open() plus: patch(files) serves edited copies of web/assets files without touching web/
const { open } = require('../lib.js'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const NM = __dirname + '/../../node_modules/katex/dist/';
// edits: { 'solve.js': [[old,new],...] }
function patched(file, L) { let s = fs.readFileSync(__dirname + '/../../web/assets/' + file, 'utf8'); for (const [a, b] of L) { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${file}: old text found ${n} times: ${a.slice(0, 80)}`); s = s.replace(a, () => b); } return s; }
const nap = ms => new Promise(r => setTimeout(r, ms));
async function openP(url, o = {}, edits = {}) {
  const { w = 360, h = 760, dpr = 2, dark = false, touch = w < 900, stub, seed, fontDelay = 0 } = o;
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch && w < 700, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text() + ' ' + ((m.location() || {}).url || '')); });
  await ctx.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/KaTeX\/0\.16\.11\//, async r => { const m = /0\.16\.11\/(.+?)(\?|$)/.exec(r.request().url()), f = NM + m[1]; if (!fs.existsSync(f)) return r.abort(); if (fontDelay && /\.woff2?$|\.ttf$/.test(f)) await nap(fontDelay); const t = f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : 'font/woff2'; return r.fulfill({ body: fs.readFileSync(f), contentType: t, headers: { 'access-control-allow-origin': '*' } }); });
  for (const f in edits) if (f.startsWith('content/')) await ctx.route(new RegExp('/' + f.replace('.', '\\.') + '(\\?|$)'), async r => { const q = await r.fetch(); let t = await q.text(); for (const [a, c] of edits[f]) { const n = t.split(a).length - 1; if (n !== 1) { console.log('BAD EDIT', f, n, a.slice(0, 60)); } t = t.replace(a, () => c); } return r.fulfill({ body: t, contentType: 'text/javascript; charset=utf-8' }); });
  for (const f in edits) { if (f.startsWith('content/')) continue; const body = patched(f, edits[f]); await ctx.route(new RegExp('/assets/' + f.replace('.', '\\.') + '(\\?|$)'), r => r.fulfill({ body, contentType: f.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8' })); }
  if (seed) await p.addInitScript(v => { for (const k in v) localStorage.setItem(k, JSON.stringify(v[k])); }, seed); if (stub) await p.addInitScript(stub);
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(400); return { b, ctx, p, errs };
}
module.exports = { openP, patched };
