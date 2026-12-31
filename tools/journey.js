/* node tools/journey.js [w=390] [h=844] [dark=1]   跨屏走几趟真实的路线，查每一步有没有到对的地方、返回键回不回得来、有没有报错。
   和 smoke.js 不同：那边是一个地址一个地址地开，这边是点着走。 */
const { open } = require('../dev/lib.js'); const o = { base: 'http://127.0.0.1:8800/', w: 390, h: 844 }; process.argv.slice(2).forEach(a => { const i = a.indexOf('='); o[a.slice(0, i)] = a.slice(i + 1); });
let bad = 0; const say = (ok, t, x) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'BAD  ') + t + (ok ? '' : '   ' + x)); };
const scr = p => p.evaluate(() => { const e = document.querySelector('.scr:not([hidden])'); return { hash: location.hash, id: e && (e.id || e.dataset.scr), t: e ? e.textContent.replace(/\s+/g, ' ').trim().slice(0, 90) : '' }; });
const go = async (p, h, ms = 700) => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(ms); };
const tap = async (p, sel, txt, ms = 700) => { const q = txt ? p.locator(sel, { hasText: txt }) : p.locator(sel); const n = await q.count(); for (let i = 0; i < n; i++) if (await q.nth(i).isVisible()) { await q.nth(i).scrollIntoViewIfNeeded(); await q.nth(i).click({ timeout: 4000 }); await p.waitForTimeout(ms); return true; } return false; };
const trips = {
  async 实验台到书再回来(p) {
    await go(p, 'lab'); await tap(p, '.shelf button, .btl, [data-b]', null, 300); await go(p, 'lab-r-CuSO4'); const a = await scr(p); say(/lab/.test(a.hash), '从地址把硫酸铜拿到台上', a.hash);
    await go(p, 'lab-x-rx-cu-iodide'); await p.waitForTimeout(500); const b = await p.evaluate(() => document.body.innerText.includes('硫酸铜遇碘化钾')); say(b, '打开书上的实验', '没看到标题');
    await go(p, 's73-potential'); await p.waitForTimeout(900); const c = await scr(p); say(/s73/.test(c.hash), '去第 7.3 节', c.hash); await p.goBack(); await p.waitForTimeout(700); const d = await scr(p); say(/lab/.test(d.hash), '返回键回到实验台', d.hash);
  },
  async 刷题答错往回追(p) {
    await go(p, 'quiz-s73-potential', 1100); let n = 0; for (let k = 0; k < 3; k++) { const ok = await p.evaluate(() => { const e = document.querySelector('.scr:not([hidden])'), q = [...e.querySelectorAll('button')].filter(b => b.offsetHeight && /^[A-D]/.test(b.textContent.trim())); if (!q.length) return 0; q[q.length - 1].click(); return q.length; }); if (ok) n++; await p.waitForTimeout(500); await tap(p, '.scr:not([hidden]) button', '下一题', 500); }
    say(n > 0, `做了 ${n} 道题`, '没有选项可点'); const before = await scr(p); const w = await tap(p, '.scr:not([hidden]) a[href^="#why-"]', null, 900); const c = await scr(p); say(!w || /why-/.test(c.hash), '从题目进追问', c.hash); if (w) { await p.goBack(); await p.waitForTimeout(700); const d = await scr(p); say(d.hash === before.hash, '返回键回到那道题', d.hash + ' ≠ ' + before.hash); }
  },
  async 搜索到卡片再返回(p) {
    await go(p, 'search', 900); await p.fill('.scr:not([hidden]) input', '莫尔法'); await p.waitForTimeout(900); const n = await p.locator('.scr:not([hidden]) .hit').count(); say(n > 2, `搜“莫尔法”有 ${n} 条`, n); await tap(p, '.scr:not([hidden]) .hit[data-peek]', null, 900); const s = await p.locator('.veil').count(); say(s > 0, '点结果弹出卡片', '没有弹层'); await p.goBack(); await p.waitForTimeout(600);
    const a = await scr(p), left = await p.locator('.veil.on, .veil:not(.off)').count(), v = await p.inputValue('.scr:not([hidden]) input').catch(() => ''); say(/search/.test(a.hash) && v === '莫尔法', '返回只收起卡片，搜索还在', a.hash + ' ' + v + ' 弹层 ' + left);
  },
  async 解题机填数(p) {
    await go(p, 'solve-ksp-s', 1200); const a = await scr(p); say(/solve/.test(a.hash), '打开溶度积模板', a.hash); const t = await p.evaluate(() => document.querySelector('.scr:not([hidden])').innerText); say(/写在卷子上|步骤/.test(t), '有步骤', t.slice(0, 80)); const m = await p.evaluate(() => document.querySelectorAll('.scr:not([hidden]) .katex').length); say(m > 3, `式子排好了 ${m} 个`, m); say(!(await p.locator('.scr:not([hidden]) .katex-error').count()), '没有排坏的式子', '');
  },
  async 返回键停在原处(p) {
    const at = () => p.evaluate(() => { const a = [...document.querySelectorAll('.scr:not([hidden]) :is(.rows article, .doc .node)')].find(x => x.getBoundingClientRect().bottom > 130); return a ? [a.dataset.id || a.id, Math.round(a.getBoundingClientRect().top)] : ['', 0]; });
    for (const [h, y] of [['sheet', 6000], ['s55-buffer', 5000]]) {
      await go(p, 'home', 600); await go(p, h, 1800); await p.evaluate(async y => { for (let q = 0; q <= y; q += 500) { scrollTo(0, q); await new Promise(r => setTimeout(r, 60)); } }, y); await p.waitForTimeout(700); const a = await at();
      await tap(p, '.tabs a[data-tab="home"]', null, 800); await p.goBack(); await p.waitForTimeout(1300); const b = await at(); say(a[0] && a[0] === b[0] && Math.abs(a[1] - b[1]) < 4, `${h}：点“试剂架”再按返回，还停在 ${a[0]}`, a + ' → ' + b);
      if (h === 'sheet') { await p.reload(); await p.waitForTimeout(3000); const c = await at(); say(a[0] === c[0] && Math.abs(a[1] - c[1]) < 4, `${h}：重新打开也停在 ${a[0]}`, a + ' → ' + c); }
    }
  },
  async 首页走到各处(p) {
    for (const [h, re] of [['home', /home|^$/], ['titr', /titr/], ['sleuth', /sleuth/], ['rig', /rig/], ['el-Fe', /el/], ['model', /model/], ['map', /map/], ['sheet', /sheet/], ['why', /why/], ['ask', /ask/], ['audit', /audit/]]) { await go(p, h, 900); const a = await scr(p); say(re.test(a.hash.slice(1)) && a.t.length > 10, '打开 ' + h, a.hash + ' ' + a.t); }
    for (let i = 0; i < 6; i++) { await p.goBack(); await p.waitForTimeout(350); } const z = await scr(p); say(z.t.length > 10, '连按六下返回还在站里', z.hash);
  }
};
(async () => { const t0 = Date.now(); await Promise.all(Object.entries(trips).map(async ([k, f]) => { const x = await open(o.base + '#home', { w: +o.w, h: +o.h, dark: !!o.dark }); try { await f(x.p); } catch (e) { say(false, k, e.message.split('\n')[0]); } say(!x.errs.length, k + '：没有报错', x.errs.slice(0, 2).join(' | ')); await x.b.close(); })); console.log(`${bad} 处不对，${Math.round((Date.now() - t0) / 1000)} 秒`); process.exit(bad ? 1 : 0); })();
