const { open } = require('../lib.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8800/';
const W = __dirname;
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 打开一节，等它排完
async function goSec(p, id, wait = true) {
  await p.evaluate(i => { location.hash = i; }, id);
  if (wait) await p.waitForFunction(() => [...document.querySelectorAll('#s-book .doc')].some(d => d.offsetParent && d.dataset.ready === '1'), null, { timeout: 60000 });
}
// 滚到底：每一步等两帧，走完再把还没量过的单独拉到眼前
async function toEnd(p, step = 450) {
  await p.evaluate(async step => {
    const fr = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 4))));
    for (let y = 0; y < document.documentElement.scrollHeight + 1200; y += step) { scrollTo(0, y); await fr(); }
    const doc = [...document.querySelectorAll('#s-book .doc')].find(d => d.offsetParent);
    for (const e of [...doc.querySelectorAll('.katex-display,.tbl')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 3)) { e.scrollIntoView({ block: 'center' }); await fr(); await fr(); }
  }, step);
}
module.exports = { open, BASE, W, sleep, goSec, toEnd };
